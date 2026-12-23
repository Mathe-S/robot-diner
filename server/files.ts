/** The player's code. Created once from the starter, or from the first version of the game, and never overwritten. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FileState } from '../shared/types.ts'
import type { Day } from './engine/day.ts'
import { DAYS_DIR, NIGHTS_DIR, ROOT } from './paths.ts'
import { writeSafely } from './store.ts'

export const dirOf = (day: Day) => join(DAYS_DIR, day.info.slug)
const campaign = (day: Day, folder: 'starter' | 'answer', name: string) => join(ROOT, 'campaign', day.info.slug, folder, name)
const starter = (day: Day, name: string) => readFileSync(campaign(day, 'starter', name), 'utf8')

/** Code from a night of version one, with its imports pointing at the new equipment. */
function fromV1(day: Day): string | null {
  const old = NIGHTS_DIR && join(NIGHTS_DIR, String(day.info.id).padStart(2, '0'), 'recipe.ts')
  if (!old || day.info.week !== 1 || !existsSync(old)) return null
  return convertV1(readFileSync(old, 'utf8'), day.info.slug)
}
export function convertV1(code: string, slug: string) {
  return code
    .replace(/(['"])(?:\.\.\/\.\.\/src\/equipment\.ts|\.\/equipment\.ts)\1/g, `'#diner/${slug}'`)
    .replace(/(['"])\.\.\/\.\.\/src\/brain\.ts\1/g, "'#diner/brain'")
}

export function ensureFiles(day: Day) {
  mkdirSync(dirOf(day), { recursive: true })
  day.info.files.forEach(({ name }, i) => {
    const path = join(dirOf(day), name)
    // 'wx' fails when the file exists, so nothing of the player's is ever replaced here.
    if (!existsSync(path)) writeFileSync(path, (i === 0 ? fromV1(day) : null) ?? starter(day, name), { flag: 'wx' })
  })
}
/** Only the names on the day's own list become part of a path. */
export const knows = (day: Day, name: string) => day.info.files.some((f) => f.name === name)
export const readFile = (day: Day, name: string) => readFileSync(join(dirOf(day), name), 'utf8')
export function readFiles(day: Day): FileState[] {
  ensureFiles(day)
  return day.info.files.map(({ name }) => { const code = readFile(day, name); return { name, code, starter: code === starter(day, name) } })
}
export const readSet = (day: Day, folder: 'starter' | 'answer') => day.info.files.map(({ name }) => ({ name, code: readFileSync(campaign(day, folder, name), 'utf8') }))
/** Saves only if the file still is what the editor thinks it is. */
export function saveFile(day: Day, name: string, code: string, base: string): { ok: true } | { ok: false; code: string } {
  const disk = readFile(day, name)
  if (disk !== base && disk !== code) return { ok: false, code: disk }
  if (disk !== code) writeSafely(join(dirOf(day), name), code)
  return { ok: true }
}
