import { Link } from 'react-router'
import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { findSpanInRaw } from '../core/source.ts'
import { fetchCapabilities, requestAdditionalDetails } from '../io/ai.ts'
import { useSession } from '../state/commands.ts'
import { selectCurrentSource, selectOpenDecisions } from '../state/selectors.ts'
import { Modal } from './ConfirmationDialog.tsx'
import { CopyButton } from './CopyButton.tsx'

const muted = { color: 'var(--color-secondary)' }
const rule = { borderColor: 'var(--color-border)' }

export function AiAssist() {
  const { state, dispatch } = useSession()
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(0)
  const [open, setOpen] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const session = state.session
  const source = selectCurrentSource(state.session)

  useEffect(() => {
    const controller = new AbortController()
    void fetchCapabilities(controller.signal).then((cap) => {
      if (controller.signal.aborted) return
      setEnabled(cap.aiEnabled)
      setWait(cap.retryAfter ?? 0)
    })
    return () => {
      controller.abort()
      abortRef.current?.abort()
    }
  }, [])

  const cooling = wait > 0

  useEffect(() => {
    if (!cooling) return
    const timer = window.setInterval(() => setWait((s) => Math.max(0, s - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [cooling])

  const latest = useRef(session)
  useEffect(() => {
    latest.current = session
  }, [session])

  if (!session || !source) return null

  const count = state.aiInsights.length + state.aiSuggestions.length
  const added = (prompt: string) =>
    session.decisions.some((d) => d.prompt === prompt.trim() && session.selectedQuestionIds.includes(d.id))

  async function run() {
    if (!session || !source) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const requestId = `req_${crypto.randomUUID().slice(0, 8)}`
    const visible = session.points.filter((p) => p.status === 'confirmed')
    const labels = (negative: boolean) =>
      visible.filter((p) => (p.polarity === 'negative') === negative).slice(0, 30).map((p) => p.label.slice(0, 200))
    setBusy(true)
    const res = await requestAdditionalDetails(
      {
        requestId,
        revision: session.sourceRevision,
        text: source.raw,
        context: {
          confirmed: labels(false),
          excluded: labels(true),
          openQuestions: selectOpenDecisions(session).slice(0, 10).map((d) => d.prompt.slice(0, 400)),
        },
      },
      controller.signal,
    )
    if (controller.signal.aborted) return
    setBusy(false)
    void fetchCapabilities(controller.signal).then((cap) => setWait(cap.retryAfter ?? 0))
    if (!res.ok) {
      dispatch({ type: 'NOTIFY', message: res.error, tone: 'warning' })
      return
    }
    const now = latest.current
    if (now?.id !== session.id || now.sourceRevision !== session.sourceRevision || now.editRevision !== session.editRevision) {
      dispatch({ type: 'NOTIFY', message: 'The review changed while AI was working. Ask again to get current suggestions.', tone: 'warning' })
      return
    }
    const known = session.points.flatMap((p) => p.spans.map((s) => s.exact.toLowerCase()))
    const suggestions = res.candidates
      .filter((c) => !known.some((k) => c.exactQuote.toLowerCase().includes(k) || k.includes(c.exactQuote.toLowerCase())))
      .filter((c) => findSpanInRaw(source, c.exactQuote, c.contextBefore, c.contextAfter) !== null)
      .map((c, i) => ({ id: `ai_${requestId}_${i}`, ...c }))
    dispatch({
      type: 'SET_AI_SUGGESTIONS',
      sessionId: session.id,
      sourceRevision: session.sourceRevision,
      editRevision: session.editRevision,
      suggestions,
      insights: res.insights.map((insight, i) => ({ id: `ins_${requestId}_${i}`, ...insight })),
    })
    const total = suggestions.length + res.insights.length
    setOpen(total > 0)
    dispatch({
      type: 'NOTIFY',
      message: total ? `${total} AI suggestion(s) ready. Review before using.` : 'AI found nothing to add.',
      tone: 'neutral',
    })
  }

  return (
    <section aria-labelledby="ai-assist" className="rounded-2xl border-2 p-3 space-y-2" style={{ borderColor: 'var(--color-brand)', background: 'linear-gradient(120deg, var(--color-selected), #fff3ec)' }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 min-w-0 basis-[300px] grow-[999]">
          <h2 id="ai-assist" className="flex flex-wrap items-center gap-2 text-lg font-semibold">
            AI suggestions (optional)
          </h2>
          <p className="text-xs">Unverified ideas for questions, resolutions and proposal wording.</p>
          <p className="text-xs" style={muted}>Sends your text to Groq. Remove sensitive details.</p>
        </div>
        <button type="button" className="btn-primary text-sm shadow-lg grow" disabled={busy || !enabled || cooling} onClick={() => void run()}>
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {busy ? 'Thinking…' : cooling ? `Available in ${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}` : 'Get AI suggestions'}
        </button>
      </div>
      {enabled === false && (
        <p className="text-xs font-semibold" role="status">AI is not configured on this server. Set GROQ_API_KEY.</p>
      )}
      {count > 0 && (
        <button type="button" className="btn-secondary text-sm" onClick={() => setOpen(true)}>
          View {count} suggestion{count === 1 ? '' : 's'}
        </button>
      )}
      {open && count > 0 && (
        <Modal title="AI suggestions" onClose={() => setOpen(false)}>
          <div className="space-y-2">
            <p className="text-xs" style={muted}>Unverified. Read before sending anything to the client.</p>
      {state.aiInsights.length > 0 && (
        <ul className="space-y-2">
          {state.aiInsights.map((i) => (
            <li key={i.id} className="rounded-xl border bg-white p-3 space-y-1 text-sm" style={rule}>
              <p className="font-semibold">{i.question}</p>
              <p className="text-xs" style={muted}>{i.whyItMatters}</p>
              <p><span className="font-semibold">Suggested resolution:</span> {i.suggestedResolution}</p>
              <p><span className="font-semibold">Proposal wording:</span> {i.proposalWording}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  className="btn-secondary text-xs"
                  disabled={added(i.question)}
                  onClick={() => dispatch({ type: 'ADD_CUSTOM_QUESTION', prompt: i.question, reason: `AI suggestion. ${i.whyItMatters}` })}
                >
                  {added(i.question) ? 'Added to questions ✓' : 'Add to client questions'}
                </button>
                <CopyButton text={i.proposalWording} label="Copy proposal wording" />
                <button type="button" className="btn-ghost text-xs" onClick={() => dispatch({ type: 'DISMISS_AI_SUGGESTION', id: i.id })}>
                  Dismiss
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {state.aiSuggestions.map((s) => (
        <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white p-3 text-sm" style={rule}>
          <div className="min-w-0">
            <p className="font-medium">{s.label}</p>
            <p className="text-xs" style={muted}>Found in your text: “{s.exactQuote}”</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() => {
                dispatch({ type: 'ADD_MANUAL_POINT', label: s.label, kind: s.kind, owner: s.owner, reason: `Candidate quote: "${s.exactQuote}". Verify before confirming.` })
                dispatch({ type: 'DISMISS_AI_SUGGESTION', id: s.id })
              }}
            >
              Add as provisional
            </button>
            <button type="button" className="btn-ghost text-xs" onClick={() => dispatch({ type: 'DISMISS_AI_SUGGESTION', id: s.id })}>
              Dismiss
            </button>
          </div>
        </div>
      ))}
            <div className="flex justify-end gap-2 pt-2">
              {state.aiInsights.some((i) => added(i.question)) && (
                <Link to="/questions" className="btn-secondary" onClick={() => setOpen(false)}>
                  View client questions
                </Link>
              )}
              <button type="button" className="btn-primary" onClick={() => setOpen(false)}>Done</button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
