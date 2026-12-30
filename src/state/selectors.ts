import { clauseCoverage, type ClauseCoverage } from '../core/coverage.ts'
import { projectSession } from '../core/project.ts'
import { briefNeedsReconcile, draftTerms, isLegacyVersion, isStaleVersion } from '../core/snapshot.ts'
import type { AgreementVersion, Decision, Point, Projection, ProposalResponse, Session } from '../core/types.ts'

export function selectCurrentSource(session: Session | null) {
  if (!session) return null
  return session.sources.find((s) => s.origin !== 'manualReply' && s.revision === session.sourceRevision)
    ?? session.sources[session.sources.length - 1]
    ?? null
}

export function selectOmittedIds(session: Session | null): Set<string> {
  if (!session) return new Set()
  return new Set([
    ...session.edits.filter((e) => e.disposition === 'omitted').map((e) => e.targetId),
    ...(session.applications ?? []).flatMap((a) => a.supersededPointIds),
  ])
}

export function selectFilteredPoints(session: Session | null): Point[] {
  if (!session) return []
  const omitted = selectOmittedIds(session)
  const visible = session.points.filter((p) => !omitted.has(p.id))
  if (session.activeFilter === 'all') return visible
  return visible.filter((p) => p.status === session.activeFilter)
}

export function selectCounts(session: Session | null): {
  all: number
  confirmed: number
  unclear: number
  missing: number
} {
  if (!session) return { all: 0, confirmed: 0, unclear: 0, missing: 0 }
  const omitted = selectOmittedIds(session)
  const visible = session.points.filter((p) => !omitted.has(p.id))
  return {
    all: visible.length,
    confirmed: visible.filter((p) => p.status === 'confirmed').length,
    unclear: visible.filter((p) => p.status === 'unclear').length,
    missing: visible.filter((p) => p.status === 'missing').length,
  }
}

export function selectOpenDecisions(session: Session | null): Decision[] {
  if (!session) return []
  const omitted = selectOmittedIds(session)
  const gone = (ids: string[]) => ids.length > 0 && ids.every((id) => omitted.has(id))
  return session.decisions.filter((d) => d.applicable && !gone(d.pointIds) && !gone(d.affectedTaskIds))
}

export function selectTopDecision(session: Session | null): Decision | null {
  const open = selectOpenDecisions(session)
  return open.find((d) => d.id === session?.selectedQuestionIds[0]) ?? open[0] ?? null
}

export function selectBrief(session: Session): { text: string; isManual: boolean; stale: boolean } {
  const generated = projectSession(session).briefText
  const draft = session.drafts?.brief
  if (!draft) return { text: generated, isManual: false, stale: false }
  return { text: draft.text, isManual: true, stale: draft.baseText !== generated }
}

export function selectCoverage(session: Session): ClauseCoverage[] {
  const source = selectCurrentSource(session)
  if (!source) return []
  const hidden = selectOmittedIds(session)
  return clauseCoverage(source, session.points.filter((p) => !hidden.has(p.id)), new Set(session.backgroundStarts))
}

export function selectVersionChecks(version: AgreementVersion): { id: string; text: string }[] {
  const constraints = (version.terms.items ?? []).filter((i) => i.kind === 'constraint')
  return [
    ...version.terms.scope.map((text, i) => ({ id: `${version.id}:scope:${i}`, text })),
    ...constraints.map((item, i) => ({ id: `${version.id}:constraint:${i}`, text: item.text })),
  ]
}

export function selectVersionResponse(session: Session, versionId: string): ProposalResponse | null {
  return session.proposalResponses?.find((r) => r.versionId === versionId) ?? null
}

export function selectProjection(session: Session | null): Projection | null {
  if (!session) return null
  return projectSession(session)
}

export const COMMERCIAL_TERMS = [
  ['priceAmount', 'Fee'],
  ['proposedDeadline', 'Proposed deadline'],
  ['revisionAllowance', 'Revision allowance'],
  ['reviewPeriod', 'Review period'],
  ['cancellationTerms', 'Cancellation terms'],
] as const

