import { DEFAULT_QUESTION_GREETING } from '../../shared/constants.ts'
import { detectDomain, extractPoints } from './extract.ts'
import { generateGapsAndDecisions } from './gaps.ts'
import { selectInitialQuestionIds } from './questions.ts'
import { resolvePointsAndConflicts } from './resolve.ts'
import { segment } from './source.ts'
import type {
  Edit,
  EngineDeps,
  EngineResult,
  Point,
  Session,
  Source,
  SourceOrigin,
} from './types.ts'

export function createDefaultDeps(): EngineDeps {
  return {
    createId: (prefix: string) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`,
    now: () => new Date().toISOString(),
  }
}

export function deriveTitle(points: Point[], raw: string): string {
  const web = points.find((p) => p.subject === 'website' && p.polarity === 'positive')
  if (web) return web.label.length <= 48 ? web.label : 'Website project'
  const proof = points.find((p) => p.subject === 'proofread')
  if (proof) return 'Report proofreading'
  const clip = points.find((p) => p.subject === 'clips' && p.polarity === 'positive')
  if (clip) return 'Video edits'
  const logo = points.find((p) => p.subject === 'logo' && p.polarity === 'positive')
  if (logo) return 'Logo handover'
  const booking = points.find((p) => p.subject === 'booking' && p.polarity === 'positive')
  if (booking) return 'Booking request'
  const firstLine = (raw.split(/\r?\n/)[0] ?? '').replace(/^\s*(?:hi|hello|hey|dear)\b[^,!.\n]{0,30}[,!.]\s*/i, '').trim()
  if (firstLine.length > 0 && firstLine.length <= 48) return firstLine
  if (firstLine.length > 48) return `${firstLine.slice(0, 46).replace(/\s+\S*$/, '')}…`
  return 'Project review'
}

export function analyzeRequest(
  raw: string,
  origin: SourceOrigin = 'pasted',
  revision = 1,
  deps: EngineDeps = createDefaultDeps(),
): EngineResult {
  const source: Source = {
    id: deps.createId('src'),
    revision,
    origin,
    raw,
    createdAt: deps.now(),
  }
  const clauses = segment(raw)
  const { points: extracted, isNonActionable } = extractPoints(source, clauses, deps)
  const { points: resolved, conflictDecisions } = resolvePointsAndConflicts(extracted, deps)
  const domain = detectDomain(resolved, raw)
  const { points, decisions, calculations } = generateGapsAndDecisions(
    resolved,
    conflictDecisions,
    domain,
    isNonActionable,
    deps,
  )
  const selectedQuestionIds = selectInitialQuestionIds(decisions)
  const title = deriveTitle(points, raw)
  return { source, title, points, decisions, calculations, selectedQuestionIds, domain }
}

export function createSessionFromResult(
  result: EngineResult,
  deps: EngineDeps = createDefaultDeps(),
): Session {
  return {
    schemaVersion: 1,
    id: deps.createId('ses'),
    title: result.title,
    sourceRevision: result.source.revision,
    editRevision: 0,
    sources: [result.source],
    points: result.points,
    decisions: result.decisions,
    calculations: result.calculations,
    edits: [],
    selectedQuestionIds: result.selectedQuestionIds,
    questionOverrides: {},
    questionGreeting: DEFAULT_QUESTION_GREETING,
    checklistTicks: {},
    manualReplies: [],
    privateNotes: '',
    agreementVersions: [],
    deliveryAttempts: [],
    selectedPointId: result.points[0]?.id ?? null,
    activeFilter: 'all',
  }
}

export function validateEvidence(point: Point, source: Source): boolean {
  if (point.status === 'missing') {
    return point.spans.length === 0 && point.reason.trim().length > 0
  }
  if (point.spans.length === 0) return false
  return point.spans.every((span) => {
    if (span.sourceId !== source.id || span.revision !== source.revision) return false
    if (span.start < 0 || span.end > source.raw.length || span.start >= span.end) return false
    return source.raw.slice(span.start, span.end) === span.exact
  })
}

export function verifyEditProposal(
  nextText: string,
  originalPoint: Point | null,
  source: Source,
  changeKind: Edit['changeKind'],
): { disposition: Edit['disposition']; warning: string | null } {
  if (changeKind === 'omit') {
    if (originalPoint && (originalPoint.kind === 'exclusion' || originalPoint.polarity === 'negative')) {
      return {
        disposition: 'omitted',
        warning: `Confirmed exclusion omitted: "${originalPoint.label}". Restore or confirm with the client before quoting.`,
      }
    }
    if (originalPoint && originalPoint.status === 'confirmed') {
      return {
        disposition: 'omitted',
        warning: `Confirmed item omitted: "${originalPoint.label}". Verify this omission with the client.`,
      }
    }
    return { disposition: 'omitted', warning: null }
  }

  const trimmed = nextText.trim()
  if (!originalPoint) {
    return {
      disposition: 'proposal',
      warning: 'Added manually without source span. Kept as an unverified proposal until supported.',
    }
  }

  const warnings: string[] = []
  const origNorm = originalPoint.label.toLowerCase()
  const nextNorm = trimmed.toLowerCase()

  const nextNumbers: string[] = nextNorm.match(/\b\d+\b/g) ?? []
  const origNumbers: string[] = origNorm.match(/\b\d+\b/g) ?? []
  const sourceNumbers: string[] = source.raw.toLowerCase().match(/\b\d+\b/g) ?? []
  const newUnsupportedNumbers = nextNumbers.filter(
    (n) => !origNumbers.includes(n) && !sourceNumbers.includes(n),
  )
  if (newUnsupportedNumbers.length > 0) {
    warnings.push(
      `Unsupported quantity (${newUnsupportedNumbers.join(', ')}) does not appear in the original request.`,
    )
  }

  const ownerChanged =
    (/\bclient\b/.test(origNorm) && /\bbuilder|developer|you\b/.test(nextNorm)) ||
    (/\bbuilder|developer\b/.test(origNorm) && /\bclient\b/.test(nextNorm))
  if (ownerChanged) {
    warnings.push('Responsibility owner appears to have changed from the original evidence.')
  }

  const negChanged =
    (originalPoint.polarity === 'negative' && !/\bno\b|\bnot\b|\bwithout\b|\bexclud/i.test(nextNorm)) ||
    (originalPoint.polarity === 'positive' && /\bno\b|\bnot\b|\bwithout\b|\bexclud/i.test(nextNorm))
  if (negChanged) {
    warnings.push('Inclusion/exclusion polarity changed from the original evidence.')
  }

  const dateShift =
    /\b(?:first cut|rough cut|draft)\b/.test(source.raw.toLowerCase()) &&
    /\b(?:deliver|final|due|deadline)\b/.test(nextNorm) &&
    /\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(nextNorm)
  if (dateShift && !/\bfirst cut|rough cut|draft\b/.test(nextNorm)) {
    warnings.push('Milestone wording changed: original request specified a first cut or draft, not a final deadline.')
  }

  if (warnings.length > 0) {
    return { disposition: 'proposal', warning: warnings.join(' ') }
  }

  if (originalPoint.status !== 'confirmed') {
    return {
      disposition: 'proposal',
      warning: 'Edited item stays provisional because the original evidence is unclear or missing.',
    }
  }

  if (!validateEvidence(originalPoint, source) || trimmed !== originalPoint.label.trim()) {
    return {
      disposition: 'proposal',
      warning: 'The original evidence does not verify the revised wording. Keep it as a proposal for client review.',
    }
  }

  return { disposition: 'reviewedWording', warning: null }
}
