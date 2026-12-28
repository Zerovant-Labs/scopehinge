import { expect, test } from '@playwright/test'

test('a saved project survives refresh and can be resumed, edited brief included', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Saved on this device' })).toHaveCount(0)
  await page.getByLabel('Client request').fill('Make a portfolio website with a gallery. No blog.')
  await page.getByRole('button', { name: 'Review request' }).click()
  await page.getByRole('button', { name: 'Save on this device' }).click()
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: /Brief/ }).first().click()
  await page.getByLabel('Editable brief').fill('My own wording of the brief')
  await expect(page.getByText('Saved on this device', { exact: true })).toBeVisible()

  await page.goto('/')
  await page.getByRole('button', { name: 'Resume' }).click()
  await page.getByRole('link', { name: /Brief/ }).first().click()
  await expect(page.getByLabel('Editable brief')).toHaveValue('My own wording of the brief')
})

test('guest routes show no owner navigation or saved projects', async ({ page }) => {
  for (const path of ['/respond', '/proposal']) {
    await page.goto(path)
    await expect(page.getByRole('navigation')).toHaveCount(0)
    await expect(page.getByText('Saved on this device')).toHaveCount(0)
  }
})
