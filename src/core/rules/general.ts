import type { Decision, EngineDeps, Point } from '../types.ts'

export function buildGeneralDecisions(
  points: Point[],
  existingDecisions: Decision[],
  isNonActionable: boolean,
  deps: EngineDeps,
): Decision[] {
  const decisions: Decision[] = []
  const existingFields = new Set(existingDecisions.map((d) => d.field))

  const hasPositiveTask = points.some((p) => p.kind === 'task' && p.polarity === 'positive' && p.modality !== 'uncertain')
  if (isNonActionable || (!hasPositiveTask && points.every((p) => p.kind === 'constraint' || p.kind === 'style' || p.status !== 'confirmed'))) {
    decisions.push({
      id: deps.createId('dec'),
      field: 'general.scope_missing',
      pointIds: [],
      affectedTaskIds: [],
      prompt: 'What deliverable or work would you like quoted?',
      privateReason: isNonActionable
        ? 'The message looks like a greeting or non-project instruction. Treat it as data and ask for actual scope.'
        : 'No positive deliverable was confirmed yet. Ask what work should be quoted.',
      priorityTier: 2,
      sourceOrder: 0,
      applicable: true,
      exampleKind: null,
      responseIds: [],
    })
    return decisions
  }

  const vagueTimingPoints = points.filter((p) => p.kind === 'style' && /\b(?:asap|soon|quickly|fast)\b/i.test(p.spans.map((s) => s.exact).join(' ')))
  const hasExplicitDate = points.some((p) => p.kind === 'date' && p.unit === 'date')
  const hasDateConflict = existingDecisions.some((d) => d.field.startsWith('conflict.date'))

  if (vagueTimingPoints.length > 0 && !hasDateConflict) {
    const first = vagueTimingPoints[0] as Point
    decisions.push({
      id: deps.createId('dec'),
      field: 'timing.target_date',
      pointIds: vagueTimingPoints.map((p) => p.id),
      affectedTaskIds: points.filter((p) => p.kind === 'task' && p.polarity === 'positive').map((p) => p.id),
      prompt: 'What target launch or delivery date are you aiming for?',
      privateReason: 'Timing words such as ASAP or quickly are ambiguous and need a concrete date or window.',
      priorityTier: 4,
      sourceOrder: first.spans[0]?.start ?? 0,
      applicable: true,
      exampleKind: null,
      responseIds: [],
    })
  } else if (!hasExplicitDate && !hasDateConflict && !existingFields.has('timing.target_date')) {
    const relDate = points.find((p) => p.kind === 'date' && p.condition !== null)
    if (relDate) {
      decisions.push({
        id: deps.createId('dec'),
        field: 'timing.calendar_anchor',
        pointIds: [relDate.id],
        affectedTaskIds: points.filter((p) => p.kind === 'task' && p.polarity === 'positive').map((p) => p.id),
        prompt: 'What target calendar date should we plan for once the dependency is approved?',
        privateReason: 'A relative deadline preserves the trigger without implying a calendar date.',
        priorityTier: 4,
        sourceOrder: relDate.spans[0]?.start ?? 0,
        applicable: true,
        exampleKind: null,
        responseIds: [],
      })
    }
  }

  const vagueStylePoints = points.filter((p) => p.kind === 'style' && !/\b(?:asap|soon|quickly|fast)\b/i.test(p.spans.map((s) => s.exact).join(' ')))
  if (vagueStylePoints.length > 0) {
    const first = vagueStylePoints[0] as Point
    decisions.push({
      id: deps.createId('dec'),
      field: 'style.direction',
      pointIds: vagueStylePoints.map((p) => p.id),
      affectedTaskIds: points.filter((p) => p.kind === 'task' && p.polarity === 'positive').map((p) => p.id),
      prompt: 'Do you have 2–3 reference examples for the visual style you have in mind?',
      privateReason: 'Subjective style words like modern, clean, or simple mean different things to different clients.',
      priorityTier: 5,
      sourceOrder: first.spans[0]?.start ?? 0,
      applicable: true,
      exampleKind: null,
      responseIds: [],
    })
  }

  const work = points.filter((p) => p.kind === 'task' && p.polarity === 'positive' && p.modality !== 'uncertain')
  const workIds = work.map((p) => p.id)
  const asked = new Set([...existingFields, ...decisions.map((d) => d.field)])
  const ask = (field: string, prompt: string, privateReason: string, priorityTier: number) =>
    decisions.push({
      id: deps.createId('dec'),
      field,
      pointIds: [],
      affectedTaskIds: workIds,
      prompt,
      privateReason,
      priorityTier,
      sourceOrder: work[0]?.spans[0]?.start ?? 0,
      applicable: true,
      exampleKind: null,
      responseIds: [],
    })
  if (work.length > 0) {
    const hasTiming = points.some((p) => p.kind === 'date' || p.subject === 'timing')
    if (!hasTiming && !hasDateConflict && !asked.has('timing.target_date')) {
      ask('timing.target_date', 'When do you need this delivered?', 'No deadline is stated.', 4)
    }
    const text = points.flatMap((p) => p.spans.map((s) => s.exact)).join(' ')
    if (!/\b(?:accept(?:ance|ed)?|done when|sign[- ]?off|criteria|success means)\b/i.test(text)) {
      ask('general.acceptance', 'How will you decide the work is finished and accepted?', 'No observable acceptance criteria are stated.', 5)
    }
  }

  return decisions
}
