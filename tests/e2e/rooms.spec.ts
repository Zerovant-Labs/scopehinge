import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function createLink(page: Page) {
  await page.goto('/')
  await page.locator('#client-request-input').fill('Build a website for our bakery. No payments. SENTINEL-SOURCE stays private.')
  await page.getByRole('button', { name: 'Review request' }).click()
  await expect(page).toHaveURL(/\/review$/)
  await page.getByRole('link', { name: /Questions/i }).first().click()
  await page.getByRole('textbox', { name: 'Question 1 text' }).fill('Which pages do you need?')
  await page.getByLabel('Save this project and its link key on this device').check()
  await page.getByRole('button', { name: 'Create client link' }).click()
  return page.getByRole('textbox', { name: 'Client link 1' }).inputValue()
}

test('a second browser answers, the owner previews, applies and reopens', async ({ browser, page }) => {
  const url = await createLink(page)
  expect(url).toMatch(/\/respond#[0-9a-f]{32}\.[0-9a-f]{32}$/)

  const guestContext = await browser.newContext()
  const guest = await guestContext.newPage()
  const bodies: string[] = []
  guest.on('response', async (res) => {
    if (res.url().includes('/api/')) bodies.push(await res.text())
  })
  await guest.goto(url)
  await guest.getByRole('button', { name: 'Send response' }).click()
  await expect(guest.getByText('Answer at least one question before sending.')).toBeVisible()
  await guest.getByRole('textbox').first().fill('Home, Menu and Contact')
  await guest.getByRole('button', { name: 'Send response' }).click()
  await expect(guest.getByRole('heading', { name: 'Your response was sent' })).toBeVisible()
  expect(bodies.join('')).not.toContain('SENTINEL-SOURCE')

  await guest.reload()
  await expect(guest.getByRole('heading', { name: 'A response has been received' })).toBeVisible()
  await guestContext.close()

  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  const reply = page.getByTestId('answer-review').filter({ hasText: 'Home, Menu and Contact' })
  await expect(reply).toHaveCount(1, { timeout: 15_000 })
  await reply.getByRole('button', { name: 'Preview change' }).click()
  const destination = reply.getByLabel('Add this answer as')
  if (await destination.isVisible()) {
    await destination.selectOption('deliverable')
    await reply.getByLabel('I checked the excerpt and destination').check()
  }
  await reply.getByRole('button', { name: 'Apply' }).click()
  await expect(reply.getByText('Applied', { exact: true })).toBeVisible()
  await reply.getByRole('button', { name: 'Reopen' }).click()
  await expect(reply.getByText('Reopened', { exact: true })).toBeVisible()
  await expect(reply.getByText('Home, Menu and Contact')).toBeVisible()
})

test('a closed link stops working for the guest', async ({ browser, page }) => {
  const url = await createLink(page)
  await page.getByRole('button', { name: 'Close link' }).click()
  await expect(page.getByRole('textbox', { name: 'Client link 1' })).toHaveCount(0)

  const guestContext = await browser.newContext()
  const guest = await guestContext.newPage()
  await guest.goto(url)
  await expect(guest.getByText('This link is invalid, expired or closed.')).toBeVisible()
  await guest.goto('/respond#nonsense')
  await expect(guest.getByText('This link is incomplete or invalid.', { exact: false })).toBeVisible()
  await guestContext.close()
})
