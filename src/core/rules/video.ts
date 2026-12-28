import type { Calculation, Decision, EngineDeps, Point } from '../types.ts'

export function buildVideoArtifacts(
  points: Point[],
  deps: EngineDeps,
): { decisions: Decision[]; calculations: Calculation[] } {
  const decisions: Decision[] = []
  const calculations: Calculation[] = []

  const clipPoint = points.find(
    (p) => p.polarity === 'positive' && (p.unit === 'clips' || p.unit === 'clip' || p.subject === 'clips'),
  )
  if (!clipPoint) return { decisions, calculations }

  const allText = points.map((p) => `${p.label} ${p.spans.map((s) => s.exact).join(' ')}`).join(' ').toLowerCase()
  const formatPoint = points.find(
    (p) => p.polarity === 'positive' && (p.subject === 'formats' || /\bsquare\b.*\bvertical\b|\bvertical\b.*\bsquare\b/i.test(p.spans.map((s) => s.exact).join(' '))),
  )
  if (!formatPoint) return { decisions, calculations }

  const explicitAll = /\b(?:for (?:every|each) clip|(?:every|each) clip (?:needs?|gets?|in both)|both formats for every|all formats for each)\b/i.test(allText)
  const explicitPerClip = /\bclip\s*1\b.*\bclip\s*2\b|\bvertical only for clip|\bsquare only for clip/i.test(allText)
  const clipCount = clipPoint.quantity ? Number.parseInt(clipPoint.quantity, 10) : NaN

  if (explicitAll && clipPoint.status === 'confirmed' && clipPoint.condition === null && formatPoint.status === 'confirmed' && formatPoint.quantity === '2' && Number.isFinite(clipCount) && clipCount > 0 && clipCount <= 20) {
    const product = clipCount * 2
    calculations.push({
      id: deps.createId('calc'),
      operands: [String(clipCount), '2'],
      ruleId: 'video.clip_format_matrix',
      supportingPointIds: [clipPoint.id, formatPoint.id],
      expression: `${clipCount} clips × 2 formats (every clip)`,
      result: String(product),
      unit: 'clip-format pairs',
    })
    return { decisions, calculations }
  }

  if (!explicitPerClip && !explicitAll) {
    decisions.push({
      id: deps.createId('dec'),
      field: 'video.format_assignment',
      pointIds: [clipPoint.id, formatPoint.id],
      affectedTaskIds: [clipPoint.id],
      prompt: 'Which formats do you need for each clip?',
      privateReason: 'Export count can differ dramatically depending on whether each clip gets one format or both.',
      priorityTier: 2,
      sourceOrder: formatPoint.spans[0]?.start ?? clipPoint.spans[0]?.start ?? 0,
      applicable: true,
      exampleKind: clipCount === 3 && formatPoint.quantity === '2' ? 'clip' : null,
      responseIds: [],
    })
  }

  return { decisions, calculations }
}
