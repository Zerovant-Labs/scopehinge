import { MAX_IMPORT_BYTES, PROJECT_ENVELOPE_VERSION, SCHEMA_VERSION } from '../../shared/constants.ts'
import { privateExportSchema, projectEnvelopeSchema, sharedAgreementExportSchema, type ProjectEnvelope } from '../../shared/schemas.ts'
import { verifyEvidence } from '../core/evidence.ts'
import type { AgreementVersion, Session } from '../core/types.ts'

function downloadJson(filename: string, json: string): void {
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

type Serialized = { ok: true; json: string } | { ok: false; error: string }

function checkSerialized(json: string): Serialized {
  if (new TextEncoder().encode(json).length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'This project is larger than the 1 MiB limit, so it could not be re-imported.' }
  }
  const parsed = parseImportedFileText(json, 0)
  return parsed.kind === 'error' ? { ok: false, error: parsed.error } : { ok: true, json }
}

export function serializePrivateReview(session: Session): Serialized {
  return checkSerialized(JSON.stringify({
    kind: 'scopehinge-private-review',
    schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    data: session,
  }))
}

export function exportPrivateReview(session: Session): { ok: true } | { ok: false; error: string } {
  const result = serializePrivateReview(session)
  if (!result.ok) return result
  downloadJson(`${slug(session.title)}.scopehinge.json`, result.json)
  return { ok: true }
}

export function parseProjectEnvelope(raw: string): { ok: true; envelope: ProjectEnvelope } | { ok: false; error: string } {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'Saved project is not readable JSON. It was kept unchanged.' }
  }
  const legacy = privateExportSchema.safeParse(parsed)
  const candidate = legacy.success
    ? {
        kind: 'scopehinge-project',
        envelopeVersion: PROJECT_ENVELOPE_VERSION,
        name: legacy.data.data.title,
        revision: 1,
        savedAt: legacy.data.createdAt,
        draftInput: legacy.data.data.sources.filter((s) => s.origin !== 'manualReply').pop()?.raw ?? '',
        session: legacy.data.data,
      }
    : parsed
  const check = projectEnvelopeSchema.safeParse(candidate)
  if (!check.success) return { ok: false, error: 'Saved project has an unrecognised structure. It was kept unchanged.' }
  const evidenceError = verifyEvidence(check.data.session)
  return evidenceError ? { ok: false, error: evidenceError } : { ok: true, envelope: check.data }
}

export function buildSharedAgreementPayload(session: Session, agreement: AgreementVersion) {
  const { supportingExcerpts, basis: _basis, ...version } = agreement
  void _basis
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
  downloadJson(`${slug(agreement.terms.title)}-v${agreement.versionNumber}.agreement.json`, JSON.stringify(payload, null, 2))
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
    const evidenceError = verifyEvidence(session)
    if (evidenceError) return { kind: 'error', error: evidenceError }
    const hadAcknowledged =
      Boolean(session.proposalResponses?.length) ||
      session.agreementVersions.some((v) => v.status === 'acknowledged_manual')
    const sanitizedSession: Session = {
      ...session,
      proposalResponses: [],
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
