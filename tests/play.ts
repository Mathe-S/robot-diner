/** Plays a day with a folder of code, as fast as the day allows. */
import { fileURLToPath } from 'node:url'
import type { Variant } from '../shared/types.ts'
import type { Day } from '../server/engine/day.ts'
import { startRun } from '../server/engine/run.ts'

export const folder = (day: Day, name: string) => fileURLToPath(new URL(`../campaign/${day.info.slug}/${name}`, import.meta.url))

export async function play(day: Day, name: string, variant: Variant, speed = day.test.speed) {
  const { recording, tickets } = await startRun({ day, scenario: variant, variant: variant.id, mode: 'day', dir: folder(day, name), speed }).done
  return { recording, tickets, report: recording.report }
}

/** The fastest speed a player can choose. */
const PLAYER_SPEED = 2
/**
 * Plays the answer. Tests run faster than any player can, so on a busy computer real work eats the guests' patience.
 * A miss is played once more at a speed that players do have, because there the answer must always win.
 */
export async function playAnswer(day: Day, variant: Variant) {
  const fast = await play(day, 'answer', variant)
  if (fast.report.goals?.every(Boolean) || day.test.speed <= PLAYER_SPEED) return fast
  console.warn(`Day ${day.info.id}, variant ${variant.id}: ${JSON.stringify(fast.report.goals)} at ${day.test.speed}x, playing again at ${PLAYER_SPEED}x`)
  return play(day, 'answer', variant, PLAYER_SPEED)
}
