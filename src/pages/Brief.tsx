import { useMemo } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Download, Printer, Undo2 } from 'lucide-react'
import { exportPrivateReview } from '../io/portable.ts'
import { triggerPrint } from '../io/print.ts'
import { useSession } from '../state/commands.ts'
import { selectBrief, selectProjection } from '../state/selectors.ts'
import { BriefCompare } from '../ui/OutputEditor.tsx'
import { CopyButton } from '../ui/CopyButton.tsx'
import { OutputEditor } from '../ui/OutputEditor.tsx'
import { EmptyArt } from '../illustrations/EmptyArt.tsx'

export function Brief() {
  const { state, dispatch } = useSession()
  const session = state.session
  const projection = useMemo(() => selectProjection(session), [session])

  if (!session || !projection) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center surface-panel p-8">
        <EmptyArt kind="review" />
        <h1 className="page-title mb-3">No brief yet</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--color-secondary)' }}>
          Paste and review a client request to build your editable brief and checklist.
        </p>
        <Link to="/" className="btn-primary">Start a review</Link>
      </div>
    )
  }

  const brief = selectBrief(session)

  function backup() {
    if (!session) return
    const result = exportPrivateReview(session)
    if (!result.ok) dispatch({ type: 'NOTIFY', message: result.error, tone: 'warning' })
  }

  function setBrief(text: string, rebase = false) {
    if (rebase) dispatch({ type: 'RESET_BRIEF_DRAFT' })
    dispatch({ type: 'SET_BRIEF_DRAFT', text })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="page-title" tabIndex={-1}>Brief & checklist</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--color-secondary)' }}>
            Copy and print use exactly the brief shown below.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {state.undoStack.length > 0 && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'UNDO' })}
              className="btn-secondary"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              <span>Undo</span>
            </button>
          )}
          <button
            type="button"
            onClick={backup}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Save private review</span>
          </button>
          <button type="button" onClick={triggerPrint} disabled={brief.stale} className="btn-secondary">
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
          <Link to="/agreement" className="btn-primary">
            <span>Prepare agreement</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {projection.warnings.length > 0 && (
        <div
          role="alert"
          className="rounded-[18px] border p-4 space-y-1 text-sm no-print"
          style={{ backgroundColor: 'var(--color-unclear-bg)', borderColor: '#EED09B', color: 'var(--color-unclear-ink)' }}
        >
          <p className="font-semibold">Outstanding edit warnings</p>
          <ul className="list-disc pl-5 space-y-0.5">
            {projection.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 no-print">
        <section className="surface-panel p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>
              Builder task checklist
            </h2>
            <CopyButton text={projection.checklistText} label="Copy checklist" />
            <button
              type="button"
              className="btn-secondary"
              disabled={brief.stale}
              onClick={() => {
                const url = URL.createObjectURL(new Blob([brief?.text ?? ''], { type: 'text/markdown' }))
                const link = document.createElement('a')
                link.href = url
                link.download = 'brief.md'
                link.click()
                URL.revokeObjectURL(url)
              }}
            >
              Download .md
            </button>
            <Link to="/changes" className="btn-secondary">Check a change</Link>
          </div>
          <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
            Checkboxes track confirmed builder tasks only — never client inputs, exclusions, or ceilings.
          </p>
          <div className="space-y-2">
            {projection.builderTasks.map((task) => (
              <label
                key={task.id}
                className="flex items-start gap-3 rounded-xl border p-3 cursor-pointer hover:bg-[var(--color-selected)]/40"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(task.checked)}
                  onChange={() => dispatch({ type: 'TOGGLE_TASK', taskId: task.id })}
                  className="mt-1 h-4 w-4 accent-[var(--color-brand)]"
                />
                <span className={`text-sm ${task.checked ? 'line-through opacity-70' : ''}`}>
                  {task.text}
                </span>
              </label>
            ))}
            {projection.builderTasks.length === 0 && (
              <p className="text-sm" style={{ color: 'var(--color-secondary)' }}>
                No confirmed builder tasks yet.
              </p>
            )}
          </div>
        </section>

        <section className="surface-panel p-6 space-y-3">
          <label htmlFor="private-notes" className="block text-lg font-semibold">
            Private notes (excluded from copies and print)
          </label>
          <textarea
            id="private-notes"
            rows={5}
            value={session.privateNotes}
            onChange={(e) => dispatch({ type: 'SET_PRIVATE_NOTES', notes: e.target.value })}
            placeholder="Internal estimates, risks, or follow-up reminders..."
            className="field-textarea text-sm"
          />
          <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
            Private notes stay strictly out of Copy brief, Copy checklist, Client questions and Print / Save PDF.
          </p>
        </section>
      </div>

      <div className="no-print">
        <OutputEditor
          id="brief-output-editor"
          title="Editable brief"
          description={brief.isManual
            ? 'Contains your manual changes. Private notes are never added.'
            : 'Follows the reviewed scope. Type here to make manual changes.'}
          value={brief.text}
          onChange={setBrief}
          blocked={brief.stale ? 'Reviewed scope changed. Choose a version below before copying.' : undefined}
          copyLabel="Copy brief"
          onPrint={triggerPrint}
          rows={14}
        />
        {brief.isManual && (
          <BriefCompare
            draft={brief.text}
            generated={projection.briefText}
            baseText={session.drafts?.brief?.baseText ?? projection.briefText}
            stale={brief.stale}
            onChange={setBrief}
            onRestore={() => dispatch({ type: 'RESET_BRIEF_DRAFT' })}
          />
        )}
      </div>

      {brief.isManual ? (
        <article className="print-only space-y-4">
          {brief.stale
            ? <p>The reviewed scope changed after this draft. Choose a version on the Brief page before printing.</p>
            : <pre className="whitespace-pre-wrap font-sans">{brief.text}</pre>}
        </article>
      ) : (
      <article className="print-only space-y-4">
        <h1>{projection.title}</h1>
        <p>{projection.overview}</p>
        {projection.builderTasks.length > 0 && (
          <section>
            <h2>Confirmed scope</h2>
            <ul>
              {projection.builderTasks.map((l) => (
                <li key={l.id}>{l.checked ? '[x]' : '[ ]'} {l.text}</li>
              ))}
            </ul>
          </section>
        )}
        {projection.calculations.length > 0 && (
          <section>
            <h2>Derived quantities</h2>
            <ul>
              {projection.calculations.map((l) => <li key={l.id}>{l.text}</li>)}
            </ul>
          </section>
        )}
        {projection.clientInputs.length > 0 && (
          <section>
            <h2>Client inputs</h2>
            <ul>
              {projection.clientInputs.map((l) => <li key={l.id}>{l.text}</li>)}
            </ul>
          </section>
        )}
        {projection.constraints.length > 0 && (
          <section>
            <h2>Constraints and dates</h2>
            <ul>
              {projection.constraints.map((l) => <li key={l.id}>{l.text}</li>)}
            </ul>
          </section>
        )}
        {projection.exclusions.length > 0 && (
          <section>
            <h2>Excluded at launch</h2>
            <ul>
              {projection.exclusions.map((l) => <li key={l.id}>{l.text}</li>)}
            </ul>
          </section>
        )}
        {projection.laterWork.length > 0 && (
          <section>
            <h2>Later work</h2>
            <ul>
              {projection.laterWork.map((l) => <li key={l.id}>{l.text}</li>)}
            </ul>
          </section>
        )}
        {projection.openItems.length > 0 && (
          <section>
            <h2>To be confirmed</h2>
            <ul>
              {projection.openItems.map((l) => <li key={l.id}>{l.text}</li>)}
            </ul>
          </section>
        )}
        {projection.proposals.length > 0 && (
          <section>
            <h2>Reviewer proposals (unverified)</h2>
            <ul>
              {projection.proposals.map((l) => <li key={l.id}>{l.text}</li>)}
            </ul>
          </section>
        )}
      </article>
      )}
    </div>
  )
}
