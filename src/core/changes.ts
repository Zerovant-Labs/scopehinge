import type { Point } from './types.ts'
import { analyzeRequest } from './verify.ts'

export type ChangeStatus = 'new' | 'excluded' | 'agreed' | 'removal'

export interface ChangeItem {
  status: ChangeStatus
  label: string
  quote: string
  match: string | null
}

const STOP = new Set(['add', 'the', 'and', 'also', 'can', 'you', 'please', 'with', 'for', 'our', 'need', 'want', 'include', 'includes', 'new', 'page', 'now', 'website', 'site', 'work', 'build', 'online'])

const words = (text: string) =>
  new Set(
    (text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])
      .map((w) => w.replace(/s$/, ''))
      .filter((w) => !STOP.has(w)),
  )

function overlap(a: string, b: string): number {
  const right = words(b)
  const left = [...words(a)]
  return left.length ? left.filter((w) => right.has(w)).length / left.length : 0
}

function bestMatch(label: string, agreed: Point[]): Point | undefined {
  const scored = agreed
    .filter((a) => a.status !== 'missing')
    .map((point) => ({ point, score: overlap(label, point.label) }))
    .filter((s) => s.score >= 0.5)
  const excluded = (p: Point) => Number(p.polarity === 'negative')
  return scored.sort((a, b) => b.score - a.score || excluded(b.point) - excluded(a.point))[0]?.point
}

export function checkChange(message: string, agreed: Point[]): ChangeItem[] {
  return analyzeRequest(message)
    .points.filter((p) => p.status !== 'missing' && p.kind !== 'style' && p.spans.length > 0)
    .map((p) => {
      const match = bestMatch(p.label, agreed)
      const negative = p.polarity === 'negative'
      const status: ChangeStatus = negative ? 'removal' : !match ? 'new' : match.polarity === 'negative' ? 'excluded' : 'agreed'
      return { status, label: p.label, quote: p.spans[0]?.exact ?? p.label, match: match?.label ?? null }
    })
}

export function changeReply(items: ChangeItem[]): string {
  const list = (status: ChangeStatus) => items.filter((i) => i.status === status).map((i) => `- ${i.quote}`)
  const sections: [string, string[]][] = [
    ['Already covered by the agreed scope:', list('agreed')],
    ['Previously excluded, so this would be a change:', list('excluded')],
    ['Not in the agreed scope yet:', list('new')],
    ['Would remove work from the agreed scope:', list('removal')],
  ]
  const body = sections.filter(([, l]) => l.length).map(([title, l]) => `${title}\n${l.join('\n')}`)
  if (!body.length) return ''
  const needsChange = items.some((i) => i.status !== 'agreed')
  return [
    'Thanks for the message. I checked it against what we agreed.',
    ...body,
    needsChange
      ? 'Before I start on the changes, I will confirm the effect on time and fee for your approval.'
      : 'No change to the agreed scope is needed.',
  ].join('\n\n')
}
