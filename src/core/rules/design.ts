import type { Decision, EngineDeps, Point } from '../types.ts'

export function buildDesignDecisions(points: Point[], deps: EngineDeps): Decision[] {
  const positivePoints = points.filter((p) => p.polarity === 'positive')
  const isDesign = positivePoints.some((p) => p.subject === 'logo' || p.subject === 'design' || /\blogo|concept|pdf|design\b/i.test(p.label))
  if (!isDesign) return []

  const decisions: Decision[] = []
  const allText = points.map((p) => `${p.label} ${p.spans.map((s) => s.exact).join(' ')}`).join(' ').toLowerCase()

  const twoSizes = positivePoints.find((p) => /\btwo sizes|2 sizes\b/i.test(p.spans.map((s) => s.exact).join(' ')))
  if (twoSizes) {
    decisions.push({
      id: deps.createId('dec'),
      field: 'design.export_sizes',
      pointIds: [twoSizes.id],
      affectedTaskIds: [twoSizes.id],
      prompt: 'Which two export sizes (dimensions or formats) do you need for the selected concept?',
      privateReason: 'Only the selected concept is exported into two sizes, not every proposed concept.',
      priorityTier: 2,
      sourceOrder: twoSizes.spans[0]?.start ?? 0,
      applicable: true,
      exampleKind: 'logo',
      responseIds: [],
    })
  }

  const tentativeSourceFiles = points.find(
    (p) => p.modality === 'uncertain' && /\bsource files?|editable\b/i.test(p.label + ' ' + p.spans.map((s) => s.exact).join(' ')),
  )
  const excludedSourceFiles = points.find(
    (p) => p.polarity === 'negative' && /\beditable|source file|project file\b/i.test(p.label + ' ' + p.spans.map((s) => s.exact).join(' ')),
  )
  if (tentativeSourceFiles && !excludedSourceFiles) {
    decisions.push({
      id: deps.createId('dec'),
      field: 'design.source_files',
      pointIds: [tentativeSourceFiles.id],
      affectedTaskIds: positivePoints.filter((p) => p.kind === 'task').map((p) => p.id),
      prompt: 'Are editable source files required in the handover, or only the final exported files?',
      privateReason: 'Editable source files were mentioned tentatively and change handover scope and pricing.',
      priorityTier: 2,
      sourceOrder: tentativeSourceFiles.spans[0]?.start ?? 0,
      applicable: true,
      exampleKind: null,
      responseIds: [],
    })
  }

  const hasConcepts = positivePoints.some((p) => /\bconcept\b/i.test(p.label))
  const hasRevisions = /\brevision/i.test(allText)
  if (hasConcepts && !hasRevisions && !twoSizes) {
    const conceptPoint = positivePoints.find((p) => /\bconcept\b/i.test(p.label))
    decisions.push({
      id: deps.createId('dec'),
      field: 'design.revisions',
      pointIds: conceptPoint ? [conceptPoint.id] : [],
      affectedTaskIds: conceptPoint ? [conceptPoint.id] : [],
      prompt: 'How many revision rounds should be included on the selected concept?',
      privateReason: 'Concepts and final handover formats are stated, but revision allowance is still open.',
      priorityTier: 3,
      sourceOrder: conceptPoint?.spans[0]?.start ?? 0,
      applicable: true,
      exampleKind: 'logo',
      responseIds: [],
    })
  }

  return decisions
}
