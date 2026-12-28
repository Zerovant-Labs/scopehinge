import { projectSession } from '../core/project.ts'
import type { Decision, Point, Projection, Session } from '../core/types.ts'

export function selectCurrentSource(session: Session | null) {
  if (!session) return null
  return session.sources.find((s) => s.origin !== 'manualReply' && s.revision === session.sourceRevision)
    ?? session.sources[session.sources.length - 1]
    ?? null
}

export function selectOmittedIds(session: Session | null): Set<string> {
  if (!session) return new Set()
  return new Set(
    session.edits.filter((e) => e.disposition === 'omitted').map((e) => e.targetId),
  )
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

export function selectTopDecision(session: Session | null): Decision | null {
  if (!session) return null
  const firstSelected = session.selectedQuestionIds[0]
  if (firstSelected) {
    const match = session.decisions.find((d) => d.id === firstSelected)
    if (match) return match
  }
  return session.decisions[0] ?? null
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
  const conflicts = session.decisions.filter((d) => d.priorityTier === 1)
  const materialGaps = session.decisions.filter((d) => d.priorityTier === 2)
  const openReplies = (d: Decision) =>
    d.responseIds.some((rid) =>
      session.manualReplies.some((r) => r.id === rid && r.comparison === 'same'),
    )
  const unresolvedQuote = [...conflicts, ...materialGaps].filter((d) => !openReplies(d))
  const blockersQuote = unresolvedQuote.map((d) => d.prompt)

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
