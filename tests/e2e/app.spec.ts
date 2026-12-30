import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('home renders cleanly, analyzes salon example, supports review edits, brief, questions and clarify', async ({ page, baseURL }, testInfo) => {
  const externalRequests: string[] = []
  const requestsWithBodies: string[] = []
  page.on('request', (req) => {
    const url = req.url()
    if (!url.startsWith(baseURL ?? '') && !url.startsWith('data:') && !url.startsWith('blob:')) {
      externalRequests.push(url)
    }
    if (req.postData() !== null) requestsWithBodies.push(url)
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'What needs to be clear before you quote?' })).toBeVisible()

  if (testInfo.project.name === 'chromium') {
    await page.screenshot({ path: 'test-results/home-desktop-1440.png', fullPage: true })
  }

  await page.getByRole('button', { name: 'Salon website' }).click()
  await page.getByRole('button', { name: 'Review request' }).click()

  await expect(page).toHaveURL(/\/review$/)
  await expect(page.getByRole('heading', { name: 'Salon website' })).toBeVisible()
  await expect(page.getByText('Ask the client')).toBeVisible()

  await page.waitForTimeout(900)
  const a11y = await new AxeBuilder({ page }).analyze()
  expect(a11y.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([])

  const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  expect(hasOverflow).toBe(false)

  if (testInfo.project.name === 'chromium') {
    await page.screenshot({ path: 'test-results/review-desktop-1440.png', fullPage: true })
  } else {
    await page.screenshot({ path: 'test-results/review-mobile-390.png', fullPage: true })
    await page.getByRole('button', { name: 'Expand original request' }).click()
    await expect(page.getByRole('button', { name: 'Collapse original request' })).toHaveAttribute('aria-expanded', 'true')
    await page.getByRole('button', { name: 'Collapse original request' }).click()
    await expect(page.getByRole('button', { name: 'Expand original request' })).toHaveAttribute('aria-expanded', 'false')
  }

  await page.getByRole('link', { name: 'Try scenario' }).first().click()
  await expect(page).toHaveURL(/\/clarify/)
  await expect(page.getByText('Preview for client')).toBeVisible()

  if (testInfo.project.name === 'chromium') {
    await page.screenshot({ path: 'test-results/clarify-desktop-1440.png', fullPage: true })
  }

  await page.getByRole('link', { name: /Brief/ }).first().click()
  await expect(page).toHaveURL(/\/brief$/)
  await expect(page.getByRole('heading', { name: 'Brief & checklist' })).toBeVisible()
  if (testInfo.project.name === 'chromium') {
    await page.screenshot({ path: 'test-results/brief-desktop-1440.png', fullPage: true })
  }

  await page.getByRole('link', { name: /Questions/i }).first().click()
  await expect(page).toHaveURL(/\/questions$/)
  await expect(page.getByRole('heading', { name: 'Client questions' })).toBeVisible()

  expect(externalRequests).toEqual([])
  expect(requestsWithBodies).toEqual([])
})

test('unknown one-sentence request works without credentials and shows validation on blank', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Review request' }).click()
  await expect(page.getByRole('alert')).toBeVisible()

  await page.getByLabel('Client request').fill('Redesign our clinic landing page by 10 June. We will supply doctor bios.')
  await page.getByRole('button', { name: 'Review request' }).click()
  await expect(page).toHaveURL(/\/review$/)
  await expect(page.getByText('Client supplies doctor bios').first()).toBeVisible()
})

test('brief, questions, agreement, delivery and privacy direct routes render cleanly', async ({ page }) => {
  for (const route of ['/create', '/demo', '/review', '/brief', '/questions', '/agreement', '/delivery', '/privacy', '/escrow', '/unknown-route']) {
    await page.goto(route)
    await expect(page.getByRole('heading').first()).toBeVisible()
  }
})

test('reduced motion renders cleanly across core flows without overflow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Video exports' }).click()
  await page.getByRole('button', { name: 'Review request' }).click()
  await expect(page).toHaveURL(/\/review$/)
  await expect(page.getByText('Ask the client')).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  expect(overflow).toBe(false)
})

test('shared agreement round-trips to a fresh tab and invalid or cancelled imports preserve it', async ({ page, context }) => {
  await page.goto('/')
  await page.getByLabel('Client request').fill('Edit 3 clips. We need square and vertical exports for every clip. We will supply footage. No captions. First cut by 5 May.')
  await page.getByRole('button', { name: 'Review request' }).click()
  await page.getByRole('link', { name: /Brief/ }).click()
  await page.getByRole('link', { name: 'Prepare agreement' }).click()
  await page.getByLabel('Observable delivery criteria').fill('Each clip opens and plays to the end.')
  await page.getByRole('button', { name: 'Create immutable snapshot' }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Share agreement', exact: true }).click()
  const download = await downloadPromise
  const path = await download.path()
  if (!path) throw new Error('Expected a downloaded agreement file')

  const recipient = await context.newPage()
  await recipient.goto('/agreement')
  await recipient.locator('input[type=file]').setInputFiles(path)
  const preview = recipient.getByRole('dialog', { name: 'Import ScopeHinge file?' })
  await expect(preview).toContainText('Video edits')
  await preview.getByRole('button', { name: 'Import file' }).click()
  await expect(recipient.getByText('Version 1 · Video edits')).toBeVisible()
  await recipient.getByRole('button', { name: 'Preview share JSON' }).click()
  await expect(recipient.locator('pre')).toContainText('Each clip opens and plays to the end.')
  await expect(recipient.locator('pre')).toContainText('Edit 3 clips')

  await recipient.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{') })
  await expect(recipient.getByText('Invalid JSON file.', { exact: false })).toBeVisible()
  await recipient.locator('input[type=file]').setInputFiles(path)
  await preview.getByRole('button', { name: 'Cancel' }).click()
  await expect(recipient.getByText('Version 1 · Video edits')).toBeVisible()
  await recipient.getByRole('link', { name: 'Delivery log' }).click()
  await expect(recipient.getByRole('heading', { name: 'Delivery & review log' })).toBeVisible()
  await expect(recipient.getByText('Each clip opens and plays to the end.')).toBeVisible()
  await recipient.getByLabel('How to inspect / reproduce').fill('Open each clip and watch it through.')
  await recipient.getByRole('button', { name: 'Log attempt #1' }).click()
  await expect(recipient.getByText('Attempt #1', { exact: true })).toBeVisible()
  await expect(recipient.getByRole('button', { name: 'Log attempt #2' })).toBeVisible()
})

test('copies the brief, checklist and questions, and offers manual copy when denied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await page.getByLabel('Client request').fill('Build a website for our astronomy club.')
  await page.getByRole('button', { name: 'Review request' }).click()
  await page.getByRole('button', { name: 'Copy brief' }).click()
  await expect(page.getByText('Copy brief copied to clipboard.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/website/i)
  await page.getByRole('link', { name: /Brief/ }).click()
  await page.getByRole('button', { name: 'Copy checklist' }).click()
  await expect(page.getByText('Copy checklist copied to clipboard.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('[ ]')
  await page.getByRole('link', { name: /Questions/i }).click()
  await page.getByRole('button', { name: 'Copy message' }).click()
  await expect(page.getByText('Copy message copied to clipboard.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Thanks for the details.')

  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'))
  })
  await page.getByRole('button', { name: /^(Copied|Copy message)$/ }).click()
  const fallback = page.getByRole('dialog', { name: 'Manual copy required' })
  await expect(fallback.getByLabel('Text to copy manually')).toHaveValue(/Thanks for the details/)
  await page.keyboard.press('Escape')
  await expect(fallback).toHaveCount(0)
})
