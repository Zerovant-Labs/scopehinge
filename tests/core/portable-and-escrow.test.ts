import { describe, expect, it } from 'vitest'
import { analyzeRequest, createSessionFromResult } from '../../src/core/verify.ts'
import {
  buildSharedAgreementPayload,
  parseImportedFileText,
  validateSafeExternalUrl,
} from '../../src/io/portable.ts'
import {
  inspectEscrowConfig,
  parseTestUsdcAmount,
  validateResolverSplit,
} from '../../src/features/settlement/guards.ts'

describe('Portability & URL validation', () => {
  it('round-trips a private review and rejects invalid or oversized files', () => {
    const result = analyzeRequest('Build a salon website with online booking.', 'pasted', 1)
    const session = createSessionFromResult(result)
    const payload = JSON.stringify({
      kind: 'scopehinge-private-review',
      schemaVersion: 1,
      createdAt: '2026-12-28T10:00:00.000Z',
      data: session,
    })
    const ok = parseImportedFileText(payload, payload.length)
    expect(ok.kind).toBe('private')

    const broken = parseImportedFileText('{not json', 10)
    expect(broken.kind).toBe('error')

    const huge = parseImportedFileText('{}', 2 * 1024 * 1024)
    expect(huge.kind).toBe('error')

    const badSchema = parseImportedFileText('{"foo":"bar"}', 13)
    expect(badSchema.kind).toBe('error')
  })

  it('strips manual acknowledgment flags when importing shared agreements', () => {
    const session = createSessionFromResult(analyzeRequest('Edit 3 clips.', 'pasted', 1))
    const shared = buildSharedAgreementPayload(session, {
      id: 'agr_1',
      versionNumber: 1,
      parentVersionId: null,
      status: 'acknowledged_manual',
      createdAt: '2026-12-28T10:00:00.000Z',
      digest: 'abc123',
      evidenceRefs: [],
      acknowledgedAt: '2026-12-28T10:05:00.000Z',
      terms: {
        title: 'Video edits',
        scope: ['Edit 3 clips'],
        exclusions: [],
        dependencies: [],
        deliveryCriteria: 'MP4 files delivered',
        revisionAllowance: '2',
        priceAmount: '500',
        priceCurrency: 'USD',
        reviewPeriod: '48 hours',
        proposedDeadline: '5 May',
        timezone: 'UTC',
        cancellationTerms: '',
        reviewer: '',
        disputeTerms: '',
        paymentMode: 'external',
      },
    })
    const text = JSON.stringify(shared)
    const imported = parseImportedFileText(text, text.length)
    expect(imported.kind).toBe('agreement')
    if (imported.kind === 'agreement') {
      expect(imported.agreement.status).toBe('proposed')
      expect(imported.agreement.acknowledgedAt).toBeNull()
    }
  })

  it('allows only credential-free HTTPS URLs for delivery previews', () => {
    expect(validateSafeExternalUrl('https://preview.example.com/v1').ok).toBe(true)
    expect(validateSafeExternalUrl('javascript:alert(1)').ok).toBe(false)
    expect(validateSafeExternalUrl('file:///etc/passwd').ok).toBe(false)
    expect(validateSafeExternalUrl('data:text/html,hi').ok).toBe(false)
    expect(validateSafeExternalUrl('https://user:pass@example.com').ok).toBe(false)
  })

  it('rejects a private review containing a non-HTTPS delivery link', () => {
    const session = createSessionFromResult(analyzeRequest('Edit 3 clips.', 'pasted', 1))
    session.deliveryAttempts.push({
      id: 'delivery-1', agreementVersionId: 'agreement-1', attemptNumber: 1, checkIds: [],
      previewUrl: 'http://preview.example.com/v1', reviewSteps: '', notes: '', outcome: 'submitted',
      externalPaymentNote: null, createdAt: '2026-12-28T10:00:00.000Z',
    })
    const text = JSON.stringify({
      kind: 'scopehinge-private-review', schemaVersion: 1,
      createdAt: '2026-12-28T10:00:00.000Z', data: session,
    })
    expect(parseImportedFileText(text, text.length)).toMatchObject({ kind: 'error', error: expect.stringContaining('HTTPS') })
  })
})

describe('Stellar Testnet USDC settlement guards', () => {
  it('parses decimal test USDC without floating point and enforces ceiling', () => {
    const ok = parseTestUsdcAmount('600')
    expect(ok.ok && ok.subunits).toBe(6_000_000_000n)

    const frac = parseTestUsdcAmount('12.3456789')
    expect(frac.ok && frac.subunits).toBe(123_456_789n)

    expect(parseTestUsdcAmount('0').ok).toBe(false)
    expect(parseTestUsdcAmount('-10').ok).toBe(false)
    expect(parseTestUsdcAmount('1e5').ok).toBe(false)
    expect(parseTestUsdcAmount('1.12345678').ok).toBe(false)
    expect(parseTestUsdcAmount('1000.0000001').ok).toBe(false)
  })

  it('keeps funding disabled without explicit verified contract config', () => {
    expect(inspectEscrowConfig({}).enabled).toBe(false)
    expect(inspectEscrowConfig({ enabled: 'true', contractId: 'invalid' }).enabled).toBe(false)
    expect(inspectEscrowConfig({ enabled: 'true', contractId: `C${'A'.repeat(55)}` }).enabled).toBe(false)
  })

  it('validates resolver splits sum exactly to principal', () => {
    expect(validateResolverSplit(100n, 40n, 60n).ok).toBe(true)
    expect(validateResolverSplit(100n, 40n, 50n).ok).toBe(false)
    expect(validateResolverSplit(100n, -10n, 110n).ok).toBe(false)
  })
})
