import { approvalOf, approvedVersion } from './snapshot.ts'
import type { Session } from './types.ts'

export type ChangeStatus =
  | 'covered'
  | 'new'
  | 'increased'
  | 'decreased'
  | 'rescheduled'
  | 'commercial'
  | 'removal'
  | 'excluded'
  | 'activated'
  | 'review'

export interface ChangeItem {
  status: ChangeStatus
  quote: string
  previous: string | null
  note: string
}

export interface Baseline {
  approved: number | null
  name: string
  note: string
  requirements: Requirement[]
}

interface Requirement {
  text: string
  excluded: boolean
  tentative: boolean
  money: { currency: string; amount: number; ceiling: boolean } | null
  date: string | null
  quantities: { unit: string; count: number; subject: string[] }[]
  per: string | null
  tokens: string[]
  repair: boolean | null
  supplier: 'client' | 'freelancer' | null
  conditional: boolean
}

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
const UNITS = new Set(['page', 'post', 'clip', 'video', 'concept', 'revision', 'round', 'article', 'word', 'minute', 'second', 'hour', 'day', 'week', 'month', 'screen', 'logo', 'photo', 'image', 'language', 'user', 'file', 'format', 'size', 'item', 'product', 'section', 'slide', 'email', 'report', 'chapter', 'design', 'option', 'banner', 'icon', 'template', 'form'])
const STOP = new Set(
  'a an the and or to of for by with at on in is are be it its this that these them they we our you your i me my us can could would will should please also just now actually instead make made add include including need want like build create develop write design deliver delivery send publish launch website site app page pages work project final deadline due budget fee price cost total make more extra another new change update new no not without remove drop cancel skip do does done supply supplie provide share give client maybe might may later possibly consider eventually someday if unless once after approval subject hello hi hey thanks thank good great morning afternoon evening team regards looking forward sounds how are was has have need needs some any all only still then so as from than up most least max under around about one each every per rupees dollars euros pounds'.split(
    ' ',
  ),
)
const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec'
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const DATES = [
  new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b(?:,?\\s+(\\d{4}))?`),
  new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`),
  /\b(\d{4})-(\d{2})-(\d{2})\b/,
  /\b(?:(?:next|this)\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\bend of (?:the )?(?:week|month)\b|\bnext (?:week|month)\b|\btomorrow\b/,
]
const MONEY = /([$€£₹]|\brs\.?|\binr\b|\busd\b|\beur\b|\bgbp\b)\s*(\d[\d,]*(?:\.\d+)?)(k\b)?|\b(\d[\d,]*(?:\.\d+)?)\s*(dollars|rupees|euros|pounds|inr|usd|eur|gbp)\b/
const CURRENCY: Record<string, string> = { $: 'USD', dollars: 'USD', usd: 'USD', '€': 'EUR', euros: 'EUR', eur: 'EUR', '£': 'GBP', pounds: 'GBP', gbp: 'GBP', '₹': 'INR', rs: 'INR', 'rs.': 'INR', rupees: 'INR', inr: 'INR' }
const NEGATIVE = /\b(?:no|not(?!\s+only)|without|remove|drop|cancel|skip|don't|exclude|excluding)\b/
const TENTATIVE = /\b(?:maybe|might|may(?!\s+\d)|later|possibly|consider(?:ing)?|eventually|someday)\b/
const VERB = /\b(?:add|include|build|create|make|need|want|write|design|deliver|send|fix|edit|remove|drop)\b/

const singular = (word: string) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word)

function readDate(text: string): { key: string; matched: string } | null {
  for (const [index, pattern] of DATES.entries()) {
    const m = pattern.exec(text)
    if (!m) continue
    const month = (name: string) => MONTHS.split('|').indexOf(name.slice(0, 3)) + 1
    if (index === 0) return { key: `${month(m[2] ?? '')}-${Number(m[1])}`, matched: m[0] }
    if (index === 1) return { key: `${month(m[1] ?? '')}-${Number(m[2])}`, matched: m[0] }
    if (index === 2) return { key: `${Number(m[2])}-${Number(m[3])}`, matched: m[0] }
    return { key: m[0], matched: m[0] }
  }
  return null
}

