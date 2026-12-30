import { describe, expect, it } from 'vitest'
import { analyzeRequest, createSessionFromResult } from '../../src/core/verify.ts'
import { approvedVersion, draftTerms, isLegacyVersion, isStaleVersion } from '../../src/core/snapshot.ts'
import type { AgreementVersion, Session } from '../../src/core/types.ts'
import { buildProposalPayload } from '../../src/io/rooms.ts'
import { buildSharedAgreementPayload, parseImportedFileText, serializePrivateReview } from '../../src/io/portable.ts'
import { selectReadiness } from '../../src/state/selectors.ts'

const REQUEST = 'I need a web app that lets teachers upload PDFs. No payments. Budget ₹30,000. Launch by 12 May. Maybe add login later.'

const make = (text: string) => createSessionFromResult(analyzeRequest(text))

function freeze(session: Session, patch: Partial<AgreementVersion> = {}): AgreementVersion {
  return {
    id: 'agr_1',
    versionNumber: 1,
    parentVersionId: null,
    status: 'proposed',
    createdAt: '2026-12-30T10:00:00.000Z',
    digest: null,
    terms: draftTerms({ ...session, drafts: { ...session.drafts, agreement: { first: { deliveryCriteria: 'Upload works.' } } } }),
    evidenceRefs: [],
    acknowledgedAt: null,
    ...patch,
  }
}

const withVersion = (session: Session, version: AgreementVersion): Session => ({
  ...session,
  agreementVersions: [version],
  drafts: { agreement: { [version.id]: { deliveryCriteria: version.terms.deliveryCriteria } } },
})

describe('agreement snapshot', () => {
  it('carries budget, target date and later work apart from fee and deadline, and no private text', () => {
    const base = make(REQUEST)
    const session: Session = {
      ...base,
      privateNotes: 'SENTINEL-NOTE',
      sources: [...base.sources, { id: 'src_reply', revision: 1, origin: 'manualReply', raw: 'SENTINEL-REPLY', createdAt: 'now' }],
    }
    const version = freeze(session)
    const payload = buildProposalPayload(version, [])
    expect(payload.budget?.join()).toContain('30,000')
    expect(payload.budget?.join()).toContain('not an agreed fee')
    expect(payload.targetDates?.join()).toContain('12 May')
    expect(payload.laterWork?.join()).toMatch(/login/i)
    expect(payload.priceAmount).toBe('')
    expect(payload.proposedDeadline).toBe('')
    const shared = JSON.stringify(buildSharedAgreementPayload(version))
    expect(shared + JSON.stringify(payload)).not.toContain('SENTINEL')
  })

  it('refuses oversized content instead of slicing it', () => {
    const version = freeze(make(REQUEST))
    version.terms.scope = Array.from({ length: 101 }, (_, i) => `Item ${i}`)
    expect(() => buildProposalPayload(version, [])).toThrow()
  })

  it('makes a version stale on material change but not when a dependency arrives', () => {
    const base = make('Translate 3 articles. I will provide the originals.')
    const version = freeze(base)
    const session = withVersion(base, version)
    expect(isStaleVersion(session, version)).toBe(false)
    const received = draftTerms(session).dependencies.map((d) => ({ ...d, status: 'received' as const }))
    const after = { ...session, drafts: { agreement: { agr_1: { deliveryCriteria: 'Upload works.', dependencies: received } } } }
    expect(isStaleVersion(after, version)).toBe(false)
    expect(selectReadiness(after).pendingDependencies).toEqual([])
    const changed = { ...after, drafts: { agreement: { agr_1: { deliveryCriteria: 'Upload works.', priceAmount: '500' } } } }
    expect(isStaleVersion(changed, version)).toBe(true)
    const agreed = { ...changed, proposalResponses: [{ id: 'r', versionId: 'agr_1', roomId: 'x', decision: 'agrees' as const, reason: '', respondedAt: 'now' }] }
    expect(selectReadiness(agreed).readyToStart).toBe(false)
    expect(selectReadiness(agreed).approval).toContain('out of date')
    expect(approvedVersion(agreed)?.id).toBe('agr_1')
  })

  it('treats a legacy version as needing review and never imports an approval', () => {
    const base = make('Translate 3 articles.')
    const { items: _items, ...legacyTerms } = freeze(base).terms
    void _items
    const legacy = freeze(base, { terms: legacyTerms, status: 'acknowledged_manual', acknowledgedAt: 'then' })
    expect(isLegacyVersion(legacy)).toBe(true)
    const session = withVersion(base, legacy)
    expect(approvedVersion(session)).toBeNull()
    expect(selectReadiness(session).readyToStart).toBe(false)
    const file = serializePrivateReview(session)
    expect(file.ok).toBe(true)
    if (!file.ok) return
    const imported = parseImportedFileText(file.json, file.json.length)
    expect(imported.kind === 'private' && imported.session.agreementVersions[0]?.status).toBe('proposed')
  })
})
