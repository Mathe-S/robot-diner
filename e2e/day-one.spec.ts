import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const answer = readFileSync(new URL('../campaign/01-lights-out/answer/bolt.ts', import.meta.url), 'utf8')
const errors: string[] = []
test.beforeEach(({ page }) => {
  errors.length = 0
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('Failed to load resource')) errors.push(message.text()) })
})
test.afterEach(() => expect(errors).toEqual([]))

/** Fast forward, as nobody wants to watch a test at normal speed. */
async function playDay(page: Page) {
  await page.getByRole('button', { name: 'Open the diner' }).click()
  await page.waitForURL('**/day/1/live')
  await page.getByRole('button', { name: '2x' }).click()
  await page.waitForURL('**/receipt/**', { timeout: 60_000 })
}
async function write(page: Page, code: string) {
  await page.evaluate(async (text) => {
    const { files } = (await (await fetch('/api/day/1/files')).json()) as { files: { code: string }[] }
    await fetch('/api/day/1/files/bolt.ts', { method: 'PUT', body: JSON.stringify({ code: text, base: files[0]!.code }) })
  }, code)
}

test('from the map to a lost day, its replay, and three stars', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: /Day 1: The lights go out. 0 of 3 stars/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Day 2:/ })).toHaveCount(0)
  await page.getByRole('link', { name: 'Read the morning paper' }).click()
  await expect(page.getByRole('heading', { name: 'Storm to hit old fuse box' })).toBeVisible()
  await page.getByRole('link', { name: 'Skip to the workshop' }).click()

  await playDay(page)
  await expect(page.getByText('Where it first went wrong')).toBeVisible()
  await page.getByRole('link', { name: 'Watch that moment' }).click()
  await expect(page.getByRole('heading', { name: 'What Mastra has saved' })).toBeVisible()
  await expect(page.getByText(/cook-everything: running/)).toBeVisible()
  await page.getByRole('slider', { name: 'Moment of the day' }).press('End')
  await expect(page.getByText('cook-everything: success')).toBeVisible()

  await write(page, answer)
  await page.goto('/day/1/workshop')
  await playDay(page)
  await expect(page.getByRole('heading', { name: 'A perfect day' })).toBeVisible()
  await expect(page.getByText('Now a customer calls')).toBeVisible()
  await page.getByRole('link', { name: 'Open the recipe book' }).click()
  await expect(page.getByText('sendPlate(inputData')).toBeVisible()
  await page.goto('/')
  await expect(page.getByRole('link', { name: /^Day 2:/ })).toBeVisible()
})

test('the test kitchen, step by step', async ({ page }) => {
  await page.goto('/day/1/workshop')
  await page.getByRole('tab', { name: 'Test kitchen' }).click()
  await page.getByText('4x speed').click()
  await page.getByRole('button', { name: 'Step by step' }).click()
  for (const tool of ['chop', 'fry', 'serve']) {
    await expect(page.getByText(`Next: ${tool}`)).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Let it happen' }).click()
  }
  await expect(page.getByText('That works')).toBeVisible()
  await page.getByRole('button', { name: 'Run them' }).click()
  await expect(page.getByText('a quiet order gets one plate')).toBeVisible({ timeout: 30_000 })
})

test('the mini-game, by keyboard', async ({ page }) => {
  await page.goto('/day/1/hand')
  await page.getByRole('button', { name: 'Start cooking' }).press('Enter')
  await page.keyboard.press('q')
  await expect(page.getByRole('button', { name: /Stamped/ }).first()).toBeVisible()
  await page.keyboard.press('1')
  await expect(page.getByRole('button', { name: /Chopping/ })).toBeVisible()
  await page.getByRole('link', { name: 'Skip' }).click()
  await expect(page).toHaveURL(/workshop/)
})

test('console.log shows up in the test kitchen, on the day and in the replay', async ({ page }) => {
  await page.goto('/')
  await write(page, answer.replace('await sendPlate(', "console.log('plate for', inputData.dish)\n    await sendPlate("))
  await page.goto('/day/1/workshop')
  await page.getByRole('tab', { name: 'Test kitchen' }).click()
  await page.getByText('4x speed').click()
  await page.getByRole('button', { name: 'Run the test' }).click()
  await expect(page.getByText('plate for pancakes', { exact: true })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: /^Show bolt.ts, line/ }).click()
  await expect(page.locator('.monaco-editor .view-lines')).toContainText('plate for')
  await expect(page.getByText('That works')).toBeVisible({ timeout: 20_000 })

  await page.getByRole('button', { name: 'Open the diner' }).click()
  await page.waitForURL('**/day/1/live')
  await page.getByRole('button', { name: '2x' }).click()
  await page.getByRole('button', { name: /^Logs/ }).click()
  await expect(page.getByLabel('Logs from your code').getByText(/^plate for/).first()).toBeVisible({ timeout: 20_000 })
  await page.waitForURL('**/receipt/**', { timeout: 60_000 })
  await page.goto(page.url().replace('receipt', 'replay'))
  await page.getByRole('slider', { name: 'Moment of the day' }).press('End')
  await expect(page.getByText(/^plate for/).first()).toBeVisible()
})
