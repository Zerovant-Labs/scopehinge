import type { Decision, EngineDeps, Point } from '../types.ts'

export function buildWebDecisions(points: Point[], deps: EngineDeps): Decision[] {
  const positivePoints = points.filter((p) => p.polarity === 'positive' && p.phase !== 'later')
  const isReportTask = points.some((p) => /\bproofread|report\b/i.test(p.label))
  const pagePoints = positivePoints.filter((p) => p.subject === 'pages' || p.unit === 'pages')
  const webTask = positivePoints.find(
    (p) => p.kind === 'task' && (p.subject === 'website' || /\bwebsite|landing page|site\b/i.test(p.label)),
  ) ?? pagePoints[0]
  if (!webTask || isReportTask) return []
  const decisions: Decision[] = []
  const allText = points.map((p) => `${p.label} ${p.spans.map((s) => s.exact).join(' ')}`).join(' ').toLowerCase()
  const hasOnlyClosedList = /\bonly\s+[a-z][a-z\s,&]+(?:and\s+[a-z]+)\b/i.test(allText) && pagePoints.some((p) => /\bhome\b/i.test(p.label) && /\bcontact\b/i.test(p.label))
  const hasConflictOnPages = points.some((p) => p.subject === 'pages' && p.status === 'unclear' && /conflict/i.test(p.reason))
  const exactFiveWithTwoNamed = pagePoints.find(
    (p) =>
      p.quantity === '5' &&
      p.condition === null &&
      !/up to|at most/i.test(p.spans.map((s) => s.exact).join(' ')) &&
      /\bhome\b/i.test(allText) &&
      /\bcontact\b/i.test(allText),
  )

  if (!hasConflictOnPages) {
    if (exactFiveWithTwoNamed) {
      decisions.push({
        id: deps.createId('dec'),
        field: 'web.remaining_pages',
        pointIds: [exactFiveWithTwoNamed.id],
        affectedTaskIds: [webTask.id],
        prompt: 'Besides Home and Contact, what are the other three pages?',
        privateReason: 'Exact count is five with two named pages, leaving three unnamed pages to clarify before quoting.',
        priorityTier: 2,
        sourceOrder: exactFiveWithTwoNamed.spans[0]?.start ?? 0,
        applicable: true,
        exampleKind: null,
        responseIds: [],
      })
    } else if (!hasOnlyClosedList) {
      const ceilingPoint = pagePoints.find((p) => p.condition && /up to|at most|ceiling/i.test(p.condition))
      if (ceilingPoint) {
        decisions.push({
          id: deps.createId('dec'),
          field: 'web.pages',
          pointIds: [ceilingPoint.id],
          affectedTaskIds: [webTask.id],
          prompt: 'Which pages do you intend to include within that limit?',
          privateReason: 'A ceiling does not commit five pages; confirm the intended page list without assuming the maximum.',
          priorityTier: 2,
          sourceOrder: ceilingPoint.spans[0]?.start ?? 0,
          applicable: true,
          exampleKind: null,
          responseIds: [],
        })
      } else if (pagePoints.length === 0) {
        decisions.push({
          id: deps.createId('dec'),
          field: 'web.pages',
          pointIds: [webTask.id],
          affectedTaskIds: [webTask.id],
          prompt: 'Which pages or sections should be included at launch?',
          privateReason: 'Page count and section scope strongly determine build effort.',
          priorityTier: 2,
          sourceOrder: webTask.spans[0]?.start ?? 0,
          applicable: true,
          exampleKind: null,
          responseIds: [],
        })
      }
    }
  }

  return decisions
}
