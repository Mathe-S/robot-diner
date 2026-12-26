import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

const FILE = fileURLToPath(new URL('../.sandbox/e2e/days/01-lights-out/bolt.ts', import.meta.url))
const starter = readFileSync(new URL('../campaign/01-lights-out/starter/bolt.ts', import.meta.url), 'utf8')
const mod = process.platform === 'darwin' ? 'Meta' : 'Control'

async function open(page: Page) {
  // The server makes the folder on the first request.
  await page.request.get('/api/day/1/files')
  writeFileSync(FILE, starter)
  await page.goto('/day/1/workshop')
  await expect(page.locator('.monaco-editor .view-lines')).toContainText('cookEverything')
  await page.locator('.monaco-editor .view-lines').click()
}
const end = (page: Page) => page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowDown' : 'Control+End')

test('Mastra completes your code, and mistakes are explained in plain words', async ({ page }) => {
  await open(page)
  await end(page)
  await page.keyboard.type('recipe.creat')
  await expect(page.locator('.suggest-widget')).toContainText('createRun', { timeout: 20_000 })
  await page.keyboard.press('Escape')
  await page.keyboard.type('X')
  await expect(page.locator('.squiggly-error').first()).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Open the diner' }).click()
  await expect(page.getByText(/There is no "creatX" here/).first()).toBeVisible({ timeout: 20_000 })
  await expect(page).toHaveURL(/workshop/)
})

test('saving formats the code, and code changed elsewhere is never lost', async ({ page }) => {
  await open(page)
  await end(page)
  await page.keyboard.type('const   mine = "kept";')
  await page.keyboard.press(`${mod}+s`)
  await expect.poll(() => readFileSync(FILE, 'utf8')).toContain("const mine = 'kept'\n")

  // Another editor changes the file while nothing is unsaved: the tab follows when you come back.
  writeFileSync(FILE, readFileSync(FILE, 'utf8') + '// from outside\n')
  const comeBack = () => page.evaluate("dispatchEvent(new Event('focus'))")
  await comeBack()
  await expect(page.locator('.monaco-editor .view-lines')).toContainText('from outside', { timeout: 20_000 })

  // With unsaved text on this side, nothing is overwritten. The player decides.
  await end(page)
  await page.keyboard.type('const typing = 1')
  writeFileSync(FILE, readFileSync(FILE, 'utf8') + '// twice\n')
  await comeBack()
  await page.keyboard.press(`${mod}+s`)
  await expect(page.getByRole('button', { name: /mine/i })).toBeVisible()
  await expect(page.locator('.monaco-editor .view-lines').first()).toContainText('typing')
  expect(readFileSync(FILE, 'utf8')).toContain('// twice')
})

test('saving still works after many saves in one visit', async ({ page }) => {
  await open(page)
  await end(page)
  // A browser refuses a page's saves once too many of them stay open.
  const refused: string[] = []
  page.on('requestfailed', (request) => { if (request.method() === 'PUT') refused.push(request.failure()?.errorText ?? '') })
  for (let i = 0; i < 40; i++) {
    await page.keyboard.type(`// ${i}`)
    await page.keyboard.press('Enter')
    await page.keyboard.press(`${mod}+s`)
    await expect.poll(() => readFileSync(FILE, 'utf8'), { timeout: 5000 }).toContain(`// ${i}\n`)
  }
  await expect(page.getByText('Not saved, trying again')).toHaveCount(0)
  expect(refused).toEqual([])
})
