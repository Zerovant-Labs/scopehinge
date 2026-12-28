import { buildBookingDecisions } from './rules/booking.ts'
import { buildWebDecisions } from './rules/web.ts'
import { buildVideoArtifacts } from './rules/video.ts'
import { buildDesignDecisions } from './rules/design.ts'
import { buildCommerceDecisions } from './rules/commerce.ts'
import { buildGeneralDecisions } from './rules/general.ts'
import type { Calculation, Decision, DomainKind, EngineDeps, Point } from './types.ts'

export function generateGapsAndDecisions(
  points: Point[],
  conflictDecisions: Decision[],
  domain: DomainKind,
  isNonActionable: boolean,
  deps: EngineDeps,
): { points: Point[]; decisions: Decision[]; calculations: Calculation[] } {
  const allDecisions: Decision[] = [...conflictDecisions]
  const calculations: Calculation[] = []

  if (!isNonActionable) {
    if (domain === 'booking' || points.some((p) => p.subject === 'booking' && p.polarity === 'positive' && p.modality !== 'uncertain')) {
      allDecisions.push(...buildBookingDecisions(points, deps))
    }
    if (domain === 'web' || domain === 'booking' || points.some((p) => p.subject === 'pages')) {
      allDecisions.push(...buildWebDecisions(points, deps))
    }
    const video = buildVideoArtifacts(points, deps)
    allDecisions.push(...video.decisions)
    calculations.push(...video.calculations)
    allDecisions.push(...buildDesignDecisions(points, deps))
    allDecisions.push(...buildCommerceDecisions(points, deps))
  }

  allDecisions.push(...buildGeneralDecisions(points, allDecisions, isNonActionable, deps))

  const deduped = new Map<string, Decision>()
  for (const d of allDecisions) {
    if (!deduped.has(d.field)) {
      deduped.set(d.field, d)
    }
  }

  const ordered = Array.from(deduped.values()).sort((a, b) => {
    if (a.priorityTier !== b.priorityTier) return a.priorityTier - b.priorityTier
    if (a.exampleKind !== null && b.exampleKind === null) return -1
    if (a.exampleKind === null && b.exampleKind !== null) return 1
    if (a.affectedTaskIds.length !== b.affectedTaskIds.length) {
      return b.affectedTaskIds.length - a.affectedTaskIds.length
    }
    if (a.sourceOrder !== b.sourceOrder) return a.sourceOrder - b.sourceOrder
    return a.field.localeCompare(b.field)
  })

  const enrichedPoints = [...points]
  for (const d of ordered) {
    d.pointIds = d.pointIds.slice(0, 19)
    d.affectedTaskIds = d.affectedTaskIds.slice(0, 30)
    if (d.field.startsWith('booking.') || d.field.startsWith('web.') || d.field === 'video.format_assignment' || d.field.startsWith('design.export_') || d.field.startsWith('design.source_') || d.field === 'general.scope_missing' || d.field === 'general.acceptance') {
      const labelMap: Record<string, string> = {
        'booking.behaviour': 'Booking confirmation rule',
        'booking.pending_slot': 'Pending slot hold rule',
        'web.pages': 'Launch page list',
        'web.remaining_pages': 'Remaining page names',
        'web.content': 'Page text responsibility',
        'general.acceptance': 'Acceptance criteria',
        'video.format_assignment': 'Export format per clip',
        'design.export_sizes': 'Selected concept export sizes',
        'design.source_files': 'Editable source file handover',
        'general.scope_missing': 'Project scope missing',
      }
      const alreadyHasMissing = enrichedPoints.some(
        (p) => p.status === 'missing' && p.subject === d.field,
      )
      if (!alreadyHasMissing) {
        const missingPt: Point = {
          id: deps.createId('pt'),
          kind: 'decision',
          label: labelMap[d.field] ?? d.prompt,
          status: 'missing',
          spans: [],
          owner: 'client',
          phase: null,
          polarity: 'positive',
          modality: 'uncertain',
          condition: null,
          quantity: null,
          unit: null,
          subject: d.field,
          affectedIds: [...d.affectedTaskIds],
          reason: d.privateReason,
          origin: 'engine',
        }
        enrichedPoints.push(missingPt)
        d.pointIds = [...d.pointIds, missingPt.id]
      }
    }
  }

  return { points: enrichedPoints, decisions: ordered, calculations }
}
