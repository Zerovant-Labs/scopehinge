import { describe, expect, it } from 'vitest'
import { analyzeRequest, createSessionFromResult } from '../../src/core/verify.ts'
import { changeBaseline, changeReply, checkChange } from '../../src/core/changes.ts'
import type { AgreementVersion, Session } from '../../src/core/types.ts'

const RAW = 'Write 3 blog posts. Build a 3 page website. Budget $500. Final delivery 25 July. We might add login later. No online payments. We will supply photos.'

const draft = (raw: string) => createSessionFromResult(analyzeRequest(raw))

function version(versionNumber: number, scope: string[], extra: Partial<AgreementVersion> = {}): AgreementVersion {
  return {
    id: `v${versionNumber}`,
    versionNumber,
    parentVersionId: null,
    status: 'proposed',
    createdAt: '2026-12-30T00:00:00.000Z',
    digest: null,
    evidenceRefs: [],
    acknowledgedAt: null,
    terms: {
      title: 'Site',
      scope,
      exclusions: ['No online payments'],
      dependencies: [],
      deliveryCriteria: '',
      revisionAllowance: '',
      priceAmount: '500',
      priceCurrency: 'USD',
      reviewPeriod: '',
      proposedDeadline: '25 July',
      timezone: '',
      cancellationTerms: '',
      reviewer: '',
      disputeTerms: '',
      paymentMode: 'external',
      items: [],
    },
    ...extra,
  }
}

const agrees = (versionId: string, decision: 'agrees' | 'changes' = 'agrees') => ({
  id: `r-${versionId}-${decision}`,
  versionId,
  roomId: 'room',
  decision,
  reason: '',
  respondedAt: '2026-12-30T01:00:00.000Z',
})

const approved: Session = {
  ...draft(RAW),
  agreementVersions: [
    version(1, ['Write 3 blog posts', 'Build a 3 page website'], {
      supportingExcerpts: [
        { id: 'e1', label: 'Later', exact: 'We might add login later' },
        { id: 'e2', label: 'Photos', exact: 'We will supply photos' },
      ],
    }),
  ],
  proposalResponses: [agrees('v1')],
}

const statuses = (message: string, session: Session = approved) =>
  checkChange(message, changeBaseline(session)).map((i) => i.status)

describe('checkChange', () => {
  it.each([
    ['Write 9 blog posts.', 'increased'],
    ['Write 1 blog post.', 'decreased'],
    ['Make it 10 pages.', 'increased'],
    ['The budget is $1,000.', 'commercial'],
    ['Deliver by 15 May.', 'rescheduled'],
    ['Add login now.', 'activated'],
    ['Please add online payments.', 'excluded'],
    ['Write 3 blog posts.', 'covered'],
    ['Write 3 newsletter articles.', 'new'],
    ['Please add a booking calendar.', 'new'],
    ['Remove the photo gallery.', 'review'],
    ['Drop the blog posts.', 'removal'],
    ['Write 3 blog posts in French.', 'review'],
    ['Maybe add a forum later.', 'review'],
    ['You supply the photos.', 'review'],
  ])('%s is %s', (message, status) => {
    expect(statuses(message)).toEqual([status])
  })

  it('splits a mixed message into independent differences', () => {
    const items = checkChange('Make it 9 blog posts, 10 pages, $1,000, by 15 May and add login now', changeBaseline(approved))
    expect(items.map((i) => i.status)).toEqual(['increased', 'increased', 'commercial', 'rescheduled', 'activated'])
    expect(items.every((i) => i.previous)).toBe(true)
    const reply = changeReply(items, changeBaseline(approved))
    expect(reply).not.toMatch(/no change|free of charge|same price/i)
    expect(reply).toContain('time and fee')
  })

  it('treats the same number with a different unit as needing review', () => {
    const session = draft('Edit a 3 minute video.')
    expect(statuses('Edit a 3 second video.', session)).toEqual(['review'])
  })

  it('never says agreed before approval', () => {
    const baseline = changeBaseline(draft(RAW))
    expect(baseline.approved).toBeNull()
    expect(baseline.name).toBe('Current draft')
    expect(statuses('Write 3 blog posts.', draft(RAW))).toEqual(['covered'])
    expect(changeReply(checkChange('Write 3 blog posts.', baseline), baseline)).not.toMatch(/agreed|approved version/i)
  })

  it('keeps the approved version as baseline and names a newer draft', () => {
    const session = { ...approved, agreementVersions: [...approved.agreementVersions, version(2, ['Write 9 blog posts'])] }
    const baseline = changeBaseline(session)
    expect(baseline.approved).toBe(1)
    expect(baseline.note).toContain('Version 2')
    expect(statuses('Write 9 blog posts.', session)).toEqual(['increased'])
  })

  it('does not treat a request for changes as approval', () => {
    const session = { ...approved, proposalResponses: [agrees('v1'), agrees('v1', 'changes')] }
    expect(changeBaseline(session).approved).toBeNull()
  })

  it('does not treat a legacy version without a snapshot as approved', () => {
    const current = version(1, ['Write 3 blog posts'])
    const { items: _items, ...terms } = current.terms
    void _items
    const session = { ...approved, agreementVersions: [{ ...current, terms }] }
    expect(changeBaseline(session).approved).toBeNull()
  })

  it('drafts no reply for chatter', () => {
    const baseline = changeBaseline(approved)
    expect(changeReply(checkChange('Hello, thanks!', baseline), baseline)).toBe('')
  })
})
