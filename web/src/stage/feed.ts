import type { Timed } from '../../../shared/types.ts'

/**
 * What the stage draws from. Live days, mini-games and replays all look the
 * same to it: a list of events, and the current moment.
 */
export type Feed = {
  /** Sorted by time. A live feed grows, a replay is complete from the start. */
  readonly events: readonly Timed[]
  /** Diner time in milliseconds. May stand still, run fast, or jump back in a replay. */
  now(): number
}
