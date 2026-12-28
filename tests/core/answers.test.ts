import { describe, expect, it } from 'vitest'
import { applyAnswer, previewAnswer, type AnswerRequest } from '../../src/core/answers.ts'
import { projectSession } from '../../src/core/project.ts'
import { analyzeRequest, createDefaultDeps, createSessionFromResult } from '../../src/core/verify.ts'
import type { Decision, Point, Session } from '../../src/core/types.ts'
import { appReducer, initialAppState, type AppAction, type AppState } from '../../src/state/reducer.ts'
import { selectReadiness, selectVersionResponse } from '../../src/state/selectors.ts'
import { parseProjectEnvelope, serializePrivateReview, parseImportedFileText } from '../../src/io/portable.ts'
import { projectEnvelopeSchema } from '../../shared/schemas.ts'

const deps = createDefaultDeps()
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing value')
  return value
}
const run = (state: AppState, ...actions: AppAction[]) => actions.reduce(appReducer, state)
const start = (text: string) => run(initialAppState, { type: 'ANALYZE', text })

function ask(state: AppState, field: string, prompt: string, pointIds: string[] = []): { state: AppState; decision: Decision } {
  const decision: Decision = {
    id: `dec_${field}`, field, pointIds, affectedTaskIds: [], prompt, privateReason: '', priorityTier: 2,
    sourceOrder: 0, applicable: true, exampleKind: null, responseIds: [],
  }
  const session = must(state.session)
  return { state: { ...state, session: { ...session, decisions: [...session.decisions, decision] } }, decision }
}

function reply(state: AppState, decisionId: string, replyText: string): { state: AppState; replyId: string } {
  const next = run(state, { type: 'REVIEW_REPLY', decisionId, replyText, prediction: replyText, comparison: 'same' })
  return { state: next, replyId: must(must(next.session).manualReplies.at(-1)).id }
}

function apply(state: AppState, request: AnswerRequest): AppState {
  const preview = previewAnswer(must(state.session), request, deps)
  return run(state, { type: 'APPLY_ANSWER', request, token: preview.token })
}

function fact(state: AppState, patch: Partial<Point>): AppState {
  const session = must(state.session)
  const point: Point = {
    id: 'pt_fact', kind: 'constraint', label: 'fact', status: 'confirmed', spans: [], owner: 'shared', phase: null,
    polarity: 'positive', modality: 'explicit', condition: null, quantity: null, unit: null, subject: null,
    affectedIds: [], reason: '', origin: 'engine', ...patch,
  }
  return { ...state, session: { ...session, points: [...session.points, point] } }
}

const tasks = (session: Session) => projectSession(session).builderTasks.map((l) => l.text)

describe('R15 tentative answers', () => {
  it('keeps uncertain, conditional, empty and bare answers open even via the reducer', () => {
    for (const text of ['Maybe five pages. I am not sure yet.', 'Five pages if budget allows.', 'Home, About?', 'Home and About, up to you.', 'yes', 'TBD', '']) {
      const asked = ask(start('Build a website.'), 'web.pages', 'Which pages or sections should be included at launch?')
      const answered = reply(asked.state, asked.decision.id, text)
      const request = { replyId: answered.replyId, destination: 'deliverable' as const, confirmed: true, acceptChange: true }
      expect(previewAnswer(must(answered.state.session), request, deps).status).toBe('open')
      const after = apply(answered.state, request)
      expect(after.session).toBe(answered.state.session)
      expect(must(after.session).manualReplies).toHaveLength(1)
    }
  })

  it('never turns a negative sentence fragment into work', () => {
    const asked = ask(start('Build a website.'), 'custom.a', 'Anything about chat?')
    const answered = reply(asked.state, asked.decision.id, 'Do not build a live chat.')
    const request = { replyId: answered.replyId, destination: 'deliverable' as const, excerpt: 'live chat', confirmed: true }
    expect(previewAnswer(must(answered.state.session), request, deps).status).toBe('open')
  })
})

describe('booking answers', () => {
  it('keeps an either-or or delegated choice open', () => {
    for (const text of ['instant or approval, you decide', 'Instant confirmation or staff approval.']) {
      const asked = ask(start('Build a website.'), 'booking.behaviour', 'How is a selected time confirmed?')
      const answered = reply(asked.state, asked.decision.id, text)
      expect(previewAnswer(must(answered.state.session), { replyId: answered.replyId, confirmed: true }, deps).status).toBe('open')
    }
  })
})

describe('selecting a fragment', () => {
  it('cannot lift affirmative work out of a negative or tentative sentence', () => {
    for (const [raw, kind, status] of [['Do not build live chat.', 'exclusion', 'confirmed'], ['Maybe add live chat.', 'task', 'unclear']] as const) {
      const state = start(raw)
      const source = must(state.session).sources[0]
      const at = raw.indexOf('live chat')
      const next = run(state, { type: 'ADD_SELECTED_POINT', sourceId: must(source).id, start: at, end: at + 9, kind: 'task', owner: 'builder' })
      expect(must(next.session).points.at(-1)).toMatchObject({ kind, status })
    }
  })
})

