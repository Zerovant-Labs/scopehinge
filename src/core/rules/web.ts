import { listPageNames } from '../extract.ts'
import type { Decision, EngineDeps, Point } from '../types.ts'

export function buildWebDecisions(points: Point[], deps: EngineDeps): Decision[] {
  const positive = points.filter((p) => p.polarity === 'positive' && p.phase !== 'later' && p.modality !== 'uncertain')
  const pagePoints = positive.filter((p) => p.subject === 'pages')
  const webTask = positive.find((p) => p.kind === 'task' && p.subject === 'website') ?? pagePoints[0]
  if (!webTask || points.some((p) => p.subject === 'proofread')) return []
  const decisions: Decision[] = []
  const ask = (field: string, point: Point, prompt: string, privateReason: string, priorityTier: number) =>
    decisions.push({
      id: deps.createId('dec'),
      field,
      pointIds: [point.id],
      affectedTaskIds: [webTask.id],
      prompt: prompt.slice(0, 300),
      privateReason,
      priorityTier,
      sourceOrder: point.spans[0]?.start ?? 0,
      applicable: true,
      exampleKind: null,
      responseIds: [],
    })

  const conflicted = points.some((p) => p.subject === 'pages' && p.status === 'unclear' && /conflict/i.test(p.reason))
  const names = Array.from(
    new Set(pagePoints.flatMap((p) => p.spans.flatMap((s) => listPageNames(s.exact)))),
  )
  const closed = pagePoints.some((p) => p.condition === 'only') || (names.length > 0 && pagePoints.every((p) => p.quantity === null))
  const ceiling = pagePoints.find((p) => p.condition && /up to|ceiling/i.test(p.condition))
  const exact = pagePoints.find((p) => p.condition === null && p.quantity !== null)

  if (!conflicted && !closed) {
    if (exact) {
      const total = Number(exact.quantity)
      const rest = total - names.length
      if (rest > 0 && names.length > 0) {
        ask(
          'web.remaining_pages',
          exact,
          `Besides ${names.join(', ')}, what ${rest === 1 ? 'is the other page' : `are the other ${rest} pages`}?`,
          'The exact page count is larger than the named list.',
          2,
        )
      } else if (rest > 0) {
        ask('web.pages', exact, `Which ${total} pages should be included at launch?`, 'A count without names leaves page scope open.', 2)
      }
    } else if (ceiling) {
      ask('web.pages', ceiling, 'Which pages do you intend to include within that limit?', 'A ceiling does not commit the maximum count.', 2)
    } else {
      ask('web.pages', webTask, 'Which pages or sections should be included at launch?', 'Page count and section scope strongly determine build effort.', 2)
    }
  }

  const allText = points.flatMap((p) => p.spans.map((s) => s.exact)).join(' ')
  if (!/\b(?:copy(?:writing)?|text|content|wording|articles)\b/i.test(allText)) {
    ask('web.content', webTask, 'Who will write the page text, and when will it be ready?', 'Copy responsibility is a delivery dependency.', 3)
  }
  return decisions
}