function read(text: string, inherited?: Requirement): Requirement {
  let rest = text.toLowerCase().replace(/’/g, "'")
  const money = MONEY.exec(rest)
  if (money) rest = rest.replace(money[0], ' ')
  const date = readDate(rest)
  if (date) rest = rest.replace(date.matched, ' ')
  const words = rest.match(/[\p{L}\p{N}']+/gu) ?? []
  const quantities: Requirement['quantities'] = []
  words.forEach((word, i) => {
    const count = /^\d+$/.test(word) ? Number(word) : NUMBERS.indexOf(word) + 1
    if (!count) return
    const phrase: string[] = []
    for (const next of words.slice(i + 1, i + 4)) {
      const unit = singular(next)
      if (/^\d+$/.test(next) || (STOP.has(next) && unit !== 'page')) break
      phrase.push(unit)
    }
    const unit = phrase.filter((w) => UNITS.has(w)).at(-1) ?? phrase.at(-1)
    if (unit) quantities.push({ unit, count, subject: phrase.filter((w) => w !== unit && !STOP.has(w)) })
  })
  const tokens = words.map(singular).filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w) && !NUMBERS.includes(w))
  const negative = NEGATIVE.test(rest)
  const tentative = TENTATIVE.test(rest)
  const continuation = inherited && !VERB.test(rest)
  return {
    text,
    excluded: negative || Boolean(continuation && inherited.excluded),
    tentative: tentative || Boolean(continuation && inherited.tentative),
    money: money
      ? {
          currency: CURRENCY[money[1] ?? money[5] ?? ''] ?? '',
          amount: Number((money[2] ?? money[4] ?? '').replace(/,/g, '')) * (money[3] ? 1000 : 1),
          ceiling: /\b(?:up to|at most|max(?:imum)?|under|no more than)\b/.test(text.toLowerCase()),
        }
      : null,
    date: date?.key ?? null,
    quantities,
    per: /\b(?:per|each|every)\s+([a-z]+)/.exec(rest)?.[1] ?? null,
    tokens: [...new Set(tokens)],
    repair: /\b(?:fix|repair|debug)\b/.test(rest) ? true : /\b(?:build|create|rebuild|redesign|develop)\b/.test(rest) ? false : null,
    supplier: !/\b(?:supply|supplies|provides?|sends?|shares?|gives?)\b/.test(rest)
      ? null
      : /\byou\b/.test(rest)
        ? 'freelancer'
        : /\b(?:we|we'll|i|i'll|client)\b/.test(rest)
          ? 'client'
          : null,
    conditional: /\b(?:if|unless|once|subject to|after approval)\b/.test(rest),
  }
}

function clauses(message: string): Requirement[] {
  const parts = message.split(/(?<=[.!?;])\s+|\n+|,\s+(?!\d{4}\b)(?:(?:and|also|plus)\s+)?|\s+(?:and|but|also|plus)\s+/i)
  const out: Requirement[] = []
  for (const part of parts) {
    const text = part.trim().replace(/[.!?;,]+$/, '')
    if (!text) continue
    const item = read(text, out.at(-1))
    if (item.money || item.date || item.quantities.length || item.tokens.length) out.push(item)
  }
  return out
}

