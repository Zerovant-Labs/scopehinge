import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, CheckCircle2, Download, ShieldAlert } from 'lucide-react'
import { agreementTermsSchema } from '../../shared/schemas.ts'
import type { AgreementTerms } from '../core/types.ts'
import { canonicalizeAgreementTerms, sha256Hex } from '../features/settlement/canonical.ts'
import {
  buildSharedAgreementPayload,
  exportPrivateReview,
  exportSharedAgreement,
} from '../io/portable.ts'
import { ImportButton } from '../ui/ImportButton.tsx'
import { useSession } from '../state/commands.ts'
import { selectProjection, selectReadiness } from '../state/selectors.ts'

export function Agreement() {
  const { state } = useSession()
  return <AgreementScreen key={state.session?.id} />
}

function AgreementScreen() {
  const { state, dispatch } = useSession()
  const session = state.session
  const projection = useMemo(() => selectProjection(session), [session])
  const readiness = useMemo(() => selectReadiness(session), [session])
  const [previewExportJson, setPreviewExportJson] = useState<string | null>(null)

  const [deliveryCriteria, setDeliveryCriteria] = useState('')
  const [revisionAllowance, setRevisionAllowance] = useState('2 revision rounds')
  const [priceAmount, setPriceAmount] = useState('')
  const [priceCurrency, setPriceCurrency] = useState('USD')
  const [reviewPeriod, setReviewPeriod] = useState('48 hours')
  const [proposedDeadline, setProposedDeadline] = useState('')
  const [timezone, setTimezone] = useState('UTC')
  const [cancellationTerms, setCancellationTerms] = useState('')
  const [reviewer, setReviewer] = useState('')
  const [disputeTerms, setDisputeTerms] = useState('')
  const [paymentMode, setPaymentMode] = useState<'external' | 'testnet_usdc'>('external')

  if (!session || !projection) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center surface-panel p-8 space-y-4">
        <h1 className="page-title">Prepare agreement</h1>
        <p className="text-sm" style={{ color: 'var(--color-secondary)' }}>
          Start a review first or import a saved ScopeHinge file to inspect agreement readiness.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-primary">Start a review</Link>
          <ImportButton label="Import file" />
        </div>
      </div>
    )
  }

  const currentTerms: AgreementTerms = {
    title: session.title,
    scope: projection.builderTasks.map((t) => t.text),
    exclusions: projection.exclusions.map((e) => e.text),
    dependencies: projection.clientInputs.map((i) => ({
      id: i.id,
      label: i.text,
      owner: 'client',
      status: 'pending',
    })),
    deliveryCriteria,
    revisionAllowance,
    priceAmount,
    priceCurrency,
    reviewPeriod,
    proposedDeadline,
    timezone,
    cancellationTerms,
    reviewer,
    disputeTerms,
    paymentMode,
  }

  async function createSnapshot() {
    if (!session) return
    if (!agreementTermsSchema.safeParse(currentTerms).success) {
      dispatch({ type: 'NOTIFY', message: 'Shorten the agreement terms or scope so the snapshot can be exported.', tone: 'warning' })
      return
    }
    const canonical = canonicalizeAgreementTerms(currentTerms)
    const digest = await sha256Hex(canonical)
    dispatch({ type: 'SNAPSHOT', sessionId: session.id, terms: currentTerms, digest })
    dispatch({
      type: 'NOTIFY',
      message: `Immutable agreement snapshot v${session.agreementVersions.length + 1} created.`,
      tone: 'success',
    })
  }

  const latestVersion = session.agreementVersions[session.agreementVersions.length - 1]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title" tabIndex={-1}>Agreement & readiness</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--color-secondary)' }}>
            Track open decisions by name, freeze versioned snapshots and share clean allowlisted exports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => exportPrivateReview(session)}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Save private review</span>
          </button>
          <ImportButton label="Import JSON" />
          <Link to="/delivery" className="btn-primary">
            <span>Delivery log</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Ready to quote', ok: readiness.readyToQuote, blockers: readiness.blockersQuote },
          { label: 'Ready to start', ok: readiness.readyToStart, blockers: readiness.blockersStart },
          { label: 'Ready to fund (testnet)', ok: readiness.readyToFund, blockers: readiness.blockersFund },
        ].map((gate) => (
          <section key={gate.label} className="surface-panel p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>{gate.label}</h2>
              {gate.ok ? (
                <span className="status-pill status-confirmed"><CheckCircle2 className="h-3.5 w-3.5" /> Ready</span>
              ) : (
                <span className="status-pill status-unclear"><ShieldAlert className="h-3.5 w-3.5" /> Open</span>
              )}
            </div>
            {gate.blockers.length > 0 ? (
              <ul className="list-disc pl-4 text-xs space-y-1" style={{ color: 'var(--color-secondary)' }}>
                {gate.blockers.slice(0, 4).map((b, i) => <li key={i}>{b}</li>)}
              </ul>
            ) : (
              <p className="text-xs" style={{ color: 'var(--color-confirmed-ink)' }}>
                No listed blockers remain for this step.
              </p>
            )}
          </section>
        ))}
      </div>

      <div className="review-grid">
        <section className="surface-panel p-6 space-y-4">
          <h2 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>Fixed agreement terms</h2>
          <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
            Project features (such as “No online payments”) stay separate from freelancer compensation below.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="agr-price" className="block text-xs font-semibold mb-1">Fee / amount (optional)</label>
              <input id="agr-price" className="field-input text-sm" value={priceAmount} onChange={(e) => setPriceAmount(e.target.value)} placeholder="e.g. 600" />
            </div>
            <div>
              <label htmlFor="agr-currency" className="block text-xs font-semibold mb-1">Currency</label>
              <input id="agr-currency" className="field-input text-sm" value={priceCurrency} onChange={(e) => setPriceCurrency(e.target.value)} />
            </div>
            <div>
              <label htmlFor="agr-deadline" className="block text-xs font-semibold mb-1">Proposed deadline</label>
              <input id="agr-deadline" className="field-input text-sm" value={proposedDeadline} onChange={(e) => setProposedDeadline(e.target.value)} placeholder="e.g. 2026-05-12" />
            </div>
            <div>
              <label htmlFor="agr-tz" className="block text-xs font-semibold mb-1">Timezone</label>
              <input id="agr-tz" className="field-input text-sm" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
            </div>
            <div>
              <label htmlFor="agr-revisions" className="block text-xs font-semibold mb-1">Revision allowance</label>
              <input id="agr-revisions" className="field-input text-sm" value={revisionAllowance} onChange={(e) => setRevisionAllowance(e.target.value)} />
            </div>
            <div>
              <label htmlFor="agr-review" className="block text-xs font-semibold mb-1">Review period</label>
              <input id="agr-review" className="field-input text-sm" value={reviewPeriod} onChange={(e) => setReviewPeriod(e.target.value)} />
            </div>
          </div>

          <div>
            <label htmlFor="agr-criteria" className="block text-xs font-semibold mb-1">Observable delivery criteria</label>
            <textarea id="agr-criteria" rows={2} className="field-textarea text-sm" value={deliveryCriteria} onChange={(e) => setDeliveryCriteria(e.target.value)} placeholder="How both sides verify the deliverable matches the agreed scope..." />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="agr-reviewer" className="block text-xs font-semibold mb-1">Named reviewer / resolver</label>
              <input id="agr-reviewer" className="field-input text-sm" value={reviewer} onChange={(e) => setReviewer(e.target.value)} placeholder="Optional dispute reviewer" />
            </div>
            <div>
              <label htmlFor="agr-mode" className="block text-xs font-semibold mb-1">Payment track</label>
              <select id="agr-mode" className="field-input text-sm" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as 'external' | 'testnet_usdc')}>
                <option value="external">External / unpaid (manual record)</option>
                <option value="testnet_usdc">Stellar Testnet USDC (opt-in)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="agr-cancel" className="block text-xs font-semibold mb-1">Cancellation terms</label>
              <input id="agr-cancel" className="field-input text-sm" value={cancellationTerms} onChange={(e) => setCancellationTerms(e.target.value)} />
            </div>
            <div>
              <label htmlFor="agr-dispute" className="block text-xs font-semibold mb-1">Dispute terms</label>
              <input id="agr-dispute" className="field-input text-sm" value={disputeTerms} onChange={(e) => setDisputeTerms(e.target.value)} />
            </div>
          </div>

          <button type="button" className="btn-primary" onClick={() => void createSnapshot()}>
            Create immutable snapshot
          </button>
        </section>

        <section className="surface-panel-active p-6 space-y-4">
          <h2 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>Agreement snapshots</h2>
          {session.agreementVersions.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--color-secondary)' }}>
              No snapshots yet. Fill in terms on the left and create version 1.
            </p>
          ) : (
            <div className="space-y-3">
              {session.agreementVersions.map((v) => (
                <article key={v.id} className="rounded-xl border p-4 space-y-2" style={{ borderColor: 'var(--color-border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-sm">Version {v.versionNumber} · {v.terms.title}</span>
                    <span className="status-pill status-missing capitalize">{v.status.replace('_', ' ')}</span>
                  </div>
                  {v.digest && (
                    <p className="font-technical text-[11px] break-all" style={{ color: 'var(--color-secondary)' }}>
                      SHA-256: {v.digest}
                    </p>
                  )}
                  <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
                    {v.terms.scope.length} scope item(s) · {v.terms.exclusions.length} exclusion(s) · Mode: {v.terms.paymentMode === 'external' ? 'External / manual' : 'Stellar Testnet USDC'}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {v.status !== 'acknowledged_manual' && (
                      <button
                        type="button"
                        className="btn-secondary min-h-[36px] text-xs"
                        onClick={() => dispatch({ type: 'ACKNOWLEDGE_SNAPSHOT', versionId: v.id })}
                      >
                        Mark acknowledged manually
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-secondary min-h-[36px] text-xs"
                      onClick={() => {
                        setPreviewExportJson(JSON.stringify(buildSharedAgreementPayload(session, v), null, 2))
                      }}
                    >
                      Preview share JSON
                    </button>
                    <button
                      type="button"
                      className="btn-secondary min-h-[36px] text-xs"
                      onClick={() => exportSharedAgreement(session, v)}
                    >
                      Share agreement
                    </button>
                    {v.terms.paymentMode === 'testnet_usdc' && (
                      <Link to="/escrow" className="btn-ghost min-h-[36px] text-xs" style={{ color: 'var(--color-brand)' }}>
                        Open testnet escrow
                      </Link>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          {previewExportJson && latestVersion && (
            <div className="border-t pt-4 space-y-2" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold">Allowlisted share preview (excludes private notes & raw session)</p>
                <button type="button" className="text-xs underline cursor-pointer" onClick={() => setPreviewExportJson(null)}>Close</button>
              </div>
              <pre className="max-h-60 overflow-auto rounded-xl border p-3 font-technical text-[11px]" style={{ borderColor: 'var(--color-border)', backgroundColor: '#FAF9FE' }}>
                {previewExportJson}
              </pre>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
