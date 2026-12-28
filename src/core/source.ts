import type { Clause, Source, Span } from './types.ts'

export const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
}

export function normalizeText(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201F\u2033]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^]/g, (ch) => {
      const lower = ch.toLowerCase()
      return lower.length === ch.length ? lower : ch
    })
}

export function parseNumberToken(token: string): number | null {
  const cleaned = token.trim().toLowerCase()
  if (/^\d+$/.test(cleaned)) {
    const val = Number.parseInt(cleaned, 10)
    return Number.isFinite(val) ? val : null
  }
  return Object.hasOwn(NUMBER_WORDS, cleaned) ? (NUMBER_WORDS[cleaned] ?? null) : null
}

export function makeSpan(source: Source, start: number, end: number): Span {
  const safeStart = Math.max(0, Math.min(start, source.raw.length))
  const safeEnd = Math.max(safeStart, Math.min(end, source.raw.length))
  return {
    sourceId: source.id,
    revision: source.revision,
    start: safeStart,
    end: safeEnd,
    exact: source.raw.slice(safeStart, safeEnd),
    prefix: source.raw.slice(Math.max(0, safeStart - 24), safeStart),
    suffix: source.raw.slice(safeEnd, Math.min(source.raw.length, safeEnd + 24)),
  }
}

export function findSpanInRaw(
  source: Source,
  quote: string,
  contextBefore = '',
  contextAfter = '',
): Span | null {
  const needle = quote.trim()
  if (!needle) return null
  const raw = source.raw
  const normRaw = normalizeText(raw)
  const normNeedle = normalizeText(needle)
  const normBefore = normalizeText(contextBefore.trim())
  const normAfter = normalizeText(contextAfter.trim())

  const matches: number[] = []
  let idx = normRaw.indexOf(normNeedle)
  while (idx !== -1) {
    matches.push(idx)
    idx = normRaw.indexOf(normNeedle, idx + 1)
  }

  if (matches.length === 0) return null
  if (matches.length === 1) {
    const start = matches[0] as number
    return makeSpan(source, start, start + normNeedle.length)
  }

  let bestStart: number | null = null
  let bestScore = -1
  for (const start of matches) {
    const end = start + normNeedle.length
    const beforeSlice = normRaw.slice(Math.max(0, start - 32), start)
    const afterSlice = normRaw.slice(end, Math.min(normRaw.length, end + 32))
    let score = 0
    if (normBefore && beforeSlice.endsWith(normBefore)) score += 4
    else if (normBefore && beforeSlice.includes(normBefore)) score += 2
    if (normAfter && afterSlice.startsWith(normAfter)) score += 4
    else if (normAfter && afterSlice.includes(normAfter)) score += 2
    if (score > bestScore) {
      bestScore = score
      bestStart = start
    }
  }

  if (bestStart === null || (bestScore === 0 && matches.length > 1)) {
    return null
  }
  return makeSpan(source, bestStart, bestStart + normNeedle.length)
}

export function locateSpanForRender(raw: string, span: Span): { start: number; end: number } | null {
  if (
    span.start >= 0 &&
    span.end <= raw.length &&
    span.start < span.end &&
    raw.slice(span.start, span.end) === span.exact
  ) {
    return { start: span.start, end: span.end }
  }
  let idx = raw.indexOf(span.exact)
  let best: { start: number; end: number; score: number } | null = null
  while (idx !== -1) {
    const end = idx + span.exact.length
    let score = 0
    if (span.prefix && raw.slice(Math.max(0, idx - span.prefix.length), idx) === span.prefix) score += 2
    if (span.suffix && raw.slice(end, Math.min(raw.length, end + span.suffix.length)) === span.suffix) score += 2
    if (!best || score > best.score) best = { start: idx, end, score }
    idx = raw.indexOf(span.exact, idx + 1)
  }
  return best ? { start: best.start, end: best.end } : null
}

