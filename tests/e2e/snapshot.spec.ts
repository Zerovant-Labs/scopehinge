import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function review(page: Page, text: string) {
  await page.goto('/')
  await page.getByRole('textbox').first().fill(text)
  await page.getByRole('button', { name: 'Review request' }).click()
  await expect(page).toHaveURL(/\/review$/)
}

const toAgreement = (page: Page) => page.getByRole('link', { name: /Agreement/ }).first().click()

async function freeze(page: Page, criteria: string) {
  await page.getByLabel('Observable delivery criteria').fill(criteria)
  await page.getByRole('button', { name: 'Create immutable snapshot' }).click()
}

async function share(page: Page, version: number) {
  await page.getByRole('button', { name: 'Preview client proposal' }).last().click()
  await page.getByLabel('Save this project and its link key on this device').check()
  await page.getByRole('button', { name: 'Create client link' }).click()
  return page.getByLabel(`Client link for version ${version}`).inputValue()
}

test('answered page names and exclusion reach owner and guest, and a change needs fresh approval', async ({ page, browser }) => {
  await review(page, 'Build a website for our bakery. No payments. SENTINEL-SOURCE stays private.')
  await page.getByRole('link', { name: /Questions/i }).first().click()
  await page.getByRole('textbox', { name: 'Question 1 text' }).fill('Which pages do you need?')
  await page.getByLabel('Save this project and its link key on this device').check()
  await page.getByRole('button', { name: 'Create client link' }).click()
  const questionUrl = await page.getByRole('textbox', { name: 'Client link 1' }).inputValue()

  const guest = await (await browser.newContext()).newPage()
  const traffic: string[] = []
  guest.on('response', async (res) => {
    if (res.url().includes('/api/')) traffic.push(await res.text())
  })
  await guest.goto(questionUrl)
  await guest.getByRole('textbox').first().fill('Home, Menu and Contact')
  await guest.getByRole('button', { name: 'Send response' }).click()
  await expect(guest.getByRole('heading', { name: 'Your response was sent' })).toBeVisible()

  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  const reply = page.getByTestId('answer-review').filter({ hasText: 'Home, Menu and Contact' })
  await reply.getByRole('button', { name: 'Preview change' }).click({ timeout: 15_000 })
  await reply.getByRole('button', { name: 'Apply' }).click()
  await expect(reply.getByText('Applied', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: /Brief/ }).first().click()
  await page.getByLabel('Private notes (excluded from copies and print)').fill('SENTINEL-NOTE')
  await page.reload()
  await page.goto('/')
  await page.getByRole('button', { name: /^(Open|Resume)/ }).first().click()
  await toAgreement(page)
  await freeze(page, 'All three pages load on a phone.')
  const url = await share(page, 1)
  await guest.goto(url)
  const view = guest.locator('main')
  for (const word of ['Home', 'Menu', 'Contact', 'No payments']) await expect(view).toContainText(word)
  expect(traffic.join('')).not.toContain('SENTINEL')
  await guest.getByLabel('Agrees with this scope').check()
  await guest.getByRole('button', { name: 'Send response' }).click()
  await page.getByRole('button', { name: 'Check replies' }).click()
  await expect(page.getByTestId('gate-approval')).toContainText('Version 1 approved')

  await page.getByRole('link', { name: /Review/ }).first().click()
  await page.getByRole('button', { name: 'Edit project title' }).click()
  await page.getByRole('textbox', { name: 'Project title' }).fill('Bakery site and shop')
  await page.getByRole('textbox', { name: 'Project title' }).press('Enter')
  await toAgreement(page)
  await expect(page.getByTestId('gate-approval')).toContainText('out of date')
  await expect(page.getByTestId('gate-start')).not.toContainText('Ready to start now')
})

test('offline and Windows constraints survive proposal, export and delivery', async ({ page, browser }) => {
  await review(page, 'Create a Python script to reconcile two CSVs and export an Excel file. It must run offline on Windows.')
  await toAgreement(page)
  await freeze(page, 'The script produces the Excel file.')
  await page.getByRole('button', { name: 'Preview share JSON' }).click()
  const exported = await page.getByTestId('share-json').innerText()
  expect(exported).toContain('offline on Windows')
  const url = await share(page, 1)
  const guest = await (await browser.newContext()).newPage()
  await guest.goto(url)
  await expect(guest.locator('main')).toContainText('offline on Windows')
  await page.getByRole('link', { name: 'Delivery log' }).click()
  await expect(page.getByRole('checkbox', { name: /offline on Windows/ })).toBeVisible()
})

test('an edited brief must be reconciled before freezing and is never reverted', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await review(page, 'Translate 12 help articles into Hindi by 15 March 2027. I will provide the originals. No machine translation.')
  await page.getByRole('link', { name: /Brief/ }).first().click()
  const editor = page.locator('#brief-output-editor')
  await editor.fill((await editor.inputValue()).replaceAll('12 help articles', '10 help articles'))
  await page.getByRole('button', { name: 'Copy brief' }).click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('10 help articles')
  await toAgreement(page)
  const gate = page.getByTestId('reconcile')
  await expect(gate).toContainText('10 help articles')
  await expect(gate).toContainText('12 help articles')
  await expect(page.getByRole('button', { name: 'Create immutable snapshot' })).toBeDisabled()
  await gate.getByRole('button', { name: 'Use reviewed scope, keep my draft' }).click()
  await expect(page.getByRole('button', { name: 'Create immutable snapshot' })).toBeEnabled()
  await page.getByRole('link', { name: /Brief/ }).first().click()
  await expect(editor).toHaveValue(/10 help articles/)
})
