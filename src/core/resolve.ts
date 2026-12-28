import type { Decision, EngineDeps, Point } from './types.ts'

export function resolvePointsAndConflicts(
  rawPoints: Point[],
  deps: EngineDeps,
): { points: Point[]; conflictDecisions: Decision[] } {
  const points = rawPoints.map((p) => ({ ...p, spans: [...p.spans], affectedIds: [...p.affectedIds] }))
  const conflictDecisions: Decision[] = []

  const countGroups = new Map<string, Point[]>()
  for (const p of points) {
    if (
      p.kind === 'task' &&
      p.unit &&
      p.quantity !== null &&
      p.condition === null &&
      p.polarity === 'positive' &&
      p.modality !== 'uncertain' &&
      !['formats', 'sizes', 'currency', 'date'].includes(p.unit)
    ) {
      const key = `${p.subject === 'pages' ? 'pages' : `${p.subject}.${p.unit}`}.${p.phase ?? 'launch'}`
      countGroups.set(key, [...(countGroups.get(key) ?? []), p])
    }
  }

  for (const [key, group] of countGroups.entries()) {
    const distinct = Array.from(new Set(group.map((g) => g.quantity)))
    if (distinct.length < 2) continue
    const unit = group[0]?.unit ?? 'items'
    const phase = group[0]?.phase ?? 'launch'
    for (const p of group) {
      p.status = 'unclear'
      p.reason = `Conflicting ${phase} ${unit} count (${distinct.join(' vs ')}). Do not pick an arbitrary winner.`.slice(0, 400)
    }
    conflictDecisions.push({
      id: deps.createId('dec'),
      field: `conflict.${key}`.slice(0, 120),
      pointIds: group.map((g) => g.id).slice(0, 19),
      affectedTaskIds: group.map((g) => g.id).slice(0, 30),
      prompt: `How many ${unit} are actually included for ${phase} (${distinct.join(' or ')})?`.slice(0, 300),
      privateReason: 'Two incompatible exact counts apply to the same phase.',
      priorityTier: 1,
      sourceOrder: group[0]?.spans[0]?.start ?? 0,
      applicable: true,
      exampleKind: null,
      responseIds: [],
    })
  }

  const datesByMilestone = new Map<string, Point[]>()
  for (const p of points) {
    if (p.kind === 'date' && p.unit === 'date' && p.phase && p.quantity) {
      const list = datesByMilestone.get(p.phase) ?? []
      list.push(p)
      datesByMilestone.set(p.phase, list)
    }
  }

  for (const [milestone, group] of datesByMilestone.entries()) {
    if (milestone === 'milestone') continue
    const distinctDates = new Set(group.map((g) => g.quantity))
    if (distinctDates.size > 1) {
      for (const p of group) {
        p.status = 'unclear'
        p.reason = `Conflicting date for ${milestone} (${Array.from(distinctDates).join(' vs ')}).`
      }
      conflictDecisions.push({
        id: deps.createId('dec'),
        field: `conflict.date.${milestone}`,
        pointIds: group.map((g) => g.id),
        affectedTaskIds: group.map((g) => g.id),
        prompt: `Which date applies to ${milestone}: ${group.map((g) => g.quantity).join(' or ')}?`,
        privateReason: 'Two different dates are stated for the same milestone.',
        priorityTier: 1,
        sourceOrder: group[0]?.spans[0]?.start ?? 0,
        applicable: true,
        exampleKind: null,
        responseIds: [],
      })
    }
  }

  const polarityBySubjectPhase = new Map<string, Point[]>()
  for (const p of points) {
    if (p.subject && p.subject !== 'general' && p.subject !== 'date' && p.modality !== 'uncertain') {
      const key = `${p.subject}::${p.phase ?? 'launch'}`
      const list = polarityBySubjectPhase.get(key) ?? []
      list.push(p)
      polarityBySubjectPhase.set(key, list)
    }
  }

  for (const [key, group] of polarityBySubjectPhase.entries()) {
    const hasPos = group.some((g) => g.polarity === 'positive')
    const hasNeg = group.some((g) => g.polarity === 'negative')
    if (hasPos && hasNeg) {
      const subject = key.split('::')[0] ?? 'item'
      for (const p of group) {
        p.status = 'unclear'
        p.reason = `Conflicting include/exclude statements for ${subject}.`
      }
      conflictDecisions.push({
        id: deps.createId('dec'),
        field: `conflict.polarity.${subject}`,
        pointIds: group.map((g) => g.id),
        affectedTaskIds: group.map((g) => g.id),
        prompt: `Should ${subject} be included or excluded for this phase?`,
        privateReason: 'The same subject appears as both included and excluded in the same phase.',
        priorityTier: 1,
        sourceOrder: group[0]?.spans[0]?.start ?? 0,
        applicable: true,
        exampleKind: null,
        responseIds: [],
      })
    }
  }

  return { points, conflictDecisions }
}
