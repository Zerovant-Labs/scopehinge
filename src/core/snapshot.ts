import { projectSession } from './project.ts'
import type { AgreementTerms, AgreementVersion, ProjectedLine, Session, SnapshotItem } from './types.ts'

export type DraftTerms = AgreementTerms & { items: SnapshotItem[] }

const UNMATCHED = 'Other wording in the request: still under review'
const BUDGET_PREFIX = 'Client budget mention, not an agreed fee: '

export function snapshotItems(session: Session): SnapshotItem[] {
  const p = projectSession(session)
  const point = (line: ProjectedLine) => session.points.find((pt) => pt.id === line.supportingIds[0])
  const item = (line: ProjectedLine, kind: SnapshotItem['kind'], text = line.text): SnapshotItem => {
    const pt = line.kind === 'calculation' ? undefined : point(line)
    return {
      id: line.id,
      kind,
      text,
      quantity: pt?.quantity ?? null,
      unit: pt?.unit ?? null,
      phase: pt?.phase ?? null,
    }
  }
  return [
    ...p.builderTasks.map((l) => item(l, 'deliverable')),
    ...p.clientInputs.map((l) => item(l, 'input')),
    ...p.exclusions.map((l) => item(l, 'exclusion')),
    ...p.constraints.map((l) => {
      const pt = point(l)
      if (pt?.subject === 'budget') {
        const condition = pt.condition && !pt.quantity?.includes(pt.condition) ? ` ${pt.condition}` : ''
        return item(l, 'budget', `${BUDGET_PREFIX}${pt.quantity ?? l.text}${condition}`)
      }
      return item(l, pt?.kind === 'date' ? 'date' : 'constraint')
    }),
    ...p.calculations.map((l) => item(l, 'quantity')),
    ...p.laterWork.map((l) => item(l, 'later')),
    ...p.openItems.map((l) => {
      const pt = point(l)
      const unmatched = pt?.subject === 'general' && pt.status === 'unclear'
      return item(l, 'open', unmatched ? UNMATCHED : `${pt?.label ?? l.text}: To be confirmed`)
    }),
  ].filter((entry, i, all) => entry.text !== UNMATCHED || all.findIndex((e) => e.text === UNMATCHED) === i)
}

export function draftTerms(session: Session): DraftTerms {
  const latest = session.agreementVersions[session.agreementVersions.length - 1]
  const draft = session.drafts?.agreement?.[latest?.id ?? 'first'] ?? {}
  const saved = { ...latest?.terms, ...draft }
  const criteria = saved.deliveryCriteria?.trim()
  const items = snapshotItems(session).filter((i) => !(criteria && i.text === 'Acceptance criteria: To be confirmed'))
  const of = (kind: SnapshotItem['kind']) => items.filter((i) => i.kind === kind)
  return {
    title: session.title,
    scope: of('deliverable').map((i) => i.text),
    exclusions: of('exclusion').map((i) => i.text),
    dependencies: of('input').map((input) => ({
      id: input.id,
      label: input.text,
      owner: 'client',
      status:
        draft.dependencies?.find((d) => d.id === input.id)?.status ??
        latest?.terms.dependencies.find((d) => d.id === input.id || d.label === input.text)?.status ??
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
    items,
  }
}

export function materialKey(terms: AgreementTerms): string {
  return JSON.stringify([
    terms.title,
    (terms.items ?? []).map((i) => [i.kind, i.text]).sort(),
    terms.scope,
    terms.exclusions,
    terms.dependencies.map((d) => d.label),
    terms.deliveryCriteria,
    terms.revisionAllowance,
    terms.priceAmount,
    terms.priceCurrency,
    terms.reviewPeriod,
    terms.proposedDeadline,
    terms.timezone,
    terms.cancellationTerms,
  ])
}

export const isLegacyVersion = (version: AgreementVersion) => version.terms.items === undefined

export const isStaleVersion = (session: Session, version: AgreementVersion) =>
  session.points.length > 0 && materialKey(version.terms) !== materialKey(draftTerms(session))

export function approvalOf(session: Session, version: AgreementVersion): 'link' | 'manual' | null {
  if (isLegacyVersion(version)) return null
  const last = session.proposalResponses?.filter((r) => r.versionId === version.id).at(-1)
  if (last) return last.decision === 'agrees' ? 'link' : null
  return version.status === 'acknowledged_manual' ? 'manual' : null
}

export function approvedVersion(session: Session): AgreementVersion | null {
  return (
    [...session.agreementVersions]
      .sort((a, b) => b.versionNumber - a.versionNumber)
      .find((v) => approvalOf(session, v)) ?? null
  )
}

export function briefNeedsReconcile(session: Session): boolean {
  const generated = projectSession(session).briefText
  const draft = session.drafts?.brief?.text ?? ''
  const pendingEdits = session.edits.some((e) => e.disposition === 'proposal' && e.changeKind !== 'omit')
  if (!pendingEdits && (!draft || draft === generated)) return false
  const ack = session.drafts?.ack
  return !(ack && ack.draft === draft && ack.scope === generated)
}
