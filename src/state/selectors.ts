import { clauseCoverage, type ClauseCoverage } from '../core/coverage.ts'
import { projectSession } from '../core/project.ts'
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
  return session ? session.decisions.filter((d) => d.applicable) : []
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

export function scopeBasis(session: Session): string {
  const p = projectSession(session)
  return JSON.stringify(
    [p.builderTasks, p.clientInputs, p.exclusions, p.constraints, p.calculations].map((lines) =>
      lines.map((line) => line.text),
    ),
  )
}

export function selectCoverage(session: Session): ClauseCoverage[] {
  const source = selectCurrentSource(session)
  if (!source) return []
  const hidden = selectOmittedIds(session)
  return clauseCoverage(source, session.points.filter((p) => !hidden.has(p.id)), new Set(session.backgroundStarts))
}

export function selectVersionChecks(version: AgreementVersion): { id: string; text: string }[] {
  return version.terms.scope.map((text, i) => ({ id: `${version.id}:scope:${i}`, text }))
}

export function selectVersionResponse(session: Session, versionId: string): ProposalResponse | null {
  return session.proposalResponses?.find((r) => r.versionId === versionId) ?? null
}

export function selectProjection(session: Session | null): Projection | null {
  if (!session) return null
  return projectSession(session)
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
    }
  }
  const blockersQuote = session.decisions
    .filter((d) => d.applicable && d.priorityTier <= 2)
    .map((d) => d.prompt)
  if (projectSession(session).builderTasks.length === 0) {
    blockersQuote.push('No confirmed deliverable yet.')
  }
  const latestVersion = session.agreementVersions[session.agreementVersions.length - 1]
  const blockersStart = [...blockersQuote]
  if (!latestVersion) {
    blockersStart.push('Create an agreement snapshot with deliverables and acceptance criteria.')
  } else {
    if (!latestVersion.terms.deliveryCriteria.trim()) {
      blockersStart.push('Add an observable delivery criterion.')
    }
    const pendingDeps = latestVersion.terms.dependencies.filter((d) => d.status === 'pending')
    if (pendingDeps.length > 0) {
      blockersStart.push(`Pending dependencies: ${pendingDeps.map((d) => d.label).join(', ')}`)
    }
    if (latestVersion.basis !== undefined && latestVersion.basis !== scopeBasis(session)) {
      blockersStart.push('Reviewed scope changed after the latest version. Create a new version.')
    }
    if (selectVersionResponse(session, latestVersion.id)?.decision !== 'agrees') {
      blockersStart.push(`No client agreement received for version ${latestVersion.versionNumber}.`)
    }
  }

  const blockersFund = ['Live Testnet funding is disabled in this release.', ...blockersStart]
  if (!latestVersion || latestVersion.terms.paymentMode !== 'testnet_usdc') {
    blockersFund.push('Select Stellar Testnet USDC terms before funding.')
  }
  if (!latestVersion?.terms.priceAmount.trim()) {
    blockersFund.push('Specify exact test USDC amount.')
  }
  if (!latestVersion?.terms.reviewer.trim()) {
    blockersFund.push('Specify the disclosed test resolver.')
  }
  if (!latestVersion?.terms.reviewPeriod.trim()) {
    blockersFund.push('Specify the review period.')
  }

  return {
    readyToQuote: blockersQuote.length === 0,
    readyToStart: blockersStart.length === 0,
    readyToFund: blockersFund.length === 0,
    blockersQuote,
    blockersStart,
    blockersFund,
  }
}
