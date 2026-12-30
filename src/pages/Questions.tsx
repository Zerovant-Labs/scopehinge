import { AiAssist } from '../ui/AiAssist.tsx'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useSession } from '../state/commands.ts'
import { selectProjection } from '../state/selectors.ts'
import { AnswerReview } from '../ui/AnswerReview.tsx'
import { ClientLink } from '../ui/ClientLink.tsx'
import { CopyButton } from '../ui/CopyButton.tsx'
import { EmptyArt } from '../illustrations/EmptyArt.tsx'

export function Questions() {
  const { state, dispatch } = useSession()
  const [customPrompt, setCustomPrompt] = useState('')
  const session = state.session
  const projection = useMemo(() => selectProjection(session), [session])

  if (!session || !projection) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center surface-panel p-8">
        <EmptyArt kind="review" />
        <h1 className="page-title mb-3">No questions yet</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--color-secondary)' }}>
          Review a client request to generate prioritised questions you can edit and copy.
        </p>
        <Link to="/" className="btn-primary">Start a review</Link>
      </div>
    )
  }

  const unselected = session.decisions.filter((d) => d.applicable && !session.selectedQuestionIds.includes(d.id))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title" tabIndex={-1}>Client questions</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--color-secondary)' }}>
            Edit, reorder or trim before sending. Internal reasoning is never copied.
          </p>
        </div>
        <CopyButton text={projection.selectedMessage} label="Copy message" variant="primary" />
      </div>

      <div className="review-grid">
        <section className="surface-panel p-5 space-y-3">
          <AiAssist />
          <div>
            <label htmlFor="question-greeting" className="block text-sm font-semibold mb-1">
              Greeting line
            </label>
            <input
              id="question-greeting"
              type="text"
              value={session.questionGreeting}
              onChange={(e) => dispatch({ type: 'SET_QUESTION_GREETING', greeting: e.target.value })}
              className="field-input text-sm"
            />
          </div>

          <div className="space-y-3">
            {projection.selectedQuestions.map((q, index) => (
              <div key={q.id} className="rounded-xl border p-4 space-y-2" style={{ borderColor: 'var(--color-border)' }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-technical text-xs font-semibold" style={{ color: 'var(--color-brand)' }}>
                    Q{index + 1}
                    {q.privateReason.startsWith('AI suggestion.') && (
                      <span className="ml-2 rounded-full bg-[var(--color-ink)] px-2 py-0.5 text-[11px] text-white">AI</span>
                    )}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => dispatch({ type: 'REORDER_QUESTION', decisionId: q.id, direction: 'up' })}
                      aria-label={`Move question ${index + 1} up`}
                      className="btn-ghost min-h-[34px] px-2 disabled:opacity-35"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={index === projection.selectedQuestions.length - 1}
                      onClick={() => dispatch({ type: 'REORDER_QUESTION', decisionId: q.id, direction: 'down' })}
                      aria-label={`Move question ${index + 1} down`}
                      className="btn-ghost min-h-[34px] px-2 disabled:opacity-35"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'REMOVE_QUESTION', decisionId: q.id })}
                      aria-label={`Remove question ${index + 1}`}
                      className="btn-ghost min-h-[34px] px-2"
                      style={{ color: 'var(--color-danger)' }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <textarea
                  aria-label={`Question ${index + 1} text`}
                  rows={2}
                  value={q.text}
                  onChange={(e) => dispatch({ type: 'EDIT_QUESTION', decisionId: q.id, text: e.target.value })}
                  className="field-textarea text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <details className="text-xs" style={{ color: 'var(--color-secondary)' }}>
                    <summary className="cursor-pointer font-medium">Why this priority (private)</summary>
                    <p className="mt-1">{q.privateReason}</p>
                  </details>
                  {q.exampleKind && (
                    <Link
                      to={`/clarify?decision=${encodeURIComponent(q.id)}`}
                      className="text-xs font-semibold hover:underline"
                      style={{ color: 'var(--color-brand)' }}
                    >
                      Try scenario
                    </Link>
                  )}
                </div>
              </div>
            ))}

            {projection.selectedQuestions.length === 0 && (
              <p className="text-sm py-4" style={{ color: 'var(--color-secondary)' }}>
                No open questions found. Review the source before sending.
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!customPrompt.trim()) return
              dispatch({ type: 'ADD_CUSTOM_QUESTION', prompt: customPrompt })
              setCustomPrompt('')
            }}
            className="flex flex-wrap gap-2 pt-3 border-t"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <input
              type="text"
              aria-label="Add a custom question"
              placeholder="Add a custom question..."
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              className="field-input flex-1 min-w-[200px] text-sm"
            />
            <button type="submit" className="btn-secondary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add</span>
            </button>
          </form>

          {unselected.length > 0 && (
            <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--color-border)' }}>
              <p className="text-xs font-semibold" style={{ color: 'var(--color-secondary)' }}>
                More questions (not yet selected)
              </p>
              {unselected.map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-2 text-sm">
                  <span style={{ color: 'var(--color-secondary)' }}>{d.prompt}</span>
                  <button
                    type="button"
                    className="btn-ghost min-h-[34px] text-xs shrink-0"
                    onClick={() => dispatch({ type: 'ADD_QUESTION', decisionId: d.id })}
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-4">
        {session.manualReplies.length > 0 && (
          <section className="surface-panel p-5 space-y-3" aria-labelledby="reply-inbox-title">
            <h2 id="reply-inbox-title" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>
              Replies ({session.manualReplies.length})
            </h2>
            <div className="grid gap-3 2xl:grid-cols-2 items-start">
              {session.manualReplies.map((r) => (
                <AnswerReview key={r.id} session={session} reply={r} />
              ))}
            </div>
          </section>
        )}

        <div className="grid gap-4 xl:grid-cols-2 items-start">
        <section className="surface-panel-active p-5 space-y-3">
          <h2 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>
            Client-ready message preview
          </h2>
          <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
            Exact text copied by Copy message.
          </p>
          <pre
            className="whitespace-pre-wrap rounded-xl border p-4 text-[15px] leading-relaxed font-sans"
            style={{ backgroundColor: '#FAF9FE', borderColor: 'var(--color-border)', color: 'var(--color-ink)' }}
          >
            {projection.selectedMessage}
          </pre>
        </section>
        <ClientLink key={session.id} session={session} questions={projection.selectedQuestions} />
        </div>
        </div>
      </div>
    </div>
  )
}
