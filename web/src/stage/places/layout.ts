/** Where things are in a place. The cast only knows these names, so it can work in any room. */
import type { Vec } from '../kit/math.ts'

export type Spot = { x: number; z: number; yaw: number }
export type StationLayout = {
  /** Facing the guest, behind the counter. */
  home: Spot
  stove: Spot
  pantry: Spot
  burner: (slot: number) => Vec
  /** On the counter, in front of the robot. */
  board: Vec
  /** On the counter, beside the robot. */
  side: Vec
  bell: Vec
  plate: Vec
  pantryHandle: Vec
  stool: Vec
  /** The way a sitting guest looks. */
  stoolYaw: number
}
export type Layout = {
  stations: readonly [StationLayout, StationLayout, StationLayout]
  chef: { at: Vec; yaw: number }
  /** From out in the rain to the last step inside. */
  door: readonly Vec[]
  /** Guests walk in along one line and out along another. */
  laneIn: number
  laneOut: number
  floor: number
}
