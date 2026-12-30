import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const request = 'Make a clinic site with a contact form and a pet photo wall. Do not add a blog.'

async function review(page: Page) {
  await page.goto('/')
  await page.getByLabel('Client request').fill(request)
  await page.getByRole('button', { name: 'Review request' }).click()
  await expect(page).toHaveURL(/\/review$/)
}

test('check the original adds a quoted detail and keeps negative wording', async ({ page }) => {
  await review(page)
  await page.getByText(/^Check the original/).click()
  await page.getByRole('listitem').filter({ hasText: 'Do not add a blog' }).getByRole('button', { name: 'Add detail' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add from the original' })
  await dialog.getByLabel('Sentence').evaluate((el: HTMLTextAreaElement) => {
    const start = el.value.indexOf('blog')
    el.setSelectionRange(start, start + 4)
  })
  await dialog.getByRole('button', { name: 'Add detail' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: /Undo/ }).first()).toBeVisible()
  await expect(page.getByText(/Do not add a blog/).first()).toBeVisible()
})

test('review has no overflow or serious axe violations at narrow and wide widths', async ({ page }) => {
  await review(page)
  for (const width of [320, 390, 430, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
  }
  await page.waitForTimeout(900)
  const a11y = await new AxeBuilder({ page }).analyze()
  expect(a11y.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([])
})

test('dialogs close on Escape and return focus', async ({ page }) => {
  await review(page)
  const opener = page.getByRole('button', { name: 'Add missed detail' })
  await opener.click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Add missed detail' })).toBeHidden()
  await expect(opener).toBeFocused()
})

test('escrow page offers no funding control and navigation does not link to it', async ({ page }) => {
  await review(page)
  await expect(page.locator('a[href="/escrow"]')).toHaveCount(0)
  await page.goto('/escrow')
  await expect(page.getByRole('heading', { name: 'Escrow is research only' })).toBeVisible()
  await expect(page.getByRole('button', { name: /fund|deposit|connect/i })).toHaveCount(0)
})

test('a later client message is checked against the scope', async ({ page }) => {
  await review(page)
  await page.getByRole('link', { name: 'Client asked for more?' }).click()
  await page.getByLabel('New client message').fill('Please add a blog.')
  await page.getByRole('button', { name: 'Check against scope' }).click()
  await expect(page.getByText('Was excluded', { exact: true })).toBeVisible()
  await expect(page.getByText('Compared with: Current draft.')).toBeVisible()
  await page.getByLabel('New client message').fill('Make it 10 pages.')
  await page.getByRole('button', { name: 'Check against scope' }).click()
  await expect(page.getByText('In current draft', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Already agreed', { exact: true })).toHaveCount(0)
  await page.getByLabel('Reply you can edit').fill('My own reply')
  await expect(page.getByLabel('Reply you can edit')).toHaveValue('My own reply')
  await expect(page.getByRole('button', { name: 'Copy reply' })).toBeVisible()
})
