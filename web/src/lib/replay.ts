import type { Timed } from '../../../shared/types.ts'
import type { Feed } from '../stage/feed.ts'

/** A finished day that can be played, paused and scrubbed. */
export class ReplayFeed implements Feed {
  readonly events: readonly Timed[]
  readonly length: number
  #at = 0
  #speed = 0
  #real = performance.now()
  constructor(events: readonly Timed[], length: number) { this.events = events; this.length = length }
  now() { return Math.min(this.length, Math.max(0, this.#at + (performance.now() - this.#real) * this.#speed)) }
  get speed() { return this.#speed }
  seek(at: number) { this.#at = Math.min(this.length, Math.max(0, at)); this.#real = performance.now() }
  play(speed: number) { this.seek(this.now() >= this.length && speed ? 0 : this.now()); this.#speed = speed }
}
