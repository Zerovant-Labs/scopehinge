import { MAX_IMPORT_BYTES, SCHEMA_VERSION } from '../../shared/constants.ts'
import { privateExportSchema, sharedAgreementExportSchema } from '../../shared/schemas.ts'
import type { AgreementVersion, Session } from '../core/types.ts'

function downloadJson(filename: string, payload: unknown): void {
  const json = JSON.stringify(payload, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'review'
}

export function exportPrivateReview(session: Session): void {
  const payload = {
    kind: 'scopehinge-private-review' as const,
    schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    data: session,
  }
  downloadJson(`${slug(session.title)}.scopehinge.json`, payload)
}

export function buildSharedAgreementPayload(session: Session, agreement: AgreementVersion) {
  const { supportingExcerpts, ...version } = agreement
  const excerpts = supportingExcerpts ?? session.points
    .filter((point) => agreement.evidenceRefs.includes(point.id))
    .map((point) => ({
      id: point.id,
      label: point.label,
      exact: point.spans.map((span) => span.exact).join(' / '),
    }))
  return {
    kind: 'scopehinge-shared-agreement' as const,
    schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    data: {
      agreement: {
        ...version,
        status: agreement.status === 'acknowledged_manual' ? 'proposed' as const : agreement.status,
        acknowledgedAt: null,
      },
      supportingExcerpts: excerpts,
    },
  }
}

export function exportSharedAgreement(session: Session, agreement: AgreementVersion): void {
  const payload = buildSharedAgreementPayload(session, agreement)
  downloadJson(`${slug(agreement.terms.title)}-v${agreement.versionNumber}.agreement.json`, payload)
}

export type ImportParseResult =
  | { kind: 'private'; session: Session; warning: string | null }
  | { kind: 'agreement'; agreement: AgreementVersion; warning: string }
  | { kind: 'error'; error: string }

export function parseImportedFileText(rawText: string, byteSize: number): ImportParseResult {
  if (byteSize > MAX_IMPORT_BYTES) {
    return { kind: 'error', error: 'File exceeds the 1 MiB import limit.' }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    return { kind: 'error', error: 'Invalid JSON file. Existing review was left unchanged.' }
  }

  const privateCheck = privateExportSchema.safeParse(parsed)
  if (privateCheck.success) {
    const session = privateCheck.data.data
    if (session.deliveryAttempts.some((attempt) => attempt.previewUrl && !validateSafeExternalUrl(attempt.previewUrl).ok)) {
      return { kind: 'error', error: 'Imported delivery links must use HTTPS and contain no credentials.' }
    }
    const pointIds = new Set<string>()
    for (const p of session.points) {
      if (pointIds.has(p.id)) {
        return { kind: 'error', error: 'Duplicate point ID detected in import file.' }
      }
      pointIds.add(p.id)
    }
    const sourceMap = new Map(session.sources.map((s) => [s.id, s]))
    for (const p of session.points) {
      for (const span of p.spans) {
        const src = sourceMap.get(span.sourceId)
        if (!src) {
          return { kind: 'error', error: 'Point references a missing source ID.' }
        }
        if (span.revision !== src.revision || span.end > src.raw.length || src.raw.slice(span.start, span.end) !== span.exact) {
          return { kind: 'error', error: 'Evidence span offset does not match the imported source text.' }
        }
      }
    }
    const hadAcknowledged = session.agreementVersions.some((v) => v.status === 'acknowledged_manual')
    const sanitizedSession: Session = {
      ...session,
      agreementVersions: session.agreementVersions.map((v) => ({
        ...v,
        status: v.status === 'acknowledged_manual' ? 'proposed' : v.status,
        acknowledgedAt: null,
      })),
    }
    return {
      kind: 'private',
      session: sanitizedSession,
      warning: hadAcknowledged
        ? 'Imported manual acknowledgement assertions were reset to proposed until independently verified.'
        : null,
    }
  }

  const sharedCheck = sharedAgreementExportSchema.safeParse(parsed)
  if (sharedCheck.success) {
    const { agreement, supportingExcerpts } = sharedCheck.data.data
    return {
      kind: 'agreement',
      agreement: {
        ...agreement,
        supportingExcerpts,
        status: 'proposed',
        acknowledgedAt: null,
      },
      warning: 'Shared agreement imported as a proposed snapshot. Approvals must be re-verified independently.',
    }
  }

  return {
    kind: 'error',
    error: 'Unrecognised or malformed ScopeHinge file structure. Existing review was preserved.',
  }
}

export function validateSafeExternalUrl(rawUrl: string): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim()
  if (!trimmed) return { ok: true, url: '' }
  try {
    const u = new URL(trimmed)
    if (u.protocol !== 'https:') {
      return { ok: false, error: 'Only HTTPS preview URLs are permitted.' }
    }
    if (u.username || u.password) {
      return { ok: false, error: 'Credential-bearing URLs are rejected.' }
    }
    return { ok: true, url: u.toString() }
  } catch {
    return { ok: false, error: 'Enter a valid HTTPS URL (starting with https://).' }
  }
}
