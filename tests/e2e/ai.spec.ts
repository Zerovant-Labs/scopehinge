import { expect, test } from '@playwright/test'
import type { Page, Route } from '@playwright/test'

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

async function reviewWithAi(page: Page, review: (route: Route, body: { requestId: string; revision: number }) => Promise<void>) {
  await page.route('**/api/capabilities', (route) => route.fulfill({ json: { aiEnabled: true, model: 'openai/gpt-oss-20b' } }))
  await page.route('**/api/review', (route) => review(route, route.request().postDataJSON() as { requestId: string; revision: number }))
  await page.goto('/')
  await page.getByLabel('Client request').fill('Our bakery needs a website with a menu.')
  await page.getByRole('button', { name: 'Review request' }).click()
  await page.getByRole('button', { name: 'Get AI suggestions' }).click()
}

const insight = { question: 'Who updates the menu?', whyItMatters: 'w', suggestedResolution: 's', proposalWording: 'p' }

const failures: [string, (route: Route, body: { requestId: string; revision: number }) => Promise<void>, RegExp][] = [
  ['rate limit', (route) => route.fulfill({ status: 429, json: { error: 'x' } }), /Rate limit reached/],
  ['provider error', (route) => route.fulfill({ status: 502, json: { error: 'x' } }), /unavailable right now/],
  ['timeout', (route) => route.fulfill({ status: 504, json: { error: 'x' } }), /unavailable right now/],
  ['malformed body', (route) => route.fulfill({ json: { nonsense: true } }), /failed validation/],
  ['stale revision', (route, body) => route.fulfill({ json: { requestId: body.requestId, revision: body.revision + 1, candidates: [], insights: [insight] } }), /did not match/],
  ['other request', (route, body) => route.fulfill({ json: { requestId: 'req_other', revision: body.revision, candidates: [], insights: [insight] } }), /did not match/],
]

for (const [name, respond, message] of failures) {
  test(`AI ${name} leaves the local review intact`, async ({ page }) => {
    await reviewWithAi(page, respond)
    await expect(page.getByText(message)).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'AI suggestions' })).toBeHidden()
    await expect(page.getByRole('button', { name: /View \d+ suggestion/ })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Scope review' })).toBeVisible()
  })
}

test('AI disabled keeps the review usable and product wording has no demo labels', async ({ page }) => {
  await page.route('**/api/capabilities', (route) => route.fulfill({ json: { aiEnabled: false, model: 'local-only' } }))
  await page.goto('/')
  await page.getByLabel('Client request').fill('Our bakery needs a website with a menu.')
  await page.getByRole('button', { name: 'Review request' }).click()
  await expect(page.getByRole('button', { name: 'Get AI suggestions' })).toBeDisabled()
  await expect(page.getByText('Sends your text to Groq.', { exact: false })).toBeVisible()
  await expect(page.getByText(/premium|free for judges/i)).toHaveCount(0)
  const findings = await page.getByRole('heading', { name: 'Scope review' }).boundingBox()
  const ai = await page.getByRole('heading', { name: /AI suggestions/ }).boundingBox()
  if ((page.viewportSize()?.width ?? 0) < 940) expect(findings?.y ?? Infinity).toBeLessThan(ai?.y ?? 0)
  await page.getByRole('button', { name: 'Copy brief' }).first().click()
})