describe('R16 apply once and reopen', () => {
  const names = 'Services, Gallery, FAQ and Pricing.'

  it('rejects a partial list, applies an exact one once, and reopens it', () => {
    const base = fact(start('Build a website.'), { quantity: '4', unit: 'pages', label: '4 pages' })
    const asked = ask(base, 'web.pages', 'Which pages or sections should be included at launch?')
    const short = reply(asked.state, asked.decision.id, 'Services and Gallery.')
    expect(previewAnswer(must(short.state.session), { replyId: short.replyId }, deps).status).toBe('open')

    const full = reply(asked.state, asked.decision.id, names)
    const before = must(full.state.session)
    const applied = apply(full.state, { replyId: full.replyId })
    expect(projectSession(must(applied.session)).constraints.map((l) => l.text)).toContain('Pages: Services, Gallery, FAQ, Pricing')
    expect(apply(applied, { replyId: full.replyId }).session).toBe(applied.session)

    const reopened = run(applied, { type: 'REOPEN_ANSWER', applicationId: must(must(must(applied.session).applications)[0]).id })
    expect(must(reopened.session).points).toEqual(before.points)
    expect(must(reopened.session).decisions).toEqual(before.decisions)
    expect(must(reopened.session).manualReplies).toHaveLength(1)
  })

  it('does not apply to reworded questions or stale tokens, and dedupes link replies', () => {
    const asked = ask(start('Build a website.'), 'timing.target_date', 'When?')
    const receive: AppAction = { type: 'RECEIVE_REPLY', sessionId: must(asked.state.session).id, roomId: 'r1', decisionId: asked.decision.id, question: 'When?', text: '4 May 2027' }
    const once = run(asked.state, receive, receive)
    expect(must(once.session).manualReplies).toHaveLength(1)
    const replyId = must(must(once.session).manualReplies[0]).id
    const token = previewAnswer(must(once.session), { replyId }, deps).token
    const edited = run(once, { type: 'EDIT_QUESTION', decisionId: asked.decision.id, text: 'What is the draft date?' })
    expect(previewAnswer(must(edited.session), { replyId }, deps).status).toBe('stale')
    expect(applyAnswer(must(edited.session), { replyId }, token, deps)).toBe(edited.session)
    expect(must(apply(once, { replyId }).session).applications).toHaveLength(1)
  })
})

describe('R17 contradicting an exclusion', () => {
  it('shows old and new quotes and keeps scope until an explicit change decision', () => {
    const base = start('Build a website. No online payments at launch.')
    const asked = ask(base, 'custom.pay', 'Anything else for launch?')
    const answered = reply(asked.state, asked.decision.id, 'Add online payments.')
    const request = { replyId: answered.replyId, destination: 'deliverable' as const, confirmed: true }
    const preview = previewAnswer(must(answered.state.session), request, deps)
    expect(preview.status).toBe('needs_change_decision')
    expect(preview.conflicts[0]?.oldQuote).toMatch(/No online payments/i)
    expect(preview.conflicts[0]?.newQuote).toBe('Add online payments.')
    expect(apply(answered.state, request).session).toBe(answered.state.session)
    const changed = apply(answered.state, { ...request, acceptChange: true })
    expect(tasks(must(changed.session))).toContain('Add online payments.')
    expect(projectSession(must(changed.session)).exclusions.map((l) => l.text).join()).not.toMatch(/payment/i)
  })

  it('derives a clip total only from an explicit per-clip assignment', () => {
    const base = fact(start('Edit 4 clips. Deliver square and vertical versions.'), { id: 'pt_clips', quantity: '4', unit: 'clips' })
    const asked = ask(base, 'video.format_assignment', 'Which formats do you need for each clip?')
    const vague = reply(asked.state, asked.decision.id, 'Square and vertical.')
    expect(previewAnswer(must(vague.state.session), { replyId: vague.replyId }, deps).status).toBe('open')
    const exact = reply(asked.state, asked.decision.id, 'Both formats for each clip.')
    expect(previewAnswer(must(exact.state.session), { replyId: exact.replyId }, deps).calculation).toBe('4 clips × 2 formats = 8 exports')
  })
})

const terms = {
  title: 'Site', scope: ['Website'], exclusions: [], dependencies: [], deliveryCriteria: 'Loads on mobile',
  revisionAllowance: '', priceAmount: '', priceCurrency: '', reviewPeriod: '', proposedDeadline: '', timezone: '',
  cancellationTerms: '', reviewer: '', disputeTerms: '', paymentMode: 'external' as const,
}

