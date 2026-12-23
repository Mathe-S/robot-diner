import type { Wearing } from '../cast/wearing.ts'
import type { SceneState } from '../timeline.ts'

/** Everything an actor may look at while drawing one picture. */
export type Frame = {
  scene: SceneState
  /** Diner time. All movement that means something follows from this and the scene. */
  t: number
  /** Real time in seconds, for breathing, blinking and weather only. */
  wall: number
  dt: number
  /** Less motion was asked for. */
  calm: boolean
  /** 0 is dark, 1 is all lamps on. */
  lit: number
  /** Milliseconds since the lights went out, or null. */
  dark: number | null
  /** The number of the day in the campaign, when there is one. */
  day: number | null
  /** Shop items by slot. */
  wearing: Wearing
}
