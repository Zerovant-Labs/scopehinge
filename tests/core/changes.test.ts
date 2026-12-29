import { describe, expect, it } from 'vitest'
import { analyzeRequest } from '../../src/core/verify.ts'
import { changeReply, checkChange } from '../../src/core/changes.ts'

const agreed = analyzeRequest('Build a website with a contact form. No blog.').points

describe('checkChange', () => {
  it('separates covered, excluded and new work', () => {
    const status = (message: string) => checkChange(message, agreed).map((i) => i.status)
    expect(status('Please add a blog.')).toContain('excluded')
    expect(status('Please add a contact form.')).toContain('agreed')
    expect(status('Please add a booking calendar.')).toContain('new')
  })

  it('does not match excluded work to a feature sharing a generic word', () => {
    const salon = analyzeRequest('Build a salon website with online booking. No online payments at launch.').points
    const items = checkChange('Can you also add a blog and online payments?', salon)
    expect(items.find((i) => /payment/i.test(i.label))?.status).toBe('excluded')
    expect(items.find((i) => /blog/i.test(i.label))?.status).toBe('new')
  })

  it('drafts no reply for chatter', () => {
    expect(changeReply(checkChange('Hello!', agreed))).toBe('')
  })
})