export function changeBaseline(session: Session): Baseline {
  const found = approvedVersion(session)
  if (!found) {
    const omitted = new Set(session.edits.filter((e) => e.disposition === 'omitted').map((e) => e.targetId))
    const texts = session.points
      .filter((p) => p.status !== 'missing' && p.kind !== 'style' && !omitted.has(p.id))
      .map((p) => ({ text: p.spans[0]?.exact ?? p.label, excluded: p.polarity === 'negative' }))
    return {
      approved: null,
      name: 'Current draft',
      note: 'Nothing is approved yet. This compares with your current draft.',
      requirements: texts.map((t) => ({ ...read(t.text), excluded: t.excluded || read(t.text).excluded })),
    }
  }
  const version = found
  const how =
    approvalOf(session, version) === 'manual'
      ? 'acknowledgement you recorded manually'
      : 'agreed by link response, identity not verified'
  const terms = version.terms
  const newest = Math.max(...session.agreementVersions.map((v) => v.versionNumber))
  const of = (...kinds: string[]) => (terms.items ?? []).filter((i) => kinds.includes(i.kind)).map((i) => i.text)
  const pageCounts = terms.scope.flatMap((t) => {
    const names = /^Pages: (.+)$/.exec(t)?.[1]?.split(', ')
    return names ? [`${names.length} pages`] : []
  })
  const texts = [
    ...terms.scope,
    ...pageCounts,
    ...(version.supportingExcerpts?.map((e) => e.exact) ?? []),
    ...terms.dependencies.map((d) => d.label),
    ...of('constraint', 'date', 'later'),
  ]
  const price = terms.priceAmount && `${terms.priceCurrency} ${terms.priceAmount}`.trim()
  return {
    approved: version.versionNumber,
    name: `Approved version ${version.versionNumber}`,
    note:
      `Approval: ${how}.` +
      (newest > version.versionNumber ? ` Version ${newest} is newer and not approved, so it is not used.` : ''),
    requirements: [
      ...(price ? [read(price)] : []),
      ...texts.map((t) => read(t)),
      ...of('budget').map((t) => read(t.replace(/^[^:]+: /, ''))),
      ...terms.exclusions.map((t) => ({ ...read(t), excluded: true })),
      ...(terms.proposedDeadline ? [read(terms.proposedDeadline)] : []),
    ],
  }
}

const shared = (a: string[], b: string[]) => a.filter((w) => b.includes(w)).length

