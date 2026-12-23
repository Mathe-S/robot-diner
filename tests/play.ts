/** Plays a day with a folder of code, as fast as the day allows. */
import { fileURLToPath } from 'node:url'
import type { Variant } from '../shared/types.ts'
import type { Day } from '../server/engine/day.ts'
import { startRun } from '../server/engine/run.ts'

export const folder = (day: Day, name: string) => fileURLToPath(new URL(`../campaign/${day.info.slug}/${name}`, import.meta.url))

export async function play(day: Day, name: string, variant: Variant) {
  const { recording, tickets } = await startRun({ day, scenario: variant, variant: variant.id, mode: 'day', dir: folder(day, name), speed: day.test.speed }).done
  return { recording, tickets, report: recording.report }
}
