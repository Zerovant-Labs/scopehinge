import type { Decision, EngineDeps, Point } from '../types.ts'

export const APPROVAL =
  /\b(?:staff|reception(?:ist)?|we|our team|team|admin|owner|manager|someone)\s+(?:(?:will|must|then|should)\s+)?(?:approves?|confirms?|reviews?)\b|\bmanual(?:ly)? approv|\bapprove each request|\brequest an appointment\b|\brequest only\b|\b(?:after|until|needs?|requires?) (?:staff |reception |manual )?approval\b/i
export const INSTANT = /\binstant(?:ly)?\b|\bconfirm(?:ed|s)? (?:immediately|instantly|automatically|straight away)\b|\bautomatically confirmed\b/i

export function buildBookingDecisions(points: Point[], deps: EngineDeps): Decision[] {
  const positivePoints = points.filter((p) => p.polarity === 'positive' && p.modality !== 'uncertain' && p.phase !== 'later')
  const hasBooking = positivePoints.some((p) => p.subject === 'booking' || /\bbooking|appointment|reservation\b/i.test(p.label))
  if (!hasBooking) return []

  const allText = points.map((p) => `${p.label} ${p.spans.map((s) => s.exact).join(' ')}`).join(' ').toLowerCase()
  const hasStaffApproval = APPROVAL.test(allText)
  const hasInstantBooking = INSTANT.test(allText)
  const hasHoldRule = /\bslot unavailable|hold the slot|block the slot|multiple visitors can request|allow another request|until they decide|double[- ]book\b/i.test(allText)

  const bookingPoint = positivePoints.find((p) => p.subject === 'booking' || /\bbooking|appointment|reservation\b/i.test(p.label))
  const decisions: Decision[] = []

  if (hasStaffApproval === hasInstantBooking) {
    decisions.push({
      id: deps.createId('dec'),
      field: 'booking.behaviour',
      pointIds: bookingPoint ? [bookingPoint.id] : [],
      affectedTaskIds: bookingPoint ? [bookingPoint.id] : [],
      prompt: hasInstantBooking
        ? 'Should a booking be confirmed instantly, or only after staff approve it?'
        : 'What should happen when a customer selects a time?',
      privateReason: 'Request-for-approval and instant confirmation are different promises and affect calendar locking and notifications.',
      priorityTier: 2,
      sourceOrder: bookingPoint?.spans[0]?.start ?? 0,
      applicable: true,
      exampleKind: 'booking',
      responseIds: [],
    })
  } else if (hasStaffApproval && !hasHoldRule) {
    decisions.push({
      id: deps.createId('dec'),
      field: 'booking.pending_slot',
      pointIds: bookingPoint ? [bookingPoint.id] : [],
      affectedTaskIds: bookingPoint ? [bookingPoint.id] : [],
      prompt: 'While a request is pending, can another customer request the same slot?',
      privateReason: 'Staff approval creates a pending state where double-requesting vs holding the slot changes availability logic.',
      priorityTier: 2,
      sourceOrder: bookingPoint?.spans[0]?.start ?? 0,
      applicable: true,
      exampleKind: 'booking',
      responseIds: [],
    })
  }

  return decisions
}