function compare(item: Requirement, all: Requirement[]): ChangeItem[] {
  const result = (status: ChangeStatus, previous: Requirement | null, note: string): ChangeItem => ({
    status,
    quote: item.text,
    previous: previous?.text ?? null,
    note,
  })
  const found: ChangeItem[] = []
  const used = new Set<string>()

  if (item.money) {
    const { currency, amount, ceiling } = item.money
    const old = all.find((r) => r.money)
    if (!old?.money) found.push(result('commercial', null, 'No amount was recorded before.'))
    else if (old.money.currency === currency && old.money.amount === amount && old.money.ceiling === ceiling)
      found.push(result('covered', old, 'Same amount.'))
    else
      found.push(
        result('commercial', old, `${old.money.ceiling ? 'Ceiling ' : ''}${old.money.currency} ${old.money.amount} becomes ${ceiling ? 'ceiling ' : ''}${currency} ${amount}.`),
      )
  }

  if (item.date) {
    const dated = all.filter((r) => r.date)
    const same = dated.find((r) => r.date === item.date)
    if (same) found.push(result('covered', same, 'Same date.'))
    else if (dated.length === 1) found.push(result('rescheduled', dated[0] ?? null, 'The date differs.'))
    else found.push(result('review', dated[0] ?? null, dated.length ? 'Several dates exist. Confirm which one moves.' : 'No date was recorded before.'))
  }

  for (const q of item.quantities) {
    for (const word of [q.unit, ...q.subject]) used.add(word)
    const fits = (subject: string[]) => !q.subject.length || !subject.length || shared(q.subject, subject) > 0
    const match = all.flatMap((r) => r.quantities.map((old) => ({ r, old }))).find((m) => m.old.unit === q.unit && fits(m.old.subject))
    if (match) {
      const status: ChangeStatus = q.count > match.old.count ? 'increased' : q.count < match.old.count ? 'decreased' : 'covered'
      if (status === 'covered' && match.r.per !== item.per) found.push(result('review', match.r, 'The per-item distribution differs.'))
      else found.push(result(status, match.r, `${match.old.count} ${match.old.unit}${match.old.count === 1 ? '' : 's'} before, ${q.count} now.`))
      continue
    }
    const near = all.find((r) => r.quantities.some((old) => old.count === q.count) && shared(item.tokens, r.tokens) > 0)
    found.push(near ? result('review', near, 'Same number with a different unit.') : result('new', null, 'This quantity was not in the baseline.'))
  }

  const tokens = item.tokens.filter((w) => !used.has(w))
  if (!tokens.length) return found.length ? found : [result('review', null, 'Could not tell what this refers to.')]

  const ranked = all
    .map((r) => ({ r, score: shared(tokens, r.tokens) / tokens.length }))
    .filter((m) => m.score >= 0.5)
    .sort((a, b) => b.score - a.score || Number(b.r.excluded) - Number(a.r.excluded))
  const best = ranked[0]

  if (!best) {
    if (found.length && found.every((f) => f.status === 'covered') && !item.excluded)
      return [result('review', null, 'Part of this was not in the baseline.')]
    if (found.length && !item.excluded) return [...found, result('new', null, 'Part of this was not in the baseline.')]
    if (item.excluded) return [...found, result('review', null, 'Nothing matching was found, so there may be nothing to remove.')]
    if (item.tentative) return [...found, result('review', null, 'Raised as a possibility, not a firm request.')]
    return [result('new', null, 'Not found in the baseline.')]
  }

  const { r: old, score } = best
  const verdict = (): ChangeItem => {
    if (item.excluded && score < 1) return result('review', old, 'Only part of this matches, so nothing is confirmed as removed.')
    if (item.excluded)
      return old.excluded ? result('covered', old, 'Already excluded.') : result('removal', old, 'Asks to remove or limit this.')
    if (old.excluded) return result('excluded', old, 'This was excluded before.')
    if (item.tentative && !old.tentative) return result('review', old, 'Raised as a possibility, not a firm request.')
    if (!item.tentative && old.tentative) return result('activated', old, 'Possible or later work is now being requested.')
    if (item.conditional !== old.conditional) return result('review', old, 'A condition was added or dropped.')
    if (item.supplier && old.supplier && item.supplier !== old.supplier) return result('review', old, 'Who supplies this has changed.')
    if (item.repair !== null && old.repair !== null && item.repair !== old.repair) return result('review', old, 'Repair and rebuild are different work.')
    if (score < 1) return result('review', old, 'Only part of this matches. The rest may be extra work.')
    return result('covered', old, 'Wording is compatible.')
  }
  const scope = verdict()
  if (found.length && scope.status === 'covered') return found
  return [...found, scope]
}

export function checkChange(message: string, baseline: Baseline): ChangeItem[] {
  const seen = new Set<string>()
  return clauses(message)
    .flatMap((item) => compare(item, baseline.requirements))
    .filter((item) => {
      const key = `${item.status}|${item.quote}|${item.previous}`
      return !seen.has(key) && Boolean(seen.add(key))
    })
}

export function changeReply(items: ChangeItem[], baseline: Baseline): string {
  if (!items.length) return ''
  const against = baseline.approved === null ? 'my current draft, which is not approved yet' : `approved version ${baseline.approved}`
  const sections: [string, ChangeStatus[]][] = [
    ['These appear to match it:', ['covered']],
    ['These were excluded before, so they would be a change:', ['excluded']],
    ['These are new or larger:', ['new', 'increased', 'activated']],
    ['These change dates or money:', ['rescheduled', 'commercial']],
    ['These would reduce or remove work:', ['decreased', 'removal']],
    ['Please confirm what you mean here:', ['review']],
  ]
  const body = sections.flatMap(([title, wanted]) => {
    const lines = items
      .filter((i) => wanted.includes(i.status))
      .map((i) => `- "${i.quote}"${i.previous ? ` (previously "${i.previous}")` : ''}`)
    return lines.length ? [`${title}\n${lines.join('\n')}`] : []
  })
  return [
    `Thanks for the message. I compared it with ${against}.`,
    ...body,
    'Before any change, I will confirm the effect on time and fee with you for your approval.',
  ].join('\n\n')
}
