import { makeSpan, normalizeText, parseNumberToken } from './source.ts'
import { APPROVAL, INSTANT } from './rules/booking.ts'
import { findVagueTerms, inspectQualifiers, isPromptInjectionOrGreeting, type ClauseQualifiers } from './qualifiers.ts'
import type { Clause, DomainKind, EngineDeps, Point, PointKind, Source, Span } from './types.ts'

const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const ORDINAL = '\\d{1,2}(?:st|nd|rd|th)?'
const DATE_REGEX = new RegExp(
  `\\b(?:${ORDINAL}\\s+${MONTH}(?:,?\\s+\\d{4})?|${MONTH}\\s+${ORDINAL}(?:,?\\s+\\d{4})?|(?:(?:next|this)\\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|end of (?:the )?(?:week|month)|next (?:week|month)|tomorrow)\\b`,
  'gi',
)
const RELATIVE_DATE = /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:business\s+|working\s+)?(?:days?|weeks?)\s+after\s+[a-z]+/i
const AMOUNT =
  /(?:\b(?:up to|at most|around|about|budget(?:\s+of)?(?:\s+up to)?|max(?:imum)?(?:\s+of)?)\s+)?(?:(?:₹|\$|€|£|\brs\.?|\binr|\busd|\beur|\bgbp)\s*\d[\d,]*(?:\.\d+)?(?:k\b)?|\b\d[\d,]*(?:\.\d+)?\s*(?:dollars|rupees|euros|pounds|inr|usd|eur|gbp)\b)/i
