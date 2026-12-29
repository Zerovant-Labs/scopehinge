import { expect, test } from '@playwright/test'

test('AI suggestions send without a popup and feed client questions', async ({ page }) => {
  await page.route('**/api/capabilities', (route) => route.fulfill({ json: { aiEnabled: true, model: 'openai/gpt-oss-20b' } }))
  await page.route('**/api/review', async (route) => {
    const body = route.request().postDataJSON() as { requestId: string; revision: number; context: { openQuestions: string[] } }
    expect(body.context.openQuestions.length).toBeGreaterThan(0)
    await route.fulfill({
      json: {
        requestId: body.requestId,
        revision: body.revision,
        candidates: [],
        insights: [{ question: 'Who updates the menu after launch?', whyItMatters: 'Unowned updates become free work.', suggestedResolution: 'Client edits it.', proposalWording: 'Proposed: you update the menu.' }],
      },
    })
  })
  await page.goto('/')
  await page.getByLabel('Client request').fill('Our bakery needs a website with a menu.')
  await page.getByRole('button', { name: 'Review request' }).click()
  await page.getByRole('button', { name: 'Get AI suggestions' }).click()
  const popup = page.getByRole('dialog', { name: 'AI suggestions' })
  await popup.getByRole('button', { name: 'Add to client questions' }).click()
  await expect(popup.getByRole('button', { name: 'Added to questions ✓' })).toBeDisabled()
  await popup.getByRole('link', { name: 'View client questions' }).click()
  await expect(popup).toBeHidden()
  await expect(page.getByText('Who updates the menu after launch?').or(page.locator('textarea, input').filter({ hasText: 'Who updates the menu' })).first()).toBeVisible()
})
