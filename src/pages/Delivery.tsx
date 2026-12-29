import { useState } from 'react'
import { Link } from 'react-router'
import { ExternalLink } from 'lucide-react'
import type { DeliveryAttempt } from '../core/types.ts'
import { validateSafeExternalUrl } from '../io/portable.ts'
import { useSession } from '../state/commands.ts'
import { selectVersionChecks } from '../state/selectors.ts'
import { EmptyArt } from '../illustrations/EmptyArt.tsx'

const EMPTY = { previewUrl: '', reviewSteps: '', notes: '' }

const OUTCOMES: Record<DeliveryAttempt['outcome'], string> = {
  submitted: 'Submitted for review',
  passed_reported: 'Reported pass',
  correction_requested: 'Correction requested',
  extra_proposed: 'Proposed extra (out of scope)',
}

export function Delivery() {
  const { state } = useSession()
  return <DeliveryScreen key={state.session?.id} />
}

function DeliveryScreen() {
  const { state, dispatch } = useSession()
  const session = state.session

  const [selectedVersionId, setSelectedVersionId] = useState('')
  const [outcome, setOutcome] = useState<DeliveryAttempt['outcome']>('submitted')
  const [externalPaymentNote, setExternalPaymentNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!session || session.agreementVersions.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center surface-panel p-8 space-y-4">
        <h1 className="page-title">Delivery log</h1>
        <p className="text-sm" style={{ color: 'var(--color-secondary)' }}>
          Create an agreement snapshot first so each delivery attempt references fixed agreed terms.
        </p>
        <Link to="/agreement" className="btn-primary">Go to agreement</Link>
      </div>
    )
  }

  const fallbackVersion = session.agreementVersions[session.agreementVersions.length - 1]
  if (!fallbackVersion) return null
  const activeVersionId =
    selectedVersionId && session.agreementVersions.some((v) => v.id === selectedVersionId)
      ? selectedVersionId
      : fallbackVersion.id

  const activeVersion = session.agreementVersions.find((v) => v.id === activeVersionId) ?? fallbackVersion
  const attempts = session.deliveryAttempts.filter((a) => a.agreementVersionId === activeVersionId)

  const checks = selectVersionChecks(activeVersion)
  const draft = session.drafts?.delivery?.[activeVersionId] ?? { ...EMPTY, checkIds: checks.map((c) => c.id) }

  function update(patch: Partial<typeof draft>) {
    dispatch({ type: 'SET_DELIVERY_DRAFT', versionId: activeVersionId, draft: { ...draft, ...patch } })
  }

  function handleAddAttempt(e: React.FormEvent) {
    e.preventDefault()
    const check = validateSafeExternalUrl(draft.previewUrl)
    if (!check.ok) return setError(check.error)
    const previewUrl = check.url || null
    const reviewSteps = draft.reviewSteps.trim()
    const notes = draft.notes.trim()
    if (!previewUrl && reviewSteps.length < 10) {
      return setError('Add an HTTPS preview URL or at least 10 characters of inspection steps.')
    }
    if ((outcome === 'correction_requested' || outcome === 'extra_proposed') && !notes) {
      return setError('Describe the correction or extra in the note.')
    }
    const last = attempts[attempts.length - 1]
    if (last && last.previewUrl === previewUrl && last.reviewSteps === reviewSteps && last.notes === notes && last.outcome === outcome) {
      return setError(`Same as attempt #${last.attemptNumber}. Nothing was logged.`)
    }
    setError(null)
    dispatch({
      type: 'ADD_DELIVERY_ATTEMPT',
      attempt: {
        agreementVersionId: activeVersionId,
        checkIds: draft.checkIds,
        previewUrl,
        reviewSteps,
        notes,
        outcome,
        externalPaymentNote: externalPaymentNote.trim() || null,
      },
    })
    update({ ...EMPTY, checkIds: checks.map((c) => c.id) })
    setExternalPaymentNote('')
    dispatch({ type: 'NOTIFY', message: 'Delivery attempt logged locally (manual record).', tone: 'success' })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title" tabIndex={-1}>Delivery & review log</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--color-secondary)' }}>
            Wallet-free delivery tracking. Every attempt creates a new local record linked to the selected agreement version.
          </p>
        </div>
        <select
          aria-label="Select agreement version"
          value={activeVersionId}
          onChange={(e) => setSelectedVersionId(e.target.value)}
          className="field-input max-w-[260px] text-sm"
        >
          {session.agreementVersions.map((v) => (
            <option key={v.id} value={v.id}>
              v{v.versionNumber} — {v.terms.title}
            </option>
          ))}
        </select>
      </div>

      <div className="review-grid">
        <form onSubmit={handleAddAttempt} className="surface-panel p-6 space-y-4">
          <h2 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>Record delivery attempt</h2>
          {checks.length > 0 && (
            <fieldset>
              <legend className="text-xs font-semibold mb-1">Items covered by this attempt</legend>
              {checks.map((c) => (
                <label key={c.id} className="flex min-h-[44px] items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.checkIds.includes(c.id)}
                    onChange={(e) => update({ checkIds: e.target.checked ? [...draft.checkIds, c.id] : draft.checkIds.filter((id) => id !== c.id) })}
                  />
                  {c.text}
                </label>
              ))}
            </fieldset>
          )}
          <div>
            <label htmlFor="del-url" className="block text-xs font-semibold mb-1">HTTPS preview URL</label>
            <input id="del-url" className="field-input text-sm" value={draft.previewUrl} onChange={(e) => update({ previewUrl: e.target.value })} placeholder="https://example.com/preview" />
          </div>
          <div>
            <label htmlFor="del-steps" className="block text-xs font-semibold mb-1">How to inspect / reproduce</label>
            <textarea id="del-steps" rows={3} className="field-textarea text-sm" value={draft.reviewSteps} onChange={(e) => update({ reviewSteps: e.target.value })} />
          </div>
          <div>
            <label htmlFor="del-notes" className="block text-xs font-semibold mb-1">Correction note or summary</label>
            <textarea id="del-notes" rows={2} className="field-textarea text-sm" value={draft.notes} onChange={(e) => update({ notes: e.target.value })} />
          </div>
          <div>
            <label htmlFor="del-outcome" className="block text-xs font-semibold mb-1">Review status (manual)</label>
            <select id="del-outcome" className="field-input text-sm" value={outcome} onChange={(e) => setOutcome(e.target.value as DeliveryAttempt['outcome'])}>
              <option value="submitted">Submitted for review</option>
              <option value="passed_reported">Reported pass</option>
              <option value="correction_requested">Correction requested</option>
              <option value="extra_proposed">Proposed extra (out of scope)</option>
            </select>
          </div>
          <div>
            <label htmlFor="del-pay" className="block text-xs font-semibold mb-1">External payment note (optional)</label>
            <input id="del-pay" className="field-input text-sm" value={externalPaymentNote} onChange={(e) => setExternalPaymentNote(e.target.value)} placeholder="e.g. Reported externally via bank transfer" />
          </div>
          {error && <p role="alert" className="text-xs font-medium" style={{ color: 'var(--color-danger)' }}>{error}</p>}
          <button type="submit" className="btn-primary">Log attempt #{attempts.length + 1}</button>
        </form>

        <section className="surface-panel-active p-6 space-y-4">
          <h2 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>
            Attempts for v{activeVersion.versionNumber}
          </h2>
          {checks.length > 0 && (
            <ul className="list-disc pl-5 text-sm">
              {checks.map((c) => <li key={c.id}>{c.text}</li>)}
            </ul>
          )}
          {activeVersion.terms.deliveryCriteria && <p className="text-sm">{activeVersion.terms.deliveryCriteria}</p>}
          {attempts.length === 0 ? (
            <div className="space-y-2 text-center">
              <EmptyArt kind="delivery" />
              <p className="text-sm" style={{ color: 'var(--color-secondary)' }}>
                No delivery attempts logged yet for this snapshot.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {attempts.map((a) => (
                <article key={a.id} className="rounded-xl border p-4 space-y-1.5 text-sm" style={{ borderColor: 'var(--color-border)' }}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-semibold">Attempt #{a.attemptNumber}</span>
                    <span className="status-pill status-missing">{OUTCOMES[a.outcome]}</span>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
                    Version {activeVersion.versionNumber} · {new Date(a.createdAt).toLocaleString()} · outcome recorded by you
                  </p>
                  {a.checkIds.length > 0 && (
                    <p className="text-xs">
                      Covers: {checks.filter((c) => a.checkIds.includes(c.id)).map((c) => c.text).join('; ')}
                    </p>
                  )}
                  {a.previewUrl && (
                    <a
                      href={a.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                      style={{ color: 'var(--color-brand)' }}
                    >
                      <span>{a.previewUrl}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {a.reviewSteps && <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>{a.reviewSteps}</p>}
                  {a.notes && <p>{a.notes}</p>}
                  {a.externalPaymentNote && (
                    <p className="text-xs font-medium" style={{ color: 'var(--color-confirmed-ink)' }}>
                      Reported externally: {a.externalPaymentNote}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