function isAbbreviationBeforeDot(text: string, dotIndex: number): boolean {
  const before = text.slice(Math.max(0, dotIndex - 6), dotIndex).toLowerCase()
  return /(?:^|\s)(?:mr|mrs|ms|dr|st|vs|etc|e\.g|i\.e|no|fig|approx|rs|incl)$/.test(before)
}

export function segment(raw: string): Clause[] {
  const clauses: Clause[] = []
  let start = 0

  const pushSlice = (rawStart: number, rawEnd: number) => {
    let s = rawStart
    let e = rawEnd
    while (s < e && /[\s\u2022\-*]/.test(raw[s] ?? '')) {
      if ((raw[s] === '-' || raw[s] === '*') && s + 1 < e && raw[s + 1] !== ' ') break
      s += 1
    }
    while (e > s && /\s/.test(raw[e - 1] ?? '')) e -= 1
    while (e > s && /[.!?;]/.test(raw[e - 1] ?? '')) e -= 1
    if (e <= s) return

    const slice = raw.slice(s, e)
    const subParts = splitContrastAndActor(slice, s)
    for (const part of subParts) {
      const trimmedStart = part.start
      const trimmedEnd = part.end
      if (trimmedEnd <= trimmedStart) continue
      const text = raw.slice(trimmedStart, trimmedEnd)
      clauses.push({
        start: trimmedStart,
        end: trimmedEnd,
        text,
        normalized: normalizeText(text),
        index: clauses.length,
      })
    }
  }

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i]
    if (ch === '\n' || ch === '\r' || ch === ';') {
      pushSlice(start, i)
      start = i + 1
      continue
    }
    if (ch === '!' || ch === '?') {
      const next = raw[i + 1]
      if (!next || /\s/.test(next)) {
        pushSlice(start, i + 1)
        start = i + 1
      }
      continue
    }
    if (ch === '.') {
      const prev = raw[i - 1] ?? ''
      const next = raw[i + 1] ?? ''
      const isDecimal = /\d/.test(prev) && /\d/.test(next)
      const isEllipsis = next === '.' || prev === '.'
      if (isDecimal || isEllipsis || isAbbreviationBeforeDot(raw, i)) continue
      if (!next || /\s/.test(next)) {
        pushSlice(start, i + 1)
        start = i + 1
      }
    }
  }
  pushSlice(start, raw.length)
  return clauses
}

function splitContrastAndActor(slice: string, offset: number): Array<{ start: number; end: number }> {
  const splitRegex = /(?:,\s+|\s+)(?:but|however)\s+|\s+and\s+(?=(?:we|i|you)(?:'ll| will)?\s+(?:supply|provide|send)\b)|,\s+(?=(?:we|we'll|we will|i|i'll|i will|you|you'll|you will)\s+(?:supply|provide|send|need|want|exclude|include)\b)/gi
  const norm = normalizeText(slice)
  const parts: Array<{ start: number; end: number }> = []
  let last = 0
  let match: RegExpExecArray | null = splitRegex.exec(norm)
  while (match !== null) {
    const end = match.index
    if (end > last) {
      let s = last
      let e = end
      while (s < e && /\s/.test(slice[s] ?? '')) s += 1
      while (e > s && /[\s,]/.test(slice[e - 1] ?? '')) e -= 1
      if (e > s) parts.push({ start: offset + s, end: offset + e })
    }
    last = match.index + match[0].length
    match = splitRegex.exec(norm)
  }
  let s = last
  let e = slice.length
  while (s < e && /\s/.test(slice[s] ?? '')) s += 1
  while (e > s && /[\s,]/.test(slice[e - 1] ?? '')) e -= 1
  if (e > s) parts.push({ start: offset + s, end: offset + e })
  return parts
}

export function extractPhraseSpan(source: Source, clause: Clause, matchStart: number, matchLength: number): Span {
  return makeSpan(source, clause.start + matchStart, clause.start + matchStart + matchLength)
}