function snapshot(state: AppState): AppState {
  return run(state, { type: 'SNAPSHOT', sessionId: must(state.session).id, terms, digest: null })
}

describe('R19 delivery and R21 proposal versions', () => {
  it('rejects empty and duplicate delivery attempts', () => {
    const state = snapshot(start('Build a website.'))
    const version = must(must(state.session).agreementVersions[0])
    const attempt = { agreementVersionId: version.id, checkIds: [`${version.id}:scope:0`, 'Website'], previewUrl: null, reviewSteps: '', notes: '', outcome: 'submitted' as const, externalPaymentNote: null }
    const add = (patch: object): AppAction => ({ type: 'ADD_DELIVERY_ATTEMPT', attempt: { ...attempt, ...patch } })
    expect(must(run(state, add({}), add({ agreementVersionId: 'none', reviewSteps: 'Open the home page' })).session).deliveryAttempts).toHaveLength(0)
    expect(must(run(state, add({ previewUrl: 'https://a.test', outcome: 'correction_requested' })).session).deliveryAttempts).toHaveLength(0)
    const good = add({ reviewSteps: 'Open the home page on a phone' })
    const after = run(state, good, good)
    expect(must(after.session).deliveryAttempts).toHaveLength(1)
    expect(must(must(after.session).deliveryAttempts[0]).checkIds).toEqual([`${version.id}:scope:0`])
  })

  it('binds a response to one version and reopens readiness on change', () => {
    let state = snapshot(start('Build a website.'))
    const v1 = must(must(state.session).agreementVersions[0])
    state = snapshot(state)
    const v2 = must(must(state.session).agreementVersions[1])
    state = run(state, { type: 'RECORD_PROPOSAL_RESPONSE', sessionId: must(state.session).id, versionId: v1.id, roomId: 'r', decision: 'agrees', reason: '', respondedAt: 'now' })
    expect(selectVersionResponse(must(state.session), v2.id)).toBeNull()
    expect(selectReadiness(state.session).blockersStart.join()).toMatch(/No client agreement received for version 2/)
    state = run(state, { type: 'RECORD_PROPOSAL_RESPONSE', sessionId: must(state.session).id, versionId: v2.id, roomId: 'r2', decision: 'agrees', reason: '', respondedAt: 'now' })
    expect(selectReadiness(state.session).blockersStart.join()).not.toMatch(/No client agreement|scope changed/)
    state = run(state, { type: 'REMOVE_POINT', pointId: must(must(state.session).points.find((p) => p.kind === 'task')).id })
    expect(selectReadiness(state.session).blockersStart.join()).toMatch(/scope changed/)
    expect(must(state.session).agreementVersions[0]).toEqual(v1)
  })
})

describe('R14 long and repeated input round trips', () => {
  it('saves and re-imports without losing the original', () => {
    for (const text of [`Build a website. ${'a'.repeat(370)}`, `Build a website. ${'We need it quickly. '.repeat(65)}`]) {
      const session = createSessionFromResult(analyzeRequest(text, 'pasted', 1, deps), deps)
      const exported = serializePrivateReview(session)
      expect(exported.ok).toBe(true)
      if (!exported.ok) continue
      const imported = parseImportedFileText(exported.json, exported.json.length)
      expect(imported.kind === 'private' && must(imported.session.sources[0]).raw).toBe(text)
      const migrated = parseProjectEnvelope(exported.json)
      expect(migrated.ok).toBe(true)
      if (migrated.ok) expect(projectEnvelopeSchema.safeParse(migrated.envelope).success).toBe(true)
    }
  })

  it('refuses a tampered offset', () => {
    const exported = serializePrivateReview(must(start('Build a website 🎉 today.').session))
    if (!exported.ok) throw new Error(exported.error)
    const bad = JSON.parse(exported.json)
    bad.data.points.find((p: Point) => p.spans.length).spans[0].start += 1
    expect(parseProjectEnvelope(JSON.stringify(bad)).ok).toBe(false)
  })
})

describe('manual brief', () => {
  it('flags a custom draft as stale when evidence changes', async () => {
    const { selectBrief } = await import('../../src/state/selectors.ts')
    let state = run(start('Build a website.'), { type: 'SET_BRIEF_DRAFT', text: 'mine' })
    expect(selectBrief(must(state.session))).toEqual({ text: 'mine', isManual: true, stale: false })
    state = run(state, { type: 'REMOVE_POINT', pointId: must(must(state.session).points[0]).id }, { type: 'UNDO' })
    expect(selectBrief(must(state.session)).text).toBe('mine')
    state = run(state, { type: 'REMOVE_POINT', pointId: must(must(state.session).points.find((p) => p.kind === 'task')).id })
    expect(selectBrief(must(state.session)).stale).toBe(true)
  })
})
