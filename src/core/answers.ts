import { CONDITIONAL, NEGATION, TENTATIVE, findExcerpt, sentenceAt, spanAt } from './evidence.ts'
import { projectSession } from './project.ts'
import type { AnswerDestination, Calculation, Decision, EngineDeps, Point, Projection, Session, Source } from './types.ts'

export interface AnswerRequest {
  replyId: string
  destination?: AnswerDestination
  excerpt?: string
  owner?: 'client' | 'builder' | 'shared'
  confirmed?: boolean
  acceptChange?: boolean
}

export interface AnswerConflict {
  pointId: string
  oldLabel: string
  oldQuote: string
  newQuote: string
}

export interface ChangeSet {
  added: string[]
  removed: string[]
}

export interface AnswerPreview {
  status: 'ready' | 'needs_change_decision' | 'open' | 'stale' | 'applied'
  reasons: string[]
  followUp: string | null
  question: string
  answer: string
  origin: string
  structured: boolean
  notApplied: string[]
  affected: { id: string; label: string; quote: string }[]
  conflicts: AnswerConflict[]
  changes: { tasks: ChangeSet; inputs: ChangeSet; exclusions: ChangeSet; constraints: ChangeSet; open: ChangeSet }
  calculation: string | null
  affectedVersions: number[]
  token: string
}

const NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
}
const NUMBER = `\\d+|${Object.keys(NUMBERS).join('|')}`
const DATE = /\b(january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\b\d{1,2}(st|nd|rd|th)\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\b|\b(in|within) (\d+|a|one|two|three|four|six) (day|week|month)s?\b|\bend of\b|\bnext (week|month)\b/i

const SIMPLE_RULES: Record<string, { label: string; valid: (text: string) => boolean; need: string }> = {
  'timing.target_date': { label: 'Target date', valid: (t) => DATE.test(t), need: 'a calendar date, weekday or stated period' },
  'timing.calendar_anchor': { label: 'Target date', valid: (t) => DATE.test(t), need: 'a calendar date, weekday or stated period' },
  'design.export_sizes': { label: 'Export sizes', valid: (t) => (t.match(/\d+\s*[x×:]\s*\d+|\b(svg|png|jpe?g|pdf|square|vertical|horizontal|story|banner|thumbnail|favicon|a4|a3)\b/gi)?.length ?? 0) >= 2, need: 'both sizes or formats' },
  'design.revisions': { label: 'Revision rounds', valid: (t) => new RegExp(`\\b(${NUMBER}|no|unlimited)\\b`, 'i').test(t), need: 'a number of rounds' },
  'booking.behaviour': { label: 'Booking behaviour', valid: (t) => /instant|immediate|automatic|confirm|approv|review|request|hold|pending|waitlist/i.test(t) && !/\b(instant|immediate|automatic)\w*\b.*\bor\b.*\b(approv|review|request)|\b(approv|review|request)\w*\b.*\bor\b.*\b(instant|immediate|automatic)/i.test(t), need: 'whether the time is confirmed at once or needs approval' },
  'booking.pending_slot': { label: 'Pending slot rule', valid: (t) => /block|hold|lock|reserv|first|another|other|queue|waitlist|available/i.test(t), need: 'whether the slot stays available to others' },
}
const EVASIVE =
  /\b(?:ask me|use your (?:own )?(?:judge?ment|discretion)|your (?:call|choice)|you (?:decide|choose|pick)|up to you|whatever (?:you|works)|no idea|(?:don't|don’t|do not) know|get back to you|let you know|will confirm|decide (?:it )?later|not (?:yet )?decided|it depends)\b/i
const NOT_A_PAGE = /\b(?:me|you|your|i|we|us|it|that|this|please|tomorrow|later|yes|no|sure|ok|okay|fine|thanks|don't|can|will|would|should|is|are)\b/i
const PAGE_FIELDS = new Set(['web.pages', 'web.remaining_pages'])
const STRUCTURED = new Set([...Object.keys(SIMPLE_RULES), ...PAGE_FIELDS, 'video.format_assignment'])

const STOP = new Set('no not without at launch online the a an do does include included exclude any for we i need please add in on of and or is are be want with to our also now later yet it this that'.split(' '))

function topicWords(text: string): string[] {
  const canonical = text
    .toLowerCase()
    .replace(/sign[- ]?in|log[- ]?in|signin/g, 'login')
    .replace(/appointments?|bookings?/g, 'booking')
    .replace(/subtitles?|captions?/g, 'captions')
    .replace(/payments?|\bpay\b|stripe|paypal/g, 'payment')
  return (canonical.match(/[a-z]+/g) ?? []).filter((w) => !STOP.has(w) && !(w in NUMBERS))
}

function counts(text: string): { n: number; unit: string }[] {
  const pattern = new RegExp(`\\b(${NUMBER})[\\s-]+(page|clip|concept|revision|round|export|video|article)s?\\b`, 'gi')
  return [...text.matchAll(pattern)].map(([, amount = '', unit = '']) => ({
    n: NUMBERS[amount.toLowerCase()] ?? Number(amount),
    unit: unit.toLowerCase(),
  }))
}

function numberOf(value: string | null): number | null {
  if (!value) return null
  const n = NUMBERS[value.toLowerCase()] ?? Number.parseInt(value, 10)
  return Number.isFinite(n) ? n : null
}

function parsePages(text: string, known: string[]): string[] {
  const list = text
    .replace(/[.!]+$/, '')
    .replace(/^.*?(?::|\bare\b|\binclude\b|\bneed\b|\bwant\b|\bbe\b)\s*/i, '')
  const seen = new Set(known.map((k) => k.toLowerCase()))
  const names: string[] = []
  for (const part of list.split(/,|;|\n|&|\+|\band\b/i)) {
    const name = part.trim().replace(/^(a|an|the)\s+/i, '').replace(/\s+pages?$/i, '')
    if (!name || name.split(/\s+/).length > 4 || /\bpages?\b|^\d/i.test(name) || name.toLowerCase() in NUMBERS || NOT_A_PAGE.test(name)) continue
    if (seen.has(name.toLowerCase())) continue
    seen.add(name.toLowerCase())
    names.push(name)
  }
  return names
}

function quoteOf(point: Point): string {
  return point.spans.map((s) => s.exact).join(' / ')
}

function diff(before: Projection, after: Projection, key: 'builderTasks' | 'clientInputs' | 'exclusions' | 'constraints' | 'openItems'): ChangeSet {
  const a = before[key].map((l) => l.text)
  const b = after[key].map((l) => l.text)
  return { added: b.filter((t) => !a.includes(t)), removed: a.filter((t) => !b.includes(t)) }
}

function evaluate(session: Session, request: AnswerRequest, deps: EngineDeps): { preview: AnswerPreview; next: Session } {
  const reply = session.manualReplies.find((r) => r.id === request.replyId)
  const decision = session.decisions.find((d) => d.id === reply?.decisionId)
  const source = session.sources.find((s) => s.id === reply?.sourceId)
  const question = decision ? (session.questionOverrides[decision.id] ?? decision.prompt) : ''
  const empty: ChangeSet = { added: [], removed: [] }
  const preview: AnswerPreview = {
    status: 'open',
    reasons: [],
    followUp: null,
    question,
    answer: reply?.text ?? '',
    origin: reply?.origin ?? '',
    structured: decision ? STRUCTURED.has(decision.field) : false,
    notApplied: [],
    affected: [],
    conflicts: [],
    changes: { tasks: empty, inputs: empty, exclusions: empty, constraints: empty, open: empty },
    calculation: null,
    affectedVersions: [],
    token: JSON.stringify([
      session.id, session.sourceRevision, session.editRevision, question, request.replyId,
      request.destination ?? null, request.excerpt ?? null, request.owner ?? null,
      request.confirmed ?? false, request.acceptChange ?? false,
    ]),
  }
  const stop = (status: AnswerPreview['status'], reason: string, followUp: string | null = null) => ({
    preview: { ...preview, status, reasons: [reason], followUp },
    next: session,
  })

  if (!reply || !decision || !source) return stop('stale', 'This answer no longer belongs to the current review.')
  if (session.applications?.some((a) => a.decisionId === decision.id || a.replyId === reply.id)) {
    return stop('applied', 'This question already has an applied answer. Reopen it to change it.')
  }
  if (!decision.applicable) return stop('stale', 'This question no longer applies.')
  if (reply.question !== undefined && reply.question !== question) {
    return stop('stale', 'The question wording changed after it was sent. Ask again with the current wording.', question)
  }

  const answer = reply.text.trim()
  if (!answer) return stop('open', 'The question was skipped.', question)
  const excerpt = (request.excerpt ?? answer).trim()
  const span = findExcerpt(source, excerpt)[0]
  if (!span) return stop('open', 'Choose an exact excerpt from the answer.')
  const context = preview.structured ? answer : sentenceAt(source.raw, span.start, span.end)
  const followUp = `Can you confirm one precise choice? ${question}`
  if (EVASIVE.test(context)) return stop('open', 'The answer does not make a choice yet.', followUp)
  if (TENTATIVE.test(context)) return stop('open', 'The answer is tentative or uncertain.', followUp)
  if (CONDITIONAL.test(context)) return stop('open', 'The answer depends on a condition.', followUp)

  const bare = /^(yes|no|yep|nope|sure|ok(ay)?|fine)[.!]*$/i.test(answer)
  if (bare && (/\bor\b/i.test(question) || (request.destination !== 'constraint' && request.destination !== 'exclusion'))) {
    return stop('open', 'A bare yes or no does not say which choice was made.', followUp)
  }
  if (!preview.structured && !request.destination) return stop('open', 'Choose where this answer belongs.')

  const destination: AnswerDestination = request.destination ?? 'constraint'
  if (destination === 'deliverable' && NEGATION.test(sentenceAt(source.raw, span.start, span.end))) {
    return stop('open', 'This sentence is negative, so it cannot become builder work.', followUp)
  }

  const superseded = new Set((session.applications ?? []).flatMap((a) => a.supersededPointIds))
  const live = session.points.filter((p) => !superseded.has(p.id))
  const confirmed = live.filter((p) => p.status === 'confirmed')
  let label = preview.structured || destination === 'deliverable' || destination === 'input' || destination === 'exclusion' ? excerpt : `${question} — ${excerpt}`
  if (bare) label = `${question} — ${excerpt}`
  const conflicting = new Set<Point>()
  let missingPages = 0

  const simple = SIMPLE_RULES[decision.field]
  if (simple) {
    if (!simple.valid(excerpt)) return stop('open', `The answer needs ${simple.need}.`, followUp)
    label = `${simple.label}: ${excerpt}`
  }

  if (PAGE_FIELDS.has(decision.field)) {
    if (NEGATION.test(answer)) return stop('open', 'List only the pages to include.', followUp)
    const known = confirmed.filter((p) => p.quantity === null).flatMap((p) => p.label.match(/\b(Home|About|Contact|Work|Services|Blog|Gallery|Pricing|Portfolio|FAQ)\b/g) ?? [])
    const names = parsePages(answer, known)
    const countPoint = confirmed.find((p) => p.unit?.startsWith('page') && numberOf(p.quantity) !== null)
    const ceiling = countPoint ? /up to|at most|maximum/i.test(`${countPoint.label} ${quoteOf(countPoint)}`) : false
    const asked = numberOf(question.match(new RegExp(`other (${NUMBER})`, 'i'))?.[1] ?? null)
    const total = numberOf(countPoint?.quantity ?? null)
    const need = decision.field === 'web.remaining_pages' ? (asked ?? 1) : ceiling ? 1 : (total ?? 1)
    if (names.length === 0) return stop('open', `The answer names 0 of ${need} pages still needed.`, followUp)
    if (!ceiling && total !== null) missingPages = Math.max(0, need - names.length)
    const limit = decision.field === 'web.remaining_pages' ? need : total
    if (countPoint && limit !== null && names.length > limit) conflicting.add(countPoint)
    label = `Pages: ${names.join(', ')}`
  }

  const clipPoint = confirmed.find((p) => p.unit?.startsWith('clip') && numberOf(p.quantity) !== null)
  let formats = 0
  if (decision.field === 'video.format_assignment') {
    const perItem = /\b(each|every|per)\b|\bclips? \d/i.test(answer)
    const named = new Set((answer.toLowerCase().match(/square|vertical|horizontal|landscape|portrait|\d+:\d+/g) ?? []))
    if (!perItem || (!named.size && !/\bboth\b/i.test(answer))) {
      return stop('open', 'The answer needs to say which formats each clip gets.', followUp)
    }
    if (/\b(each|every) (clip|video|one)\b|\bper (clip|video)\b/i.test(answer)) {
      formats = /\bboth\b/i.test(answer) ? 2 : /\bor\b/i.test(answer) ? 0 : named.size
    }
    label = `Formats: ${excerpt}`
  }

  for (const stated of counts(excerpt)) {
    for (const point of confirmed) {
      if (point.unit?.startsWith(stated.unit) && numberOf(point.quantity) !== null && numberOf(point.quantity) !== stated.n) {
        conflicting.add(point)
      }
    }
  }
  const words = new Set(topicWords(excerpt))
  const negative = destination === 'exclusion' || NEGATION.test(excerpt)
  for (const point of confirmed) {
    const opposite = negative
      ? destination === 'exclusion' && point.polarity === 'positive' && point.kind === 'task'
      : point.polarity === 'negative'
    if (!opposite) continue
    const topics = topicWords(point.label)
    const hit = negative ? topics.length > 0 && [...words].every((w) => topics.includes(w)) : topics.some((w) => words.has(w))
    if (hit) conflicting.add(point)
  }

  const replySource: Source = source
  const point: Point = {
    id: deps.createId('pt'),
    kind: destination === 'deliverable' ? 'task' : destination === 'constraint' && decision.field.startsWith('timing.') ? 'date' : destination,
    label,
    status: 'confirmed',
    spans: [spanAt(replySource, span.start, span.end)],
    owner: request.owner ?? (destination === 'input' ? 'client' : destination === 'deliverable' ? 'builder' : 'shared'),
    phase: null,
    polarity: destination === 'exclusion' ? 'negative' : 'positive',
    modality: destination === 'exclusion' ? 'negative' : 'explicit',
    condition: null,
    quantity: null,
    unit: null,
    subject: decision.field,
    affectedIds: [],
    reason: `${reply.origin}, in answer to: ${question}`.slice(0, 2000),
    origin: 'manual',
  }

  const supersededNow = [
    ...decision.pointIds.filter((id) => live.some((p) => p.id === id && p.status !== 'confirmed')),
    ...[...conflicting].map((p) => p.id),
  ]
  const calculations: Calculation[] = []
  const clips = numberOf(clipPoint?.quantity ?? null)
  if (clipPoint && clips && formats > 1 && !conflicting.has(clipPoint)) {
    calculations.push({
      id: deps.createId('calc'),
      operands: [String(clips), String(formats)],
      ruleId: 'video.answer_allocation',
      supportingPointIds: [clipPoint.id, point.id],
      expression: `${clips} clips × ${formats} formats`,
      result: String(clips * formats),
      unit: 'exports',
    })
  }

  const toggled = new Set<string>([decision.id])
  const gone = new Set([...superseded, ...supersededNow])
  for (const d of session.decisions) {
    if (d.applicable && d.pointIds.length > 0 && d.pointIds.every((id) => gone.has(id))) toggled.add(d.id)
  }
  const added: Decision[] = []
  if (decision.field === 'booking.behaviour') {
    const pending = session.decisions.find((d) => d.field === 'booking.pending_slot')
    const approval = /approv|review|request|\bmanual|\b(?:reception|staff|we|team|i)\b.*\bconfirm/i.test(excerpt) && !/instant|immediate|automatic/i.test(excerpt)
    if (!approval && pending?.applicable) toggled.add(pending.id)
    if (approval && !pending) {
      added.push({
        ...decision,
        id: deps.createId('dec'),
        field: 'booking.pending_slot',
        pointIds: [],
        prompt: 'While a request is pending, can another customer request the same slot?',
        privateReason: 'Staff approval leaves a slot pending.',
        sourceOrder: session.decisions.length,
        responseIds: [],
        applicable: true,
      })
    }
  }

  if (missingPages > 0) {
    const stated = confirmed.filter((p) => p.quantity === null).flatMap((p) => p.label.match(/\b(Home|About|Contact|Work|Services|Blog|Gallery|Pricing|Portfolio|FAQ)\b/g) ?? [])
    const all = [...new Set([...stated, ...(label.replace(/^Pages: /, '').split(', '))])]
    added.push({
      ...decision,
      id: deps.createId('dec'),
      field: 'web.remaining_pages',
      prompt: `Besides ${all.join(', ')}, what ${missingPages === 1 ? 'is the other page' : `are the other ${missingPages} pages`}?`.slice(0, 300),
      privateReason: 'The reply named only some of the agreed page count.',
      sourceOrder: session.decisions.length,
      responseIds: [],
      applicable: true,
    })
  }

  const clearedTicks = supersededNow.filter((id) => session.checklistTicks[id])
  const next: Session = {
    ...session,
    editRevision: session.editRevision + 1,
    points: [...session.points, point],
    calculations: [...session.calculations, ...calculations],
    decisions: [...session.decisions.map((d) => (toggled.has(d.id) ? { ...d, applicable: false } : d)), ...added],
    selectedQuestionIds: [...session.selectedQuestionIds, ...added.map((d) => d.id)],
    checklistTicks: Object.fromEntries(Object.entries(session.checklistTicks).filter(([id]) => !supersededNow.includes(id))),
    applications: [
      ...(session.applications ?? []),
      {
        id: deps.createId('app'),
        replyId: reply.id,
        decisionId: decision.id,
        addedPointIds: [point.id],
        supersededPointIds: supersededNow,
        calculationIds: calculations.map((c) => c.id),
        clearedTicks,
        toggledDecisionIds: [...toggled],
        addedDecisionIds: added.map((d) => d.id),
        appliedAt: deps.now(),
      },
    ],
  }

  const before = projectSession(session)
  const after = projectSession(next)
  preview.changes = {
    tasks: diff(before, after, 'builderTasks'),
    inputs: diff(before, after, 'clientInputs'),
    exclusions: diff(before, after, 'exclusions'),
    constraints: diff(before, after, 'constraints'),
    open: diff(before, after, 'openItems'),
  }
  preview.affected = live.filter((p) => supersededNow.includes(p.id)).map((p) => ({ id: p.id, label: p.label, quote: quoteOf(p) }))
  preview.conflicts = [...conflicting].map((p) => ({ pointId: p.id, oldLabel: p.label, oldQuote: quoteOf(p), newQuote: excerpt }))
  preview.calculation = calculations[0] ? `${calculations[0].expression} = ${calculations[0].result} ${calculations[0].unit}` : null
  preview.affectedVersions = session.agreementVersions.map((v) => v.versionNumber)
  preview.notApplied = source.raw
    .split(/(?<=[.!?;\n])/)
    .map((s) => s.trim())
    .filter((s) => s && !excerpt.includes(s) && !s.includes(excerpt))

  if (conflicting.size > 0 && !request.acceptChange) {
    preview.status = 'needs_change_decision'
    preview.reasons = ['This changes something stated earlier. Decide whether to replace it.']
  } else if (!preview.structured && !request.confirmed) {
    preview.reasons = ['Confirm the destination before applying.']
  } else {
    preview.status = 'ready'
    if (missingPages > 0) preview.reasons = [`Only part of this is settled. ${missingPages} page${missingPages === 1 ? ' stays' : 's stay'} open as a follow-up question.`]
  }
  return { preview, next }
}

export function previewAnswer(session: Session, request: AnswerRequest, deps: EngineDeps): AnswerPreview {
  return evaluate(session, request, deps).preview
}

export function applyAnswer(session: Session, request: AnswerRequest, token: string, deps: EngineDeps): Session {
  const { preview, next } = evaluate(session, request, deps)
  return preview.status === 'ready' && preview.token === token ? next : session
}

export function reopenAnswer(session: Session, applicationId: string): Session {
  const target = session.applications?.find((a) => a.id === applicationId)
  const dependent = session.applications?.find((a) => target?.addedDecisionIds.includes(a.decisionId))
  if (dependent) return reopenAnswer(reopenAnswer(session, dependent.id), applicationId)
  const app = session.applications?.find((a) => a.id === applicationId)
  if (!app) return session
  return {
    ...session,
    editRevision: session.editRevision + 1,
    points: session.points.filter((p) => !app.addedPointIds.includes(p.id)),
    calculations: session.calculations.filter((c) => !app.calculationIds.includes(c.id)),
    decisions: session.decisions
      .filter((d) => !app.addedDecisionIds.includes(d.id))
      .map((d) => (app.toggledDecisionIds.includes(d.id) ? { ...d, applicable: true } : d)),
    selectedQuestionIds: session.selectedQuestionIds.filter((id) => !app.addedDecisionIds.includes(id)),
    checklistTicks: { ...session.checklistTicks, ...Object.fromEntries(app.clearedTicks.map((id) => [id, true])) },
    applications: session.applications?.filter((a) => a.id !== applicationId),
  }
}
