import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, CheckCircle2, Download, ShieldAlert } from 'lucide-react'
import { agreementTermsSchema } from '../../shared/schemas.ts'
import type { AgreementTerms, DependencyItem } from '../core/types.ts'
import { canonicalizeAgreementTerms, sha256Hex } from '../features/settlement/canonical.ts'
import {
  buildSharedAgreementPayload,
  exportPrivateReview,
  exportSharedAgreement,
} from '../io/portable.ts'
import { ImportButton } from '../ui/ImportButton.tsx'
import { ProposalLink } from '../ui/ProposalLink.tsx'
import { useSession } from '../state/commands.ts'
import { briefNeedsReconcile, draftTerms } from '../core/snapshot.ts'
import { COMMERCIAL_TERMS, selectProjection, selectReadiness, shareBlockers } from '../state/selectors.ts'

const TEXT_FIELDS = [
  ['priceAmount', 'agr-price', 'Fee / amount (optional)'],
  ['priceCurrency', 'agr-currency', 'Currency'],
  ['proposedDeadline', 'agr-deadline', 'Proposed deadline'],
  ['timezone', 'agr-tz', 'Timezone'],
  ['revisionAllowance', 'agr-revisions', 'Revision allowance'],
  ['reviewPeriod', 'agr-review', 'Review period'],
  ['cancellationTerms', 'agr-cancel', 'Cancellation terms'],
] as const

function unresolvedFields(terms: AgreementTerms): string[] {
  return [
    ...COMMERCIAL_TERMS.filter(([key]) => !terms[key].trim()).map(([, label]) => `${label}: To be confirmed`),
    ...terms.dependencies.filter((d) => d.status === 'pending').map((d) => `Waiting on: ${d.label}`),
  ]
}