const NUM = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)'
const SUPPLY =
  /\b(?:we|we'll|we will|i|i'll|i will|our team|you|you'll|you will|client|developer|builder)\s+(?:will\s+)?(?:supply|provide|send|share|give)\s+(?:you\s+)?(?:the\s+|all\s+)?([^.;!]+)/i
const WORK_VERB =
  /\b(?:build|design|create|make|develop|edit|deliver|send|include|add|redesign|launch|publish|integrate|proofread|prepare|export|translate|write|fix|repair|debug|reconcile|update|migrate|record|test|draft|review|analy[sz]e|set up|configure|produce|print|train|email|remove|replace)\b/i
const NEED = /\b(?:need|needs|want|wants|would like|looking for)\s+(?!(?:it|this|that|them)\b)\S/i
const REPAIR = /^(?:please\s+|also\s+|(?:can|could) you\s+)?(?:fix|repair|debug|update|change|move|improve|optimi[sz]e|migrate|remove|replace|translate|proofread|reconcile|redesign)\b/i
const MILESTONE_ONLY = /^(?:and\s+|then\s+)?(?:launch|final\b|draft\b|first cut|rough cut|deadline|due\b)/i
const PLATFORM = /\b(?:must|has to|have to|needs? to|should)\s+(?:run|work|support|be compatible|load)\b|\boffline\b/i
const SITE = /(?<![-\w])(?:landing page|homepage|web ?site|web app|site)\b/i

const FEATURES: Array<{ subject: string; label: string; pattern: RegExp }> = [
  { subject: 'newsletter', label: 'Newsletter subscription', pattern: /\b(?:(?:subscribe to (?:our |the |a )?)?(?:newsletter|mailing[ -]list)(?: (?:sign[ -]?up|subscription))?(?: form)?)\b/i },
  { subject: 'registration', label: 'Account registration', pattern: /\b(?:(?:account )?registration|register(?: for)?(?: an?)? account|create (?:an )?account)\b|(?<!newsletter |mailing list |mailing-list )\bsign[ -]?up\b/i },
  { subject: 'login', label: 'Login', pattern: /\b(?:log[ -]?in|sign[ -]?in)\b/i },
  { subject: 'contact_form', label: 'Contact form', pattern: /\bcontact form\b/i },
  { subject: 'gallery', label: 'Gallery', pattern: /\bgaller(?:y|ies)\b/i },
  { subject: 'booking', label: 'Online booking', pattern: /\b(?:online booking|request an appointment|bookings?|appointments?|reservations?)\b/i },
  { subject: 'payments', label: 'Online payments', pattern: /\b(?:online payments?|payments?|stripe|razorpay|paypal)\b/i },
  { subject: 'checkout', label: 'Online checkout', pattern: /\b(?:online checkout|checkout)\b/i },
  { subject: 'captions', label: 'Captions', pattern: /\b(?:captions?|subtitles?)\b/i },
  { subject: 'blog', label: 'Blog', pattern: /\bblog\b/i },
  { subject: 'filming', label: 'Filming', pattern: /\bfilming\b/i },
  { subject: 'source_files', label: 'Editable source files', pattern: /\b(?:source files?|editable project file|editable files?)\b/i },
  { subject: 'rewrite', label: 'Rewriting', pattern: /\b(?:rewrite|rewriting)\b/i },
  { subject: 'animation', label: 'Animation', pattern: /\b(?:animation|animate)\b/i },
]

const LIST_PARENTS = new Set(['contact_form', 'gallery', 'login', 'booking', 'registration', 'newsletter'])
const PLATFORM_ONLY = /^(?:and\s+|also\s+)?(?:it|this|they|the (?:app|site|tool|script))\b/
const CAPABILITY =
  /\b(?!(?:we|they|it|you|this|please|also)\b)([a-z]+s)\s+(?:(?:can|should be able to|need to be able to|must be able to|to)\s+)?(upload|download|view|edit|export|submit|share|search|comment(?: on)?|track|manage|print|message|filter|rate)\s+((?:(?!\s+and\s+[a-z]+s\s)[^,.;!?])+)/gi
const CAPABILITY_CUE = /\b(?:lets?|allows?|enables?|can|able to)\b/i
const LAUNCH_PREFERENCE =
  /^(?:(?:we|i)\s+)?(?:(?:want|would like|need|hope|plan|aim)\s+(?:it\s+)?(?:to\s+)?)?(?:launch|go live)\b(?!\s+(?:a|an|the|our|my|new)\b)/i
const SEASON = /\b(?:spring|summer|autumn|winter|if possible)\b/i
const NOT_AN_ITEM = /\b(?:we|i|you|they|it|will|is|are|be|no|not|without|for|by|to|on|at|of|with|in|from|if|when|launch|need|needs)\b|\d|[₹$€£]/i

function listItems(text: string): Array<{ text: string; index: number }> {
  const lead = /\b(?:with|add|include|including|plus)\s+/i.exec(text)
  if (!lead) return []
  const items: Array<{ text: string; index: number }> = []
  let cursor = lead.index + lead[0].length
  for (const part of text.slice(cursor).split(/(,\s*(?:and\s+)?|\s+(?:and|plus|&)\s+)/i)) {
    const item = part.replace(/^(?:a|an|the|some)\s+/i, '').replace(/[\s.!?;:]+$/, '')
    const index = cursor + part.indexOf(item)
    cursor += part.length
    if (/^(?:,\s*(?:and\s+)?|\s+(?:and|plus|&)\s+)$/i.test(part) || !item) continue
    if (NOT_AN_ITEM.test(item) || item.split(/\s+/).length > 4 || findVagueTerms(item).length > 0) break
    items.push({ text: item, index })
  }
  return items.length >= 2 ? items : []
}

export function listPageNames(text: string): string[] {
  const onlyList = /\bonly\b.*\bat launch\b/i.test(text)
  if (!/\bpages?\b/i.test(text) && !onlyList) return []
  const before = /\b((?:[A-Z][\w']*\s*(?:,|\band\b|&)\s*)+[A-Z][\w']*)\s+pages\b/.exec(text)
  const after = /(\bincluding\b|\bincl\.?|:|\bpages?\s+(?:are|will be|called|named)\b|\bonly\b)\s*(.+)$/i.exec(text)
  const tail = after?.[2] ?? before?.[1]
  if (!tail) return []
  const names = tail
    .split(/,|\band\b|&/i)
    .map((n) => n.replace(/\b(?:a|an|the|pages?|at launch|for launch|only|also)\b|[.:]/gi, '').trim())
    .filter((n) => n !== '' && n.split(/\s+/).length <= 3 && !/^\d+$/.test(n))
  const minimum = after && /incl/i.test(after[1] ?? '') ? 1 : 2
  return names.length >= minimum ? names : []
}

function isNegatedMention(norm: string, start: number, end: number): boolean {
  if (/^[\w ]{0,14}?\bnot\s+(?:required|needed|included|wanted)\b/.test(norm.slice(end))) return true
  const negations = Array.from(norm.slice(0, start).matchAll(/\b(?:no|not(?!\s+(?:only|sure|certain|decided))|without|exclude|excluding|except|don't|never|skip)\b/g))
  const last = negations.at(-1)
  if (!last) return false
  const between = norm.slice(last.index + last[0].length, start)
  return !/\bbut\b|(?:,|\band\b)\s*(?:please\s+)?(?:include|add|with|need|want|build)\b/.test(between)
}

export function isBackgroundClause(normalized: string): boolean {
  return (
    /^(?:(?:we|i)\s+(?:already\s+)?(?:have|own|run|use|currently|are|am)\b|(?:we've|i've)\s+(?:already\s+)?got\b|our\s+\w+(?:\s+\w+)?\s+(?:is|uses|runs)\b)/.test(normalized) &&
    !/\b(?:need|want|looking for|would like)\b|\bto\s+(?:build|edit|fix|make|create|design|translate)\b/.test(normalized)
  )
}

function objectSubject(norm: string): string {
  const m = /^(?:please\s+)?(?:(?:we|i)\s+)?(?:(?:do not|don't|never)\s+(?:include|add|build|need|want)|add|include|build|create|need|want|no|without)\s+(?:a |an |the |any )?([a-z][a-z -]*)/.exec(norm)
  const object = m?.[1]?.replace(/\b(?:at launch|for now|later|yet|please)\b.*$/, '').trim().replace(/s$/, '')
  return object ? object.slice(0, 120) : 'general'
}

type Draft = Partial<Omit<Point, 'id' | 'spans'>> & { kind: PointKind; label: string; reason: string; spans: Span[] }

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function makePoint(deps: EngineDeps, q: ClauseQualifiers, draft: Draft): Point {
  return {
    id: deps.createId('pt'),
    status: 'confirmed',
    owner: 'builder',
    phase: q.phase,
    polarity: 'positive',
    modality: q.modality,
    condition: q.condition,
    quantity: null,
    unit: null,
    subject: null,
    affectedIds: [],
    origin: 'engine',
    ...draft,
    label: clip(draft.label, 300),
    reason: clip(draft.reason, 400),
  }
}

function detectMilestone(norm: string): string {
  if (/\b(?:first cut|rough cut)\b/.test(norm)) return 'first_cut'
  if (/\bdraft\b/.test(norm)) return 'draft'
  if (SUPPLY.test(norm)) return 'client_input'
  if (/\b(?:final|deliver|delivery|deadline|due)\b/.test(norm)) return 'final'
  if (/\blaunch\b/.test(norm)) return 'launch'
  return 'milestone'
}

const MILESTONE_LABEL: Record<string, string> = {
  first_cut: 'First cut by',
  draft: 'Draft milestone:',
  client_input: 'Client input due:',
  final: 'Final deadline:',
  launch: 'Launch target:',
  milestone: 'Date noted:',
}

export function detectDomain(points: Point[], raw: string): DomainKind {
  const text = `${raw} ${points.map((p) => p.label).join(' ')}`.toLowerCase()
  if (/\bproofread\b/.test(text) && /\breport\b/.test(text)) return 'general'
  if (/\b(?:clip|clips|reel|reels|footage|captions|vertical|square)\b/.test(text) && /\b(?:edit|video|reel|clip|footage|export)\b/.test(text)) {
    return 'video'
  }
  if (/\b(?:booking|appointment|reservation|salon)\b/.test(text) && points.some((p) => p.polarity === 'positive')) {
    return 'booking'
  }
  if (/\b(?:logo|svg|png|concepts?|revision rounds?|brand)\b/.test(text)) {
    return 'design'
  }
  if (/\b(?:checkout|cart|ecommerce|online payments?)\b/.test(text) && points.some((p) => p.subject === 'payments' && p.polarity === 'positive')) {
    return 'commerce'
  }
  if (/\b(?:website|landing page|homepage|web app)\b/.test(text)) {
    return 'web'
  }
  return 'general'
}

function clauseDrafts(source: Source, clause: Clause, q: ClauseQualifiers, deps: EngineDeps): Point[] {
  const norm = clause.normalized
  const text = clause.text
  const lead = /[\p{L}\p{N}₹$€£<]/u.exec(text)?.index ?? 0
  const whole = makeSpan(source, clause.start + lead, Math.min(clause.end, clause.start + lead + 1000))
  const wholeText = text.slice(lead)
  const phrase = (index: number, length: number) => makeSpan(source, clause.start + index, clause.start + index + length)
  const out: Point[] = []
  const add = (draft: Omit<Draft, 'spans'> & { spans?: Span[] }) => out.push(makePoint(deps, q, { spans: [whole], ...draft }))
  const count = (pattern: string) => {
    const m = new RegExp(pattern, 'i').exec(norm)
    return m ? { match: m, value: parseNumberToken(m[1] ?? '') } : null
  }
  const background = isBackgroundClause(norm)

  for (const v of findVagueTerms(text)) {
    const timing = v.category === 'timing'
    add({
      kind: 'style',
      label: timing ? `Timing phrase: "${v.word}"` : `Style preference: "${v.word}"`,
      status: 'unclear',
      spans: [phrase(v.start, v.end - v.start)],
      owner: 'unknown',
      modality: 'uncertain',
      condition: null,
      subject: timing ? 'timing' : 'style',
      reason: timing
        ? `"${v.word}" does not specify an agreed calendar date or turnaround.`
        : `"${v.word}" is subjective and needs examples or concrete criteria.`,
    })
  }

  const amount = AMOUNT.exec(text)
  if (amount) {
    const value = amount[0].trim()
    const stated = q.condition && !value.includes(q.condition) ? `${value} ${q.condition}` : value
    add({
      kind: 'constraint',
      label: q.isConditional ? `Conditional budget ceiling (${stated})` : `Budget note (${value})`,
      spans: [phrase(amount.index, amount[0].length)],
      owner: 'client',
      modality: q.isConditional ? 'conditional' : 'explicit',
      condition: q.condition ?? q.bound,
      quantity: value.slice(0, 80),
      unit: 'currency',
      subject: 'budget',
      reason: q.isConditional
        ? 'Conditional ceiling only, not an agreed spend or quote.'
        : 'Amount mentioned by the client, not a committed invoice amount.',
    })
  }

  const relative = RELATIVE_DATE.exec(text)
  const dates = Array.from(text.matchAll(DATE_REGEX))
  const milestone = detectMilestone(norm)
  if (relative) {
    add({
      kind: 'date',
      label: `Relative milestone: ${wholeText}`,
      owner: 'shared',
      phase: milestone,
      modality: 'conditional',
      condition: relative[0],
      quantity: relative[0],
      unit: 'relative_date',
      subject: 'date',
      reason: 'Trigger-based milestone preserved verbatim without inventing a calendar date.',
    })
  }
  for (const d of dates) {
    add({
      kind: 'date',
      label: `${MILESTONE_LABEL[milestone]} ${d[0]}`,
      status: q.isTentative || q.isConditional ? 'unclear' : 'confirmed',
      spans: [phrase(d.index, d[0].length)],
      owner: 'shared',
      phase: milestone,
      quantity: d[0].toLowerCase(),
      unit: 'date',
      subject: `date:${milestone}`,
      reason: 'Date preserved without inventing a year or timezone.',
    })
  }

  if (text.length + clause.start < source.raw.length && source.raw[clause.end] === '?' && !/^(?:can|could|would|will) you\b/.test(norm)) {
    add({
      kind: 'constraint',
      label: `Open question from client: ${wholeText}`,
      status: 'unclear',
      owner: 'client',
      subject: 'question',
      reason: 'A question is not an instruction. Answer it before adding scope.',
    })
    return out
  }

  const platform = PLATFORM.exec(text)

  const supply = SUPPLY.exec(norm)
  const delivers = /\b(?:selected logo|final pdf|svg and png|export)\b/.test(norm)
  if (supply && !delivers && q.owner !== 'unknown') {
    const group = supply[1] ?? ''
    const at = supply.index + supply[0].length - group.length
    const item = text.slice(at, at + group.length).replace(/\s+(?:for|by|before|on)\s+.*$/i, '').trim()
    if (item) {
      add({
        kind: 'input',
        label: q.owner === 'client' ? `Client supplies ${item}` : q.owner === 'builder' ? `Builder supplies ${item}` : item,
        status: q.ownerAmbiguous || q.isTentative || q.isConditional ? 'unclear' : 'confirmed',
        owner: q.owner,
        polarity: q.isExclusion ? 'negative' : 'positive',
        subject: item.toLowerCase().slice(0, 120),
        reason: q.ownerAmbiguous
          ? 'Ownership phrasing is ambiguous and needs confirmation.'
          : q.owner === 'client'
            ? 'Client dependency stated explicitly.'
            : 'Builder supply responsibility stated explicitly.',
      })
      return out
    }
  }

  const work: Point[] = []
  const addWork = (draft: Omit<Draft, 'spans' | 'reason'> & { spans?: Span[]; reason?: string }) => {
    const excluded = draft.polarity === 'negative'
    const base: Draft = { spans: [whole], reason: 'Explicit requested work.', ...draft }
    if (excluded) {
      base.kind = 'exclusion'
      base.owner = 'shared'
      base.modality = 'negative'
      base.condition = null
      base.reason = 'Confirmed exclusion stated in the request.'
    }
    if (q.isTentative || q.isConditional) {
      base.status = 'unclear'
      base.label = wholeText
      base.modality = q.modality
      base.condition = q.condition
      base.spans = [whole]
      base.reason = q.isTentative
        ? 'Tentative phrasing. Confirm whether this is in scope.'
        : 'Conditional request. Keep the condition explicit.'
    }
    work.push(makePoint(deps, q, base))
  }

  const names = listPageNames(text)
  const proofread = /\bproofread\b/.test(norm)
  const repair = REPAIR.test(norm)

  if (proofread) {
    const pages = count(`(${NUM})\\s+pages?`)
    addWork({
      kind: 'task',
      label: pages ? `Proofread ${pages.value} pages (report)` : wholeText,
      quantity: pages ? String(pages.value) : null,
      unit: pages ? 'pages' : null,
      subject: 'proofread',
    })
  }

  const site = SITE.exec(norm)
  if (site && !repair && !background) {
    const negated = isNegatedMention(norm, site.index, site.index + site[0].length)
    if (!negated) {
      const described = /(?:\b(?:a|an|our)\s+(?:[\p{L}-]+\s+){0,3})?\b(?:landing page|homepage|web ?site|web app|site)\b/iu.exec(text)
      addWork({
        kind: 'task',
        label: /\bsalon\b/.test(norm)
          ? 'Salon website'
          : /\bportfolio\b/.test(norm)
            ? 'Portfolio website'
            : /\blanding page\b/.test(norm)
              ? 'Landing page'
              : /\bweb app\b/.test(norm)
                ? 'Web app'
                : 'Website build',
        spans: described ? [phrase(described.index, described[0].length)] : [whole],
        phase: q.phase ?? 'launch',
        subject: 'website',
        reason: 'Website deliverable requested explicitly.',
      })
    } else if (/\bno\s+(?:new\s+)?(?:web ?site|landing page)\b/.test(norm)) {
      addWork({ kind: 'exclusion', label: wholeText, polarity: 'negative', subject: 'website' })
    }
  }

  if (!repair && !proofread && CAPABILITY_CUE.test(norm)) {
    let previous = ''
    for (const m of text.matchAll(CAPABILITY)) {
      const [all, actor = '', verb = '', rawObject = ''] = m
      if (isNegatedMention(norm, m.index, m.index + all.length)) continue
      const object = /^(?:them|it)\b/i.test(rawObject) && previous ? previous : rawObject.trim().replace(/^(?:a|an|the|their)\s+/i, '')
      previous = object
      const label = `${actor.charAt(0).toUpperCase()}${actor.slice(1).toLowerCase()} ${verb.toLowerCase()} ${object}`
      addWork({ kind: 'task', label, spans: [phrase(m.index, all.trimEnd().length)], subject: label.toLowerCase().slice(0, 120), reason: 'Stated actor, action and object.' })
    }
  }

  const mentions = FEATURES.flatMap((feature) => {
    const m = feature.pattern.exec(norm)
    if (!m || names.some((n) => normalizeText(n) === m[0])) return []
    return [{ ...feature, index: m.index, length: m[0].length, negated: isNegatedMention(norm, m.index, m.index + m[0].length) }]
  })
  const single = mentions.length === 1 && work.length === 0 && mentions[0]?.subject !== 'newsletter' && mentions[0]?.subject !== 'registration'
  for (const f of mentions) {
    if (repair && !f.negated) continue
    const appointment = f.subject === 'booking' && /\brequest an appointment\b/.test(norm)
    const keepClause = f.negated ? single : single && f.subject !== 'booking' && !q.phase
    addWork({
      kind: 'task',
      label: keepClause ? wholeText : appointment ? 'Customer appointment request' : f.negated ? `No ${f.label.toLowerCase()}` : f.label,
      spans: keepClause ? [whole] : [phrase(f.index, f.length)],
      polarity: f.negated ? 'negative' : 'positive',
      phase: q.phase ?? (f.subject === 'booking' ? 'launch' : null),
      subject: f.subject,
    })
  }

  const listed = work.some((p) => p.subject === 'website' || LIST_PARENTS.has(p.subject ?? ''))
  if (listed && !q.isExclusion && !q.isTentative && !q.isConditional && !repair && !proofread && names.length === 0) {
    for (const item of listItems(text)) {
      const start = clause.start + item.index
      const end = start + item.text.length
      if (work.some((p) => p.subject !== 'website' && p.spans.some((s) => s.start < end && s.end > start))) continue
      addWork({
        kind: 'task',
        label: item.text.charAt(0).toUpperCase() + item.text.slice(1),
        spans: [phrase(item.index, item.text.length)],
        subject: item.text.toLowerCase().slice(0, 120),
        reason: 'Listed feature requested explicitly.',
      })
    }
  }

  if ((APPROVAL.test(norm) && !/\brequest an appointment\b/.test(norm)) || INSTANT.test(norm) || /\b(?:slot unavailable|until they decide|multiple visitors can request)\b/.test(norm)) {
    addWork({ kind: 'constraint', label: wholeText, owner: 'shared', phase: q.phase ?? 'launch', subject: 'booking_rule', reason: 'Explicit booking workflow rule.' })
  }

  const pages = count(`(${NUM})[\\s-]+(?:[a-z]+\\s+)?pages?\\b`)
  if (!proofread && !/\breport\b/.test(norm)) {
    const phase = q.phase ?? 'launch'
    const listed = names.length > 0 ? `: ${names.join(', ')}` : ''
    if (pages) {
      const ceiling = q.bound === 'ceiling'
      addWork({
        kind: 'task',
        label:
          names.length > 0
            ? `${ceiling ? 'Up to ' : ''}${pages.value} pages (incl. ${names.join(', ')})`
            : ceiling
              ? `Up to ${pages.value} pages`
              : `${pages.value} pages (${phase})`,
        phase,
        condition: ceiling ? 'up to (ceiling)' : q.bound === 'lower' ? 'at least (lower bound)' : q.bound === 'approximate' ? 'approximately' : null,
        quantity: pages.value !== null ? String(pages.value) : null,
        unit: 'pages',
        subject: 'pages',
        reason: ceiling ? 'Upper limit only, not a commitment to build the maximum count.' : `Explicit page count for ${phase} phase.`,
      })
    } else if (names.length > 0) {
      const closed = /\bonly\b/.test(norm)
      addWork({
        kind: 'task',
        label: closed ? `Pages${listed} only` : `Pages${listed}`,
        phase,
        condition: closed ? 'only' : null,
        quantity: closed ? String(names.length) : null,
        unit: 'pages',
        subject: 'pages',
        reason: closed ? 'Closed page list provided explicitly.' : 'Pages named in the request.',
      })
    }
  }

  const reels = count(`(${NUM})\\s+(\\d+[- ]second)\\s+reels?`)
  const clips = count(`(${NUM})\\s+(?:short\\s+)?(?:video\\s+)?clips?\\b`)
  if (reels) {
    addWork({
      kind: 'task',
      label: `${reels.value} reels (${reels.match[2]} each)`,
      quantity: String(reels.value),
      unit: 'reels',
      subject: 'clips',
      reason: 'Count and per-reel duration kept distinct.',
    })
  } else if (clips && !/\b(?:vertical|square) only for clip\b/.test(norm)) {
    addWork({
      kind: 'task',
      label: `Edit ${clips.value} clips`,
      condition: q.bound ? `${q.bound}` : q.condition,
      quantity: String(clips.value),
      unit: 'clips',
      subject: 'clips',
      reason: 'Explicit edited clip count.',
    })
  }

  if (/\b(?:vertical|square) only for clip\b/.test(norm)) {
    addWork({ kind: 'constraint', label: wholeText, quantity: '1', unit: 'export', subject: 'format_assignment', reason: 'Explicit per-clip format assignment.' })
  } else if (/\b(?:square|vertical)\b/.test(norm) && /\b(?:exports?|needs?|formats?|versions?|deliver)\b/.test(norm)) {
    const both = /\bsquare\b/.test(norm) && /\bvertical\b/.test(norm)
    const each = /\b(?:every|each) (?:clip|video)\b/.test(norm)
    addWork({
      kind: 'task',
      label: !both ? wholeText : each ? 'Square and vertical exports for every clip' : 'Square and vertical exports',
      quantity: both ? '2' : '1',
      unit: 'formats',
      subject: 'formats',
      reason: 'Export formats listed explicitly.',
    })
  }

  const concepts = count(`(${NUM})\\s+(?:logo\\s+)?concepts?`)
  const selected = /\bselected(?: concept| logo)?\b/.test(norm) && /\b(?:svg|png|two sizes|2 sizes)\b/.test(norm)
  if (concepts) {
    addWork({
      kind: 'task',
      label: `${concepts.value} logo concepts`,
      quantity: String(concepts.value),
      unit: 'concepts',
      subject: 'logo',
      reason: 'Proposed concepts kept separate from final exported concept.',
    })
  } else if (selected) {
    const sizes = /\b(?:two|2) sizes\b/.test(norm)
    addWork({
      kind: 'task',
      label: wholeText,
      condition: 'selected concept only',
      quantity: sizes ? '2' : null,
      unit: sizes ? 'sizes' : 'formats',
      subject: 'logo',
      reason: 'Applies only to the chosen concept, not every proposed concept.',
    })
  } else if (/\bsvg\b/.test(norm) && /\bpng\b/.test(norm)) {
    addWork({ kind: 'task', label: 'Deliver logo in SVG and PNG', unit: 'formats', subject: 'logo', reason: 'Final export formats requested explicitly.' })
  }

  const rounds = count(`(${NUM})\\s+revision\\s+rounds?`)
  if (rounds) {
    addWork({
      kind: 'constraint',
      label: `${rounds.value} revision rounds included`,
      owner: 'shared',
      quantity: String(rounds.value),
      unit: 'revisions',
      subject: 'revisions',
      reason: 'Revision limit stated explicitly.',
    })
  } else if (/\bextra rounds?\b/.test(norm) && q.isConditional) {
    work.push(
      makePoint(deps, q, {
        kind: 'constraint',
        label: wholeText,
        spans: [whole],
        owner: 'shared',
        modality: 'conditional',
        condition: q.condition ?? 'requires approval',
        subject: 'revisions',
        reason: 'Extra rounds require prior approval.',
      }),
    )
  }

  if (/\bfinal pdf\b/.test(norm)) {
    addWork({ kind: 'task', label: wholeText, unit: 'pdf', subject: 'design', reason: 'Final PDF delivery requested explicitly.' })
  }

  if (/\bchoose one\b/.test(norm)) {
    addWork({ kind: 'constraint', label: wholeText, owner: 'client', quantity: '1', unit: 'selection', subject: 'selection', reason: 'Client selects one concept before final exports.' })
  }

  const vagueTiming = findVagueTerms(text).some((v) => v.category === 'timing')
  const season = SEASON.exec(text)
  const preference = LAUNCH_PREFERENCE.test(norm) && (vagueTiming || season !== null)
  if (preference && season && !vagueTiming && dates.length === 0) {
    add({ kind: 'style', label: `Timing preference: "${wholeText}"`, status: 'unclear', owner: 'unknown', modality: 'uncertain', subject: 'timing', reason: 'A preference is not an agreed date.' })
  }
  const milestoneOnly = preference || ((relative || dates.length > 0) && MILESTONE_ONLY.test(norm))
  const describesPlatform = platform !== null && PLATFORM_ONLY.test(norm)
  if (work.length === 0 && !background && !milestoneOnly && !describesPlatform) {
    if (q.isExclusion) {
      addWork({ kind: 'exclusion', label: wholeText, polarity: 'negative', subject: objectSubject(norm) })
    } else if (WORK_VERB.test(norm) || NEED.test(norm) || q.isTentative) {
      const counted = count(`\\b(${NUM})\\s+(?:[a-z]+\\s+)?([a-z]+s)\\b`)
      addWork({
        kind: 'task',
        label: wholeText,
        owner: q.owner === 'unknown' ? 'builder' : q.owner,
        quantity: counted && !dates.length ? String(counted.value) : null,
        unit: counted && !dates.length ? (counted.match[2] ?? null) : null,
        subject: counted ? (WORK_VERB.exec(norm)?.[0] ?? 'work') : objectSubject(norm),
      })
    }
  }
  out.push(...work)

  if (platform) {
    add({
      kind: 'constraint',
      label: work.length > 0 ? text.slice(platform.index) : wholeText,
      status: q.isTentative ? 'unclear' : 'confirmed',
      spans: work.length > 0 ? [phrase(platform.index, text.length - platform.index)] : [whole],
      owner: 'shared',
      subject: 'platform',
      reason: 'Mandatory platform or operating constraint.',
    })
  }

  if (out.length === 0 && !background) {
    add({
      kind: 'constraint',
      label: wholeText,
      status: 'unclear',
      owner: q.owner,
      subject: objectSubject(norm),
      reason: 'General note preserved for human review.',
    })
  }
  return out
}

function mergeEquivalent(points: Point[]): Point[] {
  const seen = new Map<string, Point>()
  for (const p of points) {
    const key = [p.kind, p.label, p.polarity, p.phase, p.status, p.quantity, p.owner].join('|').toLowerCase()
    const prior = seen.get(key)
    if (!prior) seen.set(key, p)
    else if (prior.spans.length < 20) prior.spans.push(...p.spans.slice(0, 20 - prior.spans.length))
  }
  return Array.from(seen.values())
}

export function extractPoints(
  source: Source,
  clauses: Clause[],
  deps: EngineDeps,
): { points: Point[]; isNonActionable: boolean } {
  const wholeNorm = clauses.map((c) => c.normalized).join(' ')
  if (clauses.length === 0 || isPromptInjectionOrGreeting(wholeNorm) && clauses.length === 1) {
    return { points: [], isNonActionable: true }
  }
  const points = clauses
    .filter((c) => !isPromptInjectionOrGreeting(c.normalized))
    .flatMap((c) => clauseDrafts(source, c, inspectQualifiers(c.normalized), deps))
  return { points: mergeEquivalent(points), isNonActionable: points.length === 0 }
}
