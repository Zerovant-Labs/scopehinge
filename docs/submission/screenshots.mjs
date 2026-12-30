import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const base = process.env.BASE_URL ?? 'http://localhost:5173'
const prefix = process.env.PREFIX ?? ''
const out = fileURLToPath(new URL('./img/', import.meta.url))
mkdirSync(out, { recursive: true })

const REQUEST =
  'Build a modern website for our bakery. We will supply photos. No payments. Budget up to ₹40,000 if approved. Launch ASAP.'
const CHANGE = 'Make it 5 pages and add online payments.'

const browser = await chromium.launch()
const desktop = { viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' }
const phone = { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', deviceScaleFactor: 2 }
const page = await (await browser.newContext(desktop)).newPage()
const guest = async (options) => (await browser.newContext(options)).newPage()
const nav = (name) => page.getByRole('link', { name }).first().click()
const shot = async (target, name, locator) => {
  await target.waitForTimeout(700)
  await (locator ?? target).screenshot({ path: `${out}${prefix}${name}.png`, animations: 'disabled' })
}

await page.goto(base)
await page.locator('#client-request-input').fill(REQUEST)
await page.getByRole('button', { name: 'Review request' }).click()
await page.waitForURL(/review/)
await shot(page, 'review')

await nav(/Questions/)
await page.getByLabel('Save this project and its link key on this device').check()
await page.getByRole('button', { name: 'Create client link' }).click()
const questionUrl = await page.getByRole('textbox', { name: 'Client link 1' }).inputValue()
await shot(page, 'questions')

const answering = await guest(phone)
await answering.goto(questionUrl)
await answering.getByRole('textbox').first().fill('Home, Menu and Contact')
await shot(answering, 'guest-answer')
await answering.getByRole('button', { name: 'Send response' }).click()
await answering.getByRole('heading', { name: 'Your response was sent' }).waitFor()
await page.evaluate(() => window.dispatchEvent(new Event('focus')))
const reply = page.getByTestId('answer-review').filter({ hasText: 'Home, Menu and Contact' })
await reply.getByRole('button', { name: 'Preview change' }).click({ timeout: 20000 })
await shot(page, 'apply', reply)
await reply.getByRole('button', { name: 'Apply' }).click()

await nav(/Brief/)
await shot(page, 'brief')

await nav(/Agreement/)
await page.getByLabel('Observable delivery criteria').fill('Home, Menu and Contact open on a phone and show the supplied photos.')
await page.getByRole('button', { name: 'Create immutable snapshot' }).click()
await page.getByRole('button', { name: 'Preview client proposal' }).last().click()
await page.getByLabel('Save this project and its link key on this device').check()
await page.getByRole('button', { name: 'Create client link' }).click()
const proposalUrl = await page.getByLabel('Client link for version 1').inputValue()

const approving = await guest({ viewport: { width: 620, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 2 })
await approving.goto(proposalUrl)
await approving.getByRole('button', { name: 'Send response' }).waitFor()
await shot(approving, 'proposal', approving.locator('section').first())
await approving.getByLabel('Agrees with this scope').check()
await approving.getByRole('button', { name: 'Send response' }).click()
await page.getByRole('button', { name: 'Check replies' }).click()
await page.waitForTimeout(1500)
await page.evaluate(() => window.scrollTo(0, 0))
await shot(page, 'agreement')

await nav(/Delivery/)
await shot(page, 'delivery')

await page.locator('summary', { hasText: /More|Menu/ }).click()
await page.getByRole('link', { name: /change check/i }).first().click()
await page.getByLabel('New client message').fill(CHANGE)
await page.getByRole('button', { name: 'Check against scope' }).click()
await shot(page, 'change', page.getByRole('region', { name: 'Change results' }))

await browser.close()
