/** The recipe book: the player's own three-star code, ready to import as #book/01-lights-out. */
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Day } from './engine/day.ts'
import { BOOK_DIR } from './paths.ts'
import { writeSafely } from './store.ts'

const cardFile = (day: Day) => join(BOOK_DIR, `${day.info.slug}.ts`)
const folder = (day: Day) => join(BOOK_DIR, day.info.slug)

export const hasCard = (day: Day) => existsSync(cardFile(day))

export function writeCard(day: Day, code: Record<string, string>) {
  mkdirSync(folder(day), { recursive: true })
  const files = day.info.files.map((f) => f.name).filter((name) => name !== 'checks.ts' && code[name] !== undefined)
  for (const name of files) writeSafely(join(folder(day), name), code[name]!)
  // One door per card, whether the day had one robot or three.
  const main = new Set(day.info.exports.map((e) => e.file))
  writeSafely(cardFile(day), [...main].map((name) => `export * from './${day.info.slug}/${name}'\n`).join(''))
}
export function readCard(day: Day): { name: string; code: string }[] {
  return day.info.files.flatMap(({ name }) => {
    const path = join(folder(day), name)
    return existsSync(path) ? [{ name, code: readFileSync(path, 'utf8') }] : []
  })
}
