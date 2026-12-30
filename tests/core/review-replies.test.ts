import { describe, expect, it } from 'vitest'
import { applyAnswer, previewAnswer, reopenAnswer, type AnswerRequest } from '../../src/core/answers.ts'
import { projectSession } from '../../src/core/project.ts'
import { analyzeRequest, createDefaultDeps, createSessionFromResult } from '../../src/core/verify.ts'
import { appReducer, initialAppState } from '../../src/state/reducer.ts'
import { selectOpenDecisions } from '../../src/state/selectors.ts'
import type { Point, Session } from '../../src/core/types.ts'

const deps = createDefaultDeps()
const session = (text: string) => createSessionFromResult(analyzeRequest(text))
const facts = (s: Session) => s.points.map((p) => p.label)
const open = (s: Session) => s.decisions.filter((d) => d.applicable).map((d) => d.field)
const confirmed = (points: Point[]) => points.filter((p) => p.status === 'confirmed').map((p) => p.label)

function answer(s: Session, field: string, text: string): { next: Session; status: string } {
  const decision = s.decisions.find((d) => d.field === field && d.applicable)
  if (!decision) throw new Error(`no open ${field}`)
  const source = { id: `src_${s.sources.length}`, revision: 1, origin: 'manualReply' as const, raw: text, createdAt: deps.now() }
  const reply = { id: `rep_${s.sources.length}`, decisionId: decision.id, sourceId: source.id, text, origin: 'typed', receivedAt: deps.now() }
  const base = {
    ...s,
    sources: [...s.sources, source],
    manualReplies: [...s.manualReplies, reply],
  } as unknown as Session
  const request: AnswerRequest = { replyId: reply.id, confirmed: true }
  const preview = previewAnswer(base, request, deps)
  return { next: applyAnswer(base, request, preview.token, deps), status: preview.status }
}

describe('first review', () => {
  it('keeps mailing lists, registration and login apart', () => {
    const newsletter = analyzeRequest('Make a landing page with a newsletter signup form. Launch ASAP.')
    expect(confirmed(newsletter.points)).toContain('Newsletter subscription')
    expect(newsletter.points.some((p) => p.subject === 'login')).toBe(false)
    expect(newsletter.points.filter((p) => p.kind === 'task' && /asap/i.test(p.label))).toEqual([])

    const members = analyzeRequest('Members can register for an account, subscribe to our mailing list and log in.')
    expect(confirmed(members.points)).toEqual(expect.arrayContaining(['Account registration', 'Newsletter subscription', 'Login']))
  })

  it('preserves who does what to which object', () => {
    const r = analyzeRequest('I need a web app that lets coaches upload videos and players download them.')
    expect(confirmed(r.points)).toEqual(expect.arrayContaining(['Web app', 'Coaches upload videos', 'Players download videos']))
    expect(r.points.some((p) => p.subject === 'login')).toBe(false)
  })

  it('keeps timing preferences and maybes out of confirmed work', () => {
    const spring = analyzeRequest('We want to launch in the spring if possible.')
    expect(spring.points.filter((p) => p.kind === 'task')).toEqual([])
    expect(spring.points.some((p) => p.status === 'unclear' && /spring/i.test(p.label))).toBe(true)

    const later = analyzeRequest('We need booking. We may want booking reminders.')
    expect(later.points.filter((p) => p.subject === 'booking' && p.status === 'confirmed')).toHaveLength(1)
  })

  it('reads reception approval and flags approval against instant booking', () => {
    const approval = session('Build a booking site for a studio. Reception approves each appointment. No payments.')
    expect(open(approval)).not.toContain('booking.behaviour')
    expect(open(approval)).toContain('booking.pending_slot')
    const clash = session('Online booking please. Reception approves each booking. Bookings are confirmed instantly.')
    expect(open(clash)).toContain('booking.behaviour')
  })

  it('keeps conflicts, repairs, conditional money and emoji offsets honest', () => {
    expect(open(session('Add login to the intranet. Do not add login for the intranet.'))).toContain('conflict.polarity.login')
    const repair = analyzeRequest('Please fix the broken menu on our site. Up to ₹50,000 if the board approves.')
    expect(repair.points.some((p) => p.subject === 'website')).toBe(false)
    expect(repair.points.find((p) => p.subject === 'budget')?.condition).toBeTruthy()
    const raw = '🎉 Add a gallery. Later add a gallery again.'
    for (const p of analyzeRequest(raw).points) for (const s of p.spans) expect(raw.slice(s.start, s.end)).toBe(s.exact)
  })
})

describe('client replies', () => {
  const bakery = () => session('Build a website for our florist. No payments.')

  it.each(['Ask me tomorrow', 'Please use your judgement', 'I have no idea', 'Maybe five', 'You decide', 'Whatever works'])(
    'keeps "%s" open',
    (text) => {
      const { next, status } = answer(bakery(), 'web.pages', text)
      expect(status).toBe('open')
      expect(facts(next).join(' ')).not.toMatch(/Pages:/)
      expect(open(next)).toContain('web.pages')
    },
  )

  it('accepts one page', () => {
    expect(facts(answer(bakery(), 'web.pages', 'Home').next)).toContain('Pages: Home')
  })

  it('leaves two of five outstanding', () => {
    const named = session('Build a website with five pages including Home, About and Contact.')
    expect(named.decisions.find((d) => d.field === 'web.remaining_pages')?.prompt).toMatch(/other 2 pages/)
    const partial = answer(session('Build a website with five pages.'), 'web.pages', 'Home, About and Contact').next
    expect(facts(partial)).toContain('Pages: Home, About, Contact')
    expect(partial.decisions.find((d) => d.field === 'web.remaining_pages' && d.applicable)?.prompt).toMatch(/other 2 pages/)
  })

  it('retires pending-slot follow-ups when the booking decision changes', () => {
    const start = session('Build online booking for our salon. No payments.')
    const approval = answer(start, 'booking.behaviour', 'Reception confirms each request').next
    expect(open(approval)).toContain('booking.pending_slot')
    const held = answer(approval, 'booking.pending_slot', 'Block the slot for others').next
    const first = held.applications?.find((a) => a.decisionId === start.decisions.find((d) => d.field === 'booking.behaviour')?.id)
    const reopened = reopenAnswer(held, first?.id ?? '')
    expect(reopened.applications ?? []).toEqual([])
    expect(reopened.points.some((p) => p.subject === 'booking.pending_slot')).toBe(false)
    const instant = answer(reopened, 'booking.behaviour', 'Confirm immediately').next
    expect(open(instant)).not.toContain('booking.pending_slot')
    expect(projectSession(instant).exclusions.map((l) => l.text).join(' ')).toMatch(/payments/i)
  })
})

describe('counts', () => {
  it('retires the question when its only finding is removed', () => {
    const state = appReducer(initialAppState, { type: 'ANALYZE', text: 'Build online booking.' })
    const question = state.session?.decisions.find((d) => d.field === 'booking.behaviour')
    const after = appReducer(state, { type: 'REMOVE_POINT', pointId: question?.affectedTaskIds[0] ?? '' }).session
    expect(question).toBeDefined()
    expect(selectOpenDecisions(after).map((d) => d.id)).not.toContain(question?.id)
  })
})
