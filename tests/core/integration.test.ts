import { projectSession } from '../../src/core/project.ts'
import { describe, expect, it } from 'vitest'
import { changeBaseline, checkChange } from '../../src/core/changes.ts'
import { draftTerms } from '../../src/core/snapshot.ts'
import type { Session } from '../../src/core/types.ts'
import { analyzeRequest, createSessionFromResult } from '../../src/core/verify.ts'
import { selectReadiness } from '../../src/state/selectors.ts'

const session = createSessionFromResult(analyzeRequest('Build a website for our pottery studio. Budget up to ₹18,000 if approved.'))

const approve = (base: Session, deliveryCriteria: string): Session => {
  const terms = draftTerms({ ...base, drafts: { agreement: { first: { deliveryCriteria } } } })
  return {
    ...base,
    agreementVersions: [
      { id: 'v1', versionNumber: 1, createdAt: 'now', status: 'proposed', terms, parentVersionId: null },
    ] as Session['agreementVersions'],
    proposalResponses: [{ id: 'r', versionId: 'v1', roomId: 'x', decision: 'agrees', reason: '', respondedAt: 'now' }],
  }
}

describe('snapshot integration', () => {
  const approved = approve(session, 'Every page loads on a phone.')
  const items = approved.agreementVersions[0]?.terms.items ?? []

  it('keeps the budget condition', () => {
    expect(items.find((i) => i.kind === 'budget')?.text).toMatch(/up to ₹18,000.*if approved/i)
  })

  it('keeps the budget condition in the owner brief', () => {
    expect(projectSession(approved).briefText).toMatch(/up to ₹18,000 if approved/i)
  })

  it('does not call filled acceptance criteria unconfirmed', () => {
    expect(items.map((i) => i.text)).not.toContain('Acceptance criteria: To be confirmed')
  })

  it('blocks ready to start while the approved scope has open items', () => {
    const readiness = selectReadiness(approved)
    expect(readiness.readyToStart).toBe(false)
    expect(readiness.blockersStart.join(' ')).toMatch(/Open in version 1/)
  })

  it('compares a new amount with the recorded budget', () => {
    const found = checkChange('The budget is now ₹30,000.', changeBaseline(approved))
    expect(found.find((i) => i.status === 'commercial')?.previous).toMatch(/18,000/)
  })
})
