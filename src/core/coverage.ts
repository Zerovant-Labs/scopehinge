import { isBackgroundClause } from './extract.ts'
import { inspectQualifiers, isPromptInjectionOrGreeting, type ClauseQualifiers } from './qualifiers.ts'
import { normalizeText, segment } from './source.ts'
import type { Point, Source } from './types.ts'

export interface ClauseCoverage {
  start: number
  end: number
  text: string
  status: 'linked' | 'unresolved' | 'background'
  pointIds: string[]
  unmatched: string[]
}

const FILLER = new Set(
  'a an the and or but of to for in on at by with is are be it this that we i you our your my me us them they will would can could should must need needs want wants like please also just build create make add include design develop deliver send supply provide edit prepare let have has do does no not only then so as from into using use each every new some any all launch later maybe deadline price budget cost due'.split(' '),
)

export function clauseCoverage(source: Source, points: Point[], background: ReadonlySet<number> = new Set()): ClauseCoverage[] {
  return segment(source.raw).map((clause) => {
    const covered = new Array<boolean>(clause.text.length).fill(false)
    const linked = points.filter((p) => {
      let hit = false
      for (const s of p.spans) {
        if (s.sourceId !== source.id || s.end <= clause.start || s.start >= clause.end) continue
        hit = true
        covered.fill(true, Math.max(0, s.start - clause.start), Math.min(clause.text.length, s.end - clause.start))
      }
      return hit
    })
    const rest = Array.from({ length: clause.text.length }, (_, i) => (covered[i] ? ' ' : clause.text[i])).join('')
    const unmatched = rest
      .split(/[,:()]|\s{2,}/)
      .map((part) => part.trim())
      .filter((part) =>
        (normalizeText(part).match(/[\p{L}\p{N}']+/gu) ?? []).some((word) => word.length > 2 && !FILLER.has(word)),
      )
    const isBackground =
      background.has(clause.start) ||
      (linked.length === 0 && (isBackgroundClause(clause.normalized) || isPromptInjectionOrGreeting(clause.normalized)))
    const open = linked.length === 0 || unmatched.length > 0 || linked.some((p) => p.status !== 'confirmed' && p.kind !== 'style')
    return {
      start: clause.start,
      end: clause.end,
      text: clause.text,
      status: isBackground ? 'background' : open ? 'unresolved' : 'linked',
      pointIds: linked.map((p) => p.id),
      unmatched: isBackground ? [] : unmatched,
    }
  })
}

export function sentenceQualifiers(raw: string, start: number): ClauseQualifiers | null {
  const clause = segment(raw).find((c) => start >= c.start && start < c.end)
  return clause ? inspectQualifiers(clause.normalized) : null
}