function quoteBlockers(session: Session): string[] {
  const blockers = session.decisions.filter((d) => d.applicable && d.priorityTier <= 2).map((d) => d.prompt)
  if (projectSession(session).builderTasks.length === 0) blockers.push('No confirmed deliverable yet.')
  return blockers
}

export function shareBlockers(session: Session, version: AgreementVersion): string[] {
  const hasReview = session.points.length > 0
  return [
    ...(isLegacyVersion(version) ? ['This version predates full snapshots and needs review. Create a new version.'] : []),
    ...(hasReview ? quoteBlockers(session) : []),
    ...(version.terms.deliveryCriteria.trim() ? [] : ['Add observable delivery criteria and create a new version.']),
    ...(isStaleVersion(session, version) ? ['Scope or terms changed after this version. Create a new version.'] : []),
    ...(hasReview && briefNeedsReconcile(session) ? ['Reconcile your edited brief with the reviewed scope.'] : []),
  ]
}

export function selectReadiness(session: Session | null) {
  if (!session) {
    return {
      readyToQuote: false,
      readyToStart: false,
      readyToFund: false,
      blockersQuote: ['No project request loaded.'],
      blockersStart: ['No project request loaded.'],
      blockersFund: ['No agreement snapshot created.'],
      approval: 'No version yet.',
      pendingDependencies: [] as string[],
      openCommercial: [] as string[],
    }
  }
  const blockersQuote = quoteBlockers(session)
  const terms = draftTerms(session)
  const latest = session.agreementVersions[session.agreementVersions.length - 1]
  const response = latest ? selectVersionResponse(session, latest.id) : null
  const stale = latest ? isLegacyVersion(latest) || isStaleVersion(session, latest) : false
  const pendingDependencies = terms.dependencies.filter((d) => d.status === 'pending').map((d) => d.label)
  const openCommercial = COMMERCIAL_TERMS.filter(([key]) => !terms[key].trim()).map(([, label]) => label)

  let approval = 'No version yet.'
  if (latest) {
    const n = latest.versionNumber
    if (stale) approval = `Version ${n} is out of date. Create a new version and get it approved.`
    else if (response?.decision === 'agrees') approval = `Version ${n} approved by link holder (identity not verified).`
    else if (response) approval = `Version ${n}: changes requested.`
    else approval = `Version ${n}: no client response yet.`
  }

  const blockersStart = [...blockersQuote]
  if (!latest) {
    blockersStart.push('Create an agreement snapshot with deliverables and acceptance criteria.')
  } else {
    if (!latest.terms.deliveryCriteria.trim()) blockersStart.push('Add an observable delivery criterion.')
    for (const item of latest.terms.items ?? []) {
      if (item.kind === 'open') blockersStart.push(`Open in version ${latest.versionNumber}. ${item.text}`)
    }
    if (stale) blockersStart.push('Reviewed scope changed, or terms were edited, after the latest version. Create a new version.')
    if (response?.decision !== 'agrees') {
      blockersStart.push(`No client agreement received for version ${latest.versionNumber}.`)
    }
  }
  if (pendingDependencies.length > 0) blockersStart.push(`Pending dependencies: ${pendingDependencies.join(', ')}`)
  if (briefNeedsReconcile(session)) blockersStart.push('Reconcile your edited brief with the reviewed scope.')

  const blockersFund = ['Live Testnet funding is disabled in this release.', ...blockersStart]
  if (!latest || latest.terms.paymentMode !== 'testnet_usdc') {
    blockersFund.push('Select Stellar Testnet USDC terms before funding.')
  }
  if (!latest?.terms.priceAmount.trim()) blockersFund.push('Specify exact test USDC amount.')
  if (!latest?.terms.reviewer.trim()) blockersFund.push('Specify the disclosed test resolver.')
  if (!latest?.terms.reviewPeriod.trim()) blockersFund.push('Specify the review period.')

  return {
    readyToQuote: blockersQuote.length === 0,
    readyToStart: blockersStart.length === 0,
    readyToFund: blockersFund.length === 0,
    blockersQuote,
    blockersStart,
    blockersFund,
    approval,
    pendingDependencies,
    openCommercial,
  }
}
