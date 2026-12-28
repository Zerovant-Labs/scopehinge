import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import type { ManualReply } from '../core/types.ts'
import { BookingScene } from '../illustrations/BookingScene.tsx'
import { ClipMatrix } from '../illustrations/ClipMatrix.tsx'
import { useSession } from '../state/commands.ts'
import { selectCurrentSource } from '../state/selectors.ts'
import { CopyButton } from '../ui/CopyButton.tsx'

export function Clarify() {
  const { state, dispatch } = useSession()
  const [params] = useSearchParams()
  const session = state.session
  const source = selectCurrentSource(session)

  const [bookingChoice, setBookingChoice] = useState<'unknown' | 'unavailable' | 'allow_another'>('unknown')
  const [showExamples, setShowExamples] = useState(true)
  const [replyText, setReplyText] = useState('')
  const [prediction, setPrediction] = useState('')
  const [comparison, setComparison] = useState<ManualReply['comparison']>('still_open')

  if (!session || !source) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center surface-panel p-8">
        <h1 className="page-title mb-3">Nothing to clarify yet</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--color-secondary)' }}>
          Start a review first to preview clarification scenarios and compare manual client replies.
        </p>
        <Link to="/" className="btn-primary">Start a review</Link>
      </div>
    )
  }

  const requestedId = params.get('decision')
  const decision =
    session.decisions.find((d) => d.id === requestedId) ??
    session.decisions.find((d) => d.exampleKind !== null) ??
    session.decisions[0] ??
    null

  if (!decision) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center surface-panel p-8">
        <h1 className="page-title mb-3">No open decisions</h1>
        <Link to="/review" className="btn-primary">Back to review</Link>
      </div>
    )
  }

  const questionText = session.questionOverrides[decision.id] ?? decision.prompt
  const repliesForDecision = session.manualReplies.filter((r) => r.decisionId === decision.id)

  function recordReply() {
    if (!replyText.trim() || !decision) return
    dispatch({
      type: 'REVIEW_REPLY',
      decisionId: decision.id,
      replyText: replyText.trim(),
      prediction: prediction.trim(),
      comparison,
    })
    setReplyText('')
    dispatch({
      type: 'NOTIFY',
      message: 'Manual reply saved (entered by reviewer). Confirmed scope is unchanged unless you update it.',
      tone: 'neutral',
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/review" className="inline-flex items-center gap-1.5 text-sm font-medium mb-2 hover:underline" style={{ color: 'var(--color-secondary)' }}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to review</span>
          </Link>
          <h1 className="page-title" tabIndex={-1}>
            Clarify decision
          </h1>
        </div>
        <CopyButton text={questionText} label="Copy question" variant="primary" />
      </div>

      <div className="review-grid">
        <section className="surface-panel p-6 space-y-4">
          <h2 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>
            Original request
          </h2>
          <p className="source-text text-[16px] leading-7">{source.raw}</p>
          <div className="border-t pt-4" style={{ borderColor: 'var(--color-border)' }}>
            <p className="text-xs font-semibold mb-1" style={{ color: 'var(--color-secondary)' }}>
              Selected decision
            </p>
            <p className="text-sm font-semibold">{questionText}</p>
          </div>

          <div className="border-t pt-4" style={{ borderColor: 'var(--color-border)' }}>
            <label htmlFor="private-prediction" className="block text-xs font-semibold mb-1" style={{ color: 'var(--color-secondary)' }}>
              Private developer prediction (never sent or copied)
            </label>
            <textarea
              id="private-prediction"
              rows={2}
              value={prediction}
              onChange={(e) => setPrediction(e.target.value)}
              placeholder="Write what you expect the client means before checking..."
              className="field-textarea text-sm"
            />
          </div>
        </section>

        <section className="surface-panel-active p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="status-pill status-missing">Preview for client</span>
            <button
              type="button"
              onClick={() => setShowExamples((v) => !v)}
              className="btn-ghost min-h-[36px] text-xs"
            >
              {showExamples ? 'Hide examples' : 'Show examples'}
            </button>
          </div>

          <h2 className="text-2xl font-semibold leading-snug" style={{ fontFamily: 'var(--font-sans)' }}>
            {questionText}
          </h2>

          {showExamples && decision.exampleKind === 'booking' && (
            <div className="space-y-3 rounded-2xl p-4" style={{ backgroundColor: '#F6F4FD' }}>
              <BookingScene mode="clarify" previewState={bookingChoice} />
              <div className="flex flex-wrap gap-2" role="group" aria-label="Booking hypothetical choices">
                {[
                  { id: 'unavailable', label: 'Slot unavailable' },
                  { id: 'allow_another', label: 'Allow another request' },
                  { id: 'unknown', label: 'Other / unsure (reset)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBookingChoice(opt.id as typeof bookingChoice)}
                    aria-pressed={bookingChoice === opt.id}
                    className="btn-secondary min-h-[38px] text-xs"
                    style={{
                      backgroundColor: bookingChoice === opt.id ? 'var(--color-selected)' : '#FFFFFF',
                      borderColor: bookingChoice === opt.id ? 'var(--color-brand)' : 'var(--color-outline)',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
                Example only. Selecting a scenario never alters your confirmed scope automatically.
              </p>
            </div>
          )}

          {showExamples && decision.exampleKind === 'clip' && <ClipMatrix />}

          <div className="border-t pt-5 space-y-3" style={{ borderColor: 'var(--color-border)' }}>
            <h3 className="text-base font-semibold">Record a manual client reply</h3>
            <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
              No live collaboration is claimed in Round 2. Paste the reply you received outside ScopeHinge to compare it side by side with your prediction.
            </p>
            <textarea
              aria-label="Manual client reply"
              rows={3}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Paste the client's reply verbatim..."
              className="field-textarea text-sm"
            />
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="reply-comparison" className="text-xs font-semibold">Comparison choice:</label>
              <select
                id="reply-comparison"
                value={comparison}
                onChange={(e) => setComparison(e.target.value as ManualReply['comparison'])}
                className="field-input max-w-[200px] min-h-[38px] text-sm"
              >
                <option value="still_open">Still open</option>
                <option value="same">Same as expected</option>
                <option value="different">Different from expected</option>
              </select>
              <button
                type="button"
                disabled={!replyText.trim()}
                onClick={recordReply}
                className="btn-primary min-h-[40px]"
              >
                Save manual reply
              </button>
            </div>
          </div>

          {repliesForDecision.length > 0 && (
            <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--color-border)' }}>
              <h3 className="text-sm font-semibold">Saved manual replies</h3>
              {repliesForDecision.map((r) => (
                <div key={r.id} className="rounded-xl border p-3 text-sm space-y-1" style={{ borderColor: 'var(--color-border)' }}>
                  <div className="flex flex-wrap justify-between gap-2 text-xs" style={{ color: 'var(--color-secondary)' }}>
                    <span>{r.origin}</span>
                    <span className="capitalize font-semibold">{r.comparison.replace('_', ' ')}</span>
                  </div>
                  <p>{r.text}</p>
                  {r.prediction && (
                    <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
                      Private prediction: {r.prediction}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
