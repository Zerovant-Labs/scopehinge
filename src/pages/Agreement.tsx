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
import { scopeBasis, selectProjection, selectReadiness } from '../state/selectors.ts'

const TEXT_FIELDS = [
  ['priceAmount', 'agr-price', 'Fee / amount (optional)'],
  ['priceCurrency', 'agr-currency', 'Currency'],
  ['proposedDeadline', 'agr-deadline', 'Proposed deadline'],
  ['timezone', 'agr-tz', 'Timezone'],
  ['revisionAllowance', 'agr-revisions', 'Revision allowance'],
  ['reviewPeriod', 'agr-review', 'Review period'],
  ['cancellationTerms', 'agr-cancel', 'Cancellation terms'],
] as const

const OPEN_LABELS = [
  ['priceAmount', 'Fee'],
  ['proposedDeadline', 'Proposed deadline'],
  ['revisionAllowance', 'Revision allowance'],
  ['reviewPeriod', 'Review period'],
  ['cancellationTerms', 'Cancellation terms'],
] as const

function unresolvedFields(terms: AgreementTerms): string[] {
  return [
    ...OPEN_LABELS.filter(([key]) => !terms[key].trim()).map(([, label]) => `${label}: To be confirmed`),
    ...terms.dependencies.filter((d) => d.status === 'pending').map((d) => `Waiting on: ${d.label}`.slice(0, 2000)),
  ].slice(0, 100)
}

function changes(before: AgreementTerms, after: AgreementTerms): string[] {
  const lists = (t: AgreementTerms) => ({
    Deliverable: t.scope,
    Exclusion: t.exclusions,
    Responsibility: t.dependencies.map((d) => `${d.label} (${d.status.replace('_', ' ')})`),
  })
  const old = lists(before)
  const next = lists(after)
  const lines = (['Deliverable', 'Exclusion', 'Responsibility'] as const).flatMap((kind) => [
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
  const saved = { ...latestVersion?.terms, ...draft }
  const currentTerms: AgreementTerms = {
    title: session.title,
    scope: projection.builderTasks.map((t) => t.text),
    exclusions: projection.exclusions.map((e) => e.text),
    dependencies: projection.clientInputs.map((input) => ({
      id: input.id,
      label: input.text,
      owner: 'client',
      status:
        draft.dependencies?.find((d) => d.id === input.id)?.status ??
        latestVersion?.terms.dependencies.find((d) => d.label === input.text)?.status ??
        'pending',
    })),
    deliveryCriteria: saved.deliveryCriteria ?? '',
    revisionAllowance: saved.revisionAllowance ?? '',
    priceAmount: saved.priceAmount ?? '',
    priceCurrency: saved.priceCurrency ?? '',
    reviewPeriod: saved.reviewPeriod ?? '',
    proposedDeadline: saved.proposedDeadline ?? '',
    timezone: saved.timezone ?? '',
    cancellationTerms: saved.cancellationTerms ?? '',
    reviewer: '',
    disputeTerms: '',
    paymentMode: 'external',
  }
  const basis = scopeBasis(session)
  const pending = latestVersion ? changes(latestVersion.terms, currentTerms) : []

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
          { label: 'Ready to quote', ok: readiness.readyToQuote, blockers: readiness.blockersQuote },
          { label: 'Ready to start', ok: readiness.readyToStart, blockers: readiness.blockersStart },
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
                No listed blockers remain for this step.
              </p>
            )}
          </section>
        ))}
      </div>

      <div className="review-grid review-grid-even">
        <section className="surface-panel p-6 space-y-4">
          <h2 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>Proposed terms</h2>
          <div className="grid gap-3 sm:grid-cols-2 text-sm break-words">
            {(
              [
                ['Reviewed deliverables', currentTerms.scope],
                ['Exclusions', currentTerms.exclusions],
                ['Constraints', projection.constraints.map((c) => c.text)],
                ['Unresolved', unresolvedFields(currentTerms)],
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
            {TEXT_FIELDS.map(([key, id, label]) => (
              <div key={key}>
                <label htmlFor={id} className="block text-xs font-semibold mb-1">{label}</label>
                <input id={id} className="field-input text-sm" maxLength={300} value={currentTerms[key]} onChange={(e) => update({ [key]: e.target.value })} />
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
                      onClick={() => {
                        setPreviewExportJson(JSON.stringify(buildSharedAgreementPayload(session, v), null, 2))
                      }}
                    >
                      Preview share JSON
                    </button>
                    <button
                      type="button"
                      className="btn-secondary text-xs"
                      onClick={() => exportSharedAgreement(session, v)}
                    >
                      Share agreement
                    </button>
                  </div>
                  <ProposalLink
                    projectId={session.id}
                    version={v}
                    unresolved={unresolvedFields(v.terms)}
                    blockers={[
                      ...readiness.blockersQuote,
                      ...(v.terms.deliveryCriteria.trim() ? [] : ['Add observable delivery criteria and create a new version.']),
                      ...(v.basis !== undefined && v.basis !== basis ? ['Reviewed scope changed. Create a new version.'] : []),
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
