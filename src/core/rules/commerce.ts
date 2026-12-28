import type { Decision, EngineDeps, Point } from '../types.ts'

export function buildCommerceDecisions(points: Point[], deps: EngineDeps): Decision[] {
  const positivePayment = points.find(
    (p) =>
      p.polarity === 'positive' &&
      p.modality !== 'negative' &&
      p.modality !== 'uncertain' &&
      p.modality !== 'conditional' &&
      !/^(?:please\s+)?(?:fix|repair|debug)\b/i.test(p.label) &&
      p.phase !== 'later' &&
      p.kind === 'task' &&
      (p.subject === 'payments' || /\bonline payments?|checkout|cart|store|ecommerce\b/i.test(p.label)),
  )
  if (!positivePayment) return []

  return [
    {
      id: deps.createId('dec'),
      field: 'commerce.checkout',
      pointIds: [positivePayment.id],
      affectedTaskIds: [positivePayment.id],
      prompt: 'Which payment flow and fulfilment steps should checkout support?',
      privateReason: 'The commerce request leaves checkout behaviour or fulfilment open.',
      priorityTier: 2,
      sourceOrder: positivePayment.spans[0]?.start ?? 0,
      applicable: true,
      exampleKind: null,
      responseIds: [],
    },
  ]
}
