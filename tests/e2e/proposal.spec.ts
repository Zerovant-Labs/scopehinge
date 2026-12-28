import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const REQUEST = 'Translate 12 help articles into Hindi by 15 March 2027. I will provide the originals. No machine translation.'

async function prepare(page: Page) {
  await page.goto('/')
  await page.getByRole('textbox').first().fill(REQUEST)
  await page.getByRole('button', { name: 'Review request' }).click()
  await page.getByRole('link', { name: /Brief/ }).click()
  await page.getByRole('link', { name: 'Prepare agreement' }).click()
}

async function share(page: Page, version: number) {
  await page.getByRole('button', { name: 'Preview client proposal' }).click()
  await page.getByLabel('Save this project and its link key on this device').check()
  await page.getByRole('button', { name: 'Create client link' }).click()
  return page.getByLabel(`Client link for version ${version}`).inputValue()
}

test('terms survive navigation and blank delivery is refused', async ({ page }) => {
  await prepare(page)
  await page.getByLabel('Observable delivery criteria').fill('Each article reads correctly in Hindi.')
  await page.getByRole('link', { name: /Brief/ }).click()
  await page.getByRole('link', { name: 'Prepare agreement' }).click()
  await expect(page.getByLabel('Observable delivery criteria')).toHaveValue('Each article reads correctly in Hindi.')
  await page.getByRole('button', { name: 'Create immutable snapshot' }).click()
  await page.getByRole('link', { name: 'Delivery log' }).click()
  await page.getByRole('button', { name: 'Log attempt #1' }).click()
  await expect(page.getByRole('alert')).toContainText('inspection steps')
  await page.getByLabel('How to inspect / reproduce').fill('Open each article and compare headings.')
  await page.getByRole('button', { name: 'Log attempt #1' }).click()
  await expect(page.getByText('Attempt #1', { exact: true })).toBeVisible()
})

test('client requests changes on v1 and v2 needs a fresh response', async ({ page, browser }) => {
  await prepare(page)
  await page.getByLabel('Observable delivery criteria').fill('Each article reads correctly in Hindi.')
  await page.getByRole('button', { name: 'Create immutable snapshot' }).click()
  const url = await share(page, 1)

  const guest = await (await browser.newContext()).newPage()
  await guest.goto(url)
  await expect(guest.getByText('Proposal version 1', { exact: false })).toBeVisible()
  await expect(guest.getByText(REQUEST)).toHaveCount(0)
  await guest.getByLabel('Request changes').check()
  await guest.getByRole('button', { name: 'Send response' }).click()
  await expect(guest.getByRole('alert')).toContainText('what needs to change')
  await guest.getByLabel('What needs to change?').fill('Add a glossary.')
  await guest.getByRole('button', { name: 'Send response' }).click()
  await expect(guest.getByText('Your response was received.')).toBeVisible()
  await guest.reload()
  await expect(guest.getByText('A response has been received.')).toBeVisible()

  await page.getByRole('button', { name: 'Check replies' }).click()
  await expect(page.getByText('Received by link: Requests changes')).toBeVisible()
  await page.getByLabel('Observable delivery criteria').fill('Each article and the glossary read correctly.')
  await page.getByRole('button', { name: 'Create immutable snapshot' }).click()
  await expect(page.getByText('No client agreement received for version 2.', { exact: false })).toBeVisible()

  const second = await share(page, 2)
  await guest.goto(second)
  await guest.getByLabel('Agrees with this scope').check()
  await guest.getByRole('button', { name: 'Send response' }).click()
  await expect(guest.getByText('Your response was received.')).toBeVisible()
  await page.getByRole('button', { name: 'Check replies' }).click()
  await expect(page.getByText('Received by link: Agrees with this scope')).toBeVisible()
  await expect(page.getByText('Received by link: Requests changes')).toBeVisible()
  await expect(page.getByText('No client agreement received', { exact: false })).toHaveCount(0)
})
