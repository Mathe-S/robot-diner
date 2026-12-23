/** Where things live. DINER_SANDBOX gives tests and experiments their own player folder. */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/[/\\]$/, '')
const sandbox = process.env.DINER_SANDBOX
if (sandbox && !/^[\w-]+$/.test(sandbox)) throw new Error('DINER_SANDBOX may only contain letters, digits, - and _.')

const HOME = sandbox ? join(ROOT, '.sandbox', sandbox) : ROOT
export const DAYS_DIR = join(HOME, 'days')
/** Where earned cards go. */
export const BOOK_DIR = join(HOME, 'book')
export const DATA_DIR = sandbox ? join(HOME, 'data') : join(ROOT, '.data')
/** The first version's folder. A sandbox starts without it. */
export const NIGHTS_DIR = sandbox ? null : join(ROOT, 'nights')

mkdirSync(DAYS_DIR, { recursive: true })
mkdirSync(DATA_DIR, { recursive: true })
mkdirSync(BOOK_DIR, { recursive: true })
if (sandbox && !existsSync(join(DAYS_DIR, 'tsconfig.json'))) {
  writeFileSync(join(DAYS_DIR, 'tsconfig.json'), JSON.stringify({ extends: '../../../tsconfig.json', include: ['**/*.ts'] }, null, 2))
}