function changes(before: AgreementTerms, after: AgreementTerms): string[] {
  const detail = (t: AgreementTerms) =>
    (t.items ?? []).filter((i) => !['deliverable', 'exclusion', 'input'].includes(i.kind)).map((i) => i.text)
  const lists = (t: AgreementTerms) => ({
    Deliverable: t.scope,
    Exclusion: t.exclusions,
    Detail: detail(t),
    Responsibility: t.dependencies.map((d) => `${d.label} (${d.status.replace('_', ' ')})`),
  })
  const old = lists(before)
  const next = lists(after)
  const lines = (['Deliverable', 'Exclusion', 'Detail', 'Responsibility'] as const).flatMap((kind) => [
    ...old[kind].filter((item) => !next[kind].includes(item)).map((item) => `${kind} removed: ${item}`),
    ...next[kind].filter((item) => !old[kind].includes(item)).map((item) => `${kind} added: ${item}`),
  ])
  for (const [key, label] of [['title', 'Title'], ['deliveryCriteria', 'Acceptance'], ...TEXT_FIELDS.map(([k, , l]) => [k, l] as const)] as const) {
    if (before[key] !== after[key]) lines.push(`${label}: ${before[key] || 'empty'} → ${after[key] || 'empty'}`)
  }
  return lines
}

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

  const latestVersion = session.agreementVersions[session.agreementVersions.length - 1]
  const draftKey = latestVersion?.id ?? 'first'
  const draft = session.drafts?.agreement?.[draftKey] ?? {}
  const currentTerms = draftTerms(session)
  const pending = latestVersion && session.points.length > 0 ? changes(latestVersion.terms, currentTerms) : []
  const reconcile = session.points.length > 0 && briefNeedsReconcile(session)
  const lines = (text: string) => text.split('\n').filter((line) => line.trim())
  const mine = lines(session.drafts?.brief?.text ?? projection.briefText)
  const reviewed = lines(projection.briefText)
  const onlyMine = mine.filter((line) => !reviewed.includes(line))
  const onlyReviewed = reviewed.filter((line) => !mine.includes(line))
  const proposalsPending = projection.proposals.map((p) => p.text)

  function update(patch: Partial<AgreementTerms>) {
    dispatch({ type: 'SET_AGREEMENT_DRAFT', key: draftKey, terms: { ...draft, ...patch } })
  }

  function setDependency(id: string, status: DependencyItem['status']) {
    update({ dependencies: currentTerms.dependencies.map((d) => (d.id === id ? { ...d, status } : d)) })
  }

  function savePrivate() {
    if (!session) return
    const result = exportPrivateReview(session)
    if (!result.ok) dispatch({ type: 'NOTIFY', message: result.error, tone: 'warning' })
  }

  async function createSnapshot() {
    if (!session) return
    const parsed = agreementTermsSchema.safeParse(currentTerms)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      dispatch({ type: 'NOTIFY', message: `No snapshot created. ${issue?.path.join('.')}: ${issue?.message}. Shorten or add that content.`, tone: 'warning' })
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
          <button type="button" className="btn-secondary" onClick={savePrivate}>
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { id: 'quote', label: 'Ready to quote', ok: readiness.readyToQuote, blockers: readiness.blockersQuote },
          { id: 'start', label: 'Ready to start', ok: readiness.readyToStart, blockers: readiness.blockersStart },
        ].map((gate) => (
          <section key={gate.label} data-testid={`gate-${gate.id}`} className="surface-panel p-5 space-y-2">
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
                {gate.blockers.map((b, i) => (
                  <li key={i}>
                    {b}{' '}
                    {readiness.blockersQuote.includes(b) && (
                      <Link to={b.startsWith('No confirmed') ? '/review' : '/questions'} className="underline">
                        Resolve
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs" style={{ color: 'var(--color-confirmed-ink)' }}>
                {gate.id !== 'start'
                  ? 'No listed blockers remain for this step.'
                  : readiness.openCommercial.length > 0
                    ? 'Scope approved. Commercial terms below are still open; agree them before work starts.'
                    : 'Ready to start now.'}
              </p>
            )}
          </section>
        ))}
      </div>

      <dl className="surface-panel p-5 grid gap-3 md:grid-cols-3 text-xs">
        <div data-testid="gate-approval">
          <dt className="font-semibold text-sm">Scope approval</dt>
          <dd>{readiness.approval}</dd>
        </div>
        <div data-testid="gate-dependencies">
          <dt className="font-semibold text-sm">Dependencies</dt>
          <dd>{readiness.pendingDependencies.length ? `Waiting on: ${readiness.pendingDependencies.join(', ')}` : 'None pending.'}</dd>
        </div>
        <div data-testid="gate-commercial">
          <dt className="font-semibold text-sm">Commercial terms</dt>
          <dd>{readiness.openCommercial.length ? `Open: ${readiness.openCommercial.join(', ')}. Type “Not applicable” or “Handled externally” if that is intended.` : 'All filled in.'}</dd>
        </div>
      </dl>

      {reconcile && (
        <section data-testid="reconcile" className="surface-panel p-5 space-y-2 text-sm break-words" role="alert">
          <h2 className="text-base font-semibold">Your brief and the reviewed scope differ</h2>
          <p className="text-xs">Agreements and client links use the reviewed scope only. Typed changes do not travel until you add them on Review.</p>
          {onlyMine.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold">Only in your edited brief (not shared)</h3>
              <ul className="list-disc pl-5">{onlyMine.map((line, i) => <li key={i}>{line}</li>)}</ul>
            </div>
          )}
          {onlyReviewed.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold">In the reviewed scope instead</h3>
              <ul className="list-disc pl-5">{onlyReviewed.map((line, i) => <li key={i}>{line}</li>)}</ul>
            </div>
          )}
          {proposalsPending.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold">Unverified corrections (not shared)</h3>
              <ul className="list-disc pl-5">{proposalsPending.map((line, i) => <li key={i}>{line}</li>)}</ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Link to="/review" className="btn-secondary text-xs">Edit on Review</Link>
            <Link to="/brief" className="btn-secondary text-xs">Back to brief</Link>
            <button type="button" className="btn-primary text-xs" onClick={() => dispatch({ type: 'ACK_BRIEF_DRAFT' })}>
              Use reviewed scope, keep my draft
            </button>
          </div>
        </section>
      )}

      <div className="review-grid review-grid-even">
        <section className="surface-panel p-6 space-y-4">
          <h2 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>Proposed terms</h2>
          <div className="grid gap-3 sm:grid-cols-2 text-sm break-words">
            {(
              [
                ['Reviewed deliverables', currentTerms.scope],
                ['Exclusions', currentTerms.exclusions],
                ['Constraints, dates, budget, quantities, later work', currentTerms.items.filter((i) => ['constraint', 'date', 'budget', 'quantity', 'later'].includes(i.kind)).map((i) => i.text)],
                ['Unresolved', [...currentTerms.items.filter((i) => i.kind === 'open').map((i) => i.text), ...unresolvedFields(currentTerms)]],
              ] as const
            ).map(([label, items]) => (
              <div key={label}>
                <h3 className="text-xs font-semibold">{label}</h3>
                {items.length > 0 ? (
                  <ul className="list-disc pl-5">
                    {items.map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                ) : (
                  <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>None listed.</p>
                )}
              </div>
            ))}
          </div>

          {currentTerms.dependencies.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold mb-1">Client responsibilities</legend>
              {currentTerms.dependencies.map((d) => (
                <label key={d.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>{d.label}</span>
                  <select
                    className="field-input max-w-[220px] text-sm"
                    value={d.status}
                    onChange={(e) => setDependency(d.id, e.target.value as DependencyItem['status'])}
                  >
                    <option value="pending">Still needed</option>
                    <option value="received">Received</option>
                    <option value="not_applicable">Deferred, not needed to start</option>
                  </select>
                </label>
              ))}
            </fieldset>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <datalist id="agr-open-options">
              <option value="Not applicable" />
              <option value="Handled externally" />
            </datalist>
            {TEXT_FIELDS.map(([key, id, label]) => (
              <div key={key}>
                <label htmlFor={id} className="block text-xs font-semibold mb-1">{label}</label>
                <input id={id} list="agr-open-options" className="field-input text-sm" maxLength={300} value={currentTerms[key]} onChange={(e) => update({ [key]: e.target.value })} />
              </div>
            ))}
          </div>

          <div>
            <label htmlFor="agr-criteria" className="block text-xs font-semibold mb-1">Observable delivery criteria</label>
            <textarea id="agr-criteria" rows={2} maxLength={2000} className="field-textarea text-sm" value={currentTerms.deliveryCriteria} onChange={(e) => update({ deliveryCriteria: e.target.value })} placeholder="How both sides verify the deliverable matches the agreed scope..." />
          </div>

          {latestVersion && pending.length > 0 && (
            <div className="text-xs">
              <h3 className="font-semibold">Changes since version {latestVersion.versionNumber}</h3>
              <ul className="list-disc pl-4">
                {pending.map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </div>
          )}

          <button type="button" className="btn-primary" disabled={reconcile} onClick={() => void createSnapshot()}>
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
              {session.agreementVersions.map((v, index) => (
                <article key={v.id} className="rounded-xl border p-4 space-y-2" style={{ borderColor: 'var(--color-border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-sm">Version {v.versionNumber} · {v.terms.title}</span>
                    <span className="status-pill status-missing">{v.status === 'acknowledged_manual' ? 'Noted manually, not a client response' : 'Proposed'}</span>
                  </div>
                  {v.digest && (
                    <p className="font-technical text-[11px] break-all" style={{ color: 'var(--color-secondary)' }}>
                      SHA-256: {v.digest}
                    </p>
                  )}
                  <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
                    {v.terms.scope.length} scope item(s) · {v.terms.exclusions.length} exclusion(s)
                  </p>
                  {shareBlockers(session, v).length > 0 && (
                    <ul className="list-disc pl-4 text-xs" style={{ color: 'var(--color-unclear-ink)' }}>
                      {shareBlockers(session, v).map((b) => <li key={b}>{b}</li>)}
                    </ul>
                  )}
                  {(() => {
                    const parent = session.agreementVersions.find((p) => p.id === v.parentVersionId)
                    const diff = parent ? changes(parent.terms, v.terms) : []
                    return diff.length > 0 ? (
                      <ul className="list-disc pl-4 text-xs">
                        {diff.map((line, i) => <li key={i}>{line}</li>)}
                      </ul>
                    ) : null
                  })()}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {v.status !== 'acknowledged_manual' && (
                      <button
                        type="button"
                        className="btn-secondary text-xs"
                        onClick={() => dispatch({ type: 'ACKNOWLEDGE_SNAPSHOT', versionId: v.id })}
                      >
                        Mark acknowledged manually
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-secondary text-xs"
                      disabled={shareBlockers(session, v).length > 0}
                      onClick={() => {
                        setPreviewExportJson(JSON.stringify(buildSharedAgreementPayload(v), null, 2))
                      }}
                    >
                      Preview share JSON
                    </button>
                    <button
                      type="button"
                      className="btn-secondary text-xs"
                      disabled={shareBlockers(session, v).length > 0}
                      onClick={() => exportSharedAgreement(v)}
                    >
                      Share agreement
                    </button>
                  </div>
                  <ProposalLink
                    projectId={session.id}
                    version={v}
                    unresolved={unresolvedFields(v.terms)}
                    blockers={[
                      ...shareBlockers(session, v),
                      ...(index === session.agreementVersions.length - 1 ? [] : ['A newer version exists. Share that one.']),
                    ]}
                  />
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
              <pre data-testid="share-json" className="max-h-60 overflow-auto rounded-xl border p-3 font-technical text-[11px]" style={{ borderColor: 'var(--color-border)', backgroundColor: '#FAF9FE' }}>
                {previewExportJson}
              </pre>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
