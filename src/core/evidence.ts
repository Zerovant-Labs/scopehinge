import { sentenceQualifiers } from './coverage.ts'
import type { EngineDeps, Point, Session, Source, Span } from './types.ts'

export const NEGATION = /\b(no|not|don['’]?t|doesn['’]?t|won['’]?t|without|never|exclude[ds]?|excluding|skip)\b/i
export const TENTATIVE = /\b(maybe|perhaps|possibly|might|could be|not sure|unsure|not certain|tbd|to be decided|don['’]?t know|probably|i think|whatever|either (is|works|one|will do|way)|you (decide|choose)|up to you|your (call|choice))\b|\?\s*$/i
export const CONDITIONAL = /\b(if|unless|depending|depends|subject to|once)\b/i

export function spanAt(source: Source, start: number, end: number): Span {
  return {
    sourceId: source.id,
    revision: source.revision,
    start,
    end,
    exact: source.raw.slice(start, end),
    prefix: source.raw.slice(Math.max(0, start - 24), start),
    suffix: source.raw.slice(end, end + 24),
  }
}

export function findExcerpt(source: Source, excerpt: string): Span[] {
  const spans: Span[] = []
  if (!excerpt) return spans
  for (let at = source.raw.indexOf(excerpt); at !== -1; at = source.raw.indexOf(excerpt, at + 1)) {
    spans.push(spanAt(source, at, at + excerpt.length))
  }
  return spans
}

export function sentenceAt(raw: string, start: number, end: number): string {
  const before = raw.slice(0, start)
  const from = Math.max(...['.', '!', '?', ';', '\n'].map((mark) => before.lastIndexOf(mark))) + 1
  const rest = raw.slice(Math.max(from, end - 1)).search(/[.!?;\n]/)
  const to = rest === -1 ? raw.length : Math.max(from, end - 1) + rest + 1
  return raw.slice(from, to).trim()
}

export function verifyEvidence(session: Session): string | null {
  const sources = new Map(session.sources.map((s) => [s.id, s]))
  for (const point of session.points) {
    for (const span of point.spans) {
      const source = sources.get(span.sourceId)
      if (!source) return 'Point references a missing source ID.'
      if (span.revision !== source.revision || span.end > source.raw.length || source.raw.slice(span.start, span.end) !== span.exact) {
        return 'Evidence span offset does not match the imported source text.'
      }
    }
  }
  return null
}

export function pointFromSelection(
  session: Session,
  selection: { sourceId: string; start: number; end: number; kind: Point['kind']; owner: Point['owner'] },
  deps: EngineDeps,
): Point | null {
  const source = session.sources.find((s) => s.id === selection.sourceId)
  const { start, end } = selection
  if (!source || start < 0 || end > source.raw.length || !source.raw.slice(start, end).trim()) return null
  const exact = source.raw.slice(start, end).trim()
  const sentence = sentenceAt(source.raw, start, end)
  const qualifiers = sentenceQualifiers(source.raw, start)
  const negated = Boolean(qualifiers?.isExclusion) || NEGATION.test(sentence.replace(/\bnot\s+only\b/gi, ''))
  const provisional =
    Boolean(qualifiers?.isTentative || qualifiers?.isConditional) || TENTATIVE.test(sentence) || CONDITIONAL.test(sentence)
  const kind = negated ? 'exclusion' : selection.kind
  return {
    id: deps.createId('pt'),
    kind,
    label: negated || provisional ? sentence : exact,
    status: provisional ? 'unclear' : 'confirmed',
    spans: [spanAt(source, start, end)],
    owner: selection.owner,
    phase: qualifiers?.phase === 'later' ? 'later' : null,
    polarity: kind === 'exclusion' ? 'negative' : 'positive',
    modality: kind === 'exclusion' ? 'negative' : provisional ? 'uncertain' : 'explicit',
    condition: null,
    quantity: null,
    unit: null,
    subject: 'manual',
    affectedIds: [],
    reason: provisional ? 'The surrounding sentence is tentative or conditional.' : 'Selected from the original by the reviewer.',
    origin: 'manual',
  }
}
