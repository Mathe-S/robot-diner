/** Where things are in a place. The cast only knows these names, so it can work in any room. */
import type { Vec } from '../kit/math.ts'

export type Spot = { x: number; z: number; yaw: number }
/** The way a guest takes, in and out. */
export type Walk = { arrive: readonly Vec[]; leave: readonly Vec[] }
export type StationLayout = Walk & {
  /** Facing the guest, behind the counter, table or desk. */
  home: Spot
  /** Where things get hot. */
  stove: Spot
  /** Where things are kept: a cold box, drawers with cards, a filing cabinet, crates. */
  pantry: Spot
  burner: (slot: number) => Vec
  /** On the counter, in front of the robot. */
  board: Vec
  /** On the counter, beside the robot. */
  side: Vec
  bell: Vec
  plate: Vec
  pantryHandle: Vec
  /** Where a guest sits, or stands. */
  stool: Vec
  /** The way a waiting guest looks. */
  stoolYaw: number
}
export type Layout = {
  stations: readonly [StationLayout, StationLayout, StationLayout]
  /** How high the working surface is. Poses are made for COUNTER and lowered to this. */
  top: number
  /** What visits: people on seats, people on their feet, or a cart with a file or a dish when the ticket isn't a person. */
  visits: 'sit' | 'stand' | 'carts'
  /** `tickets` is where the first waiting ticket stands and how far the next one is from it, both seen from the chef. */
  chef: { at: Vec; yaw: number; tickets: { first: Vec; step: Vec } }
}

export const COUNTER = 1.5
/** In a row beside the chef, or in front of the paws where there is no room beside. */
export const TICKETS = { beside: { first: [-0.62, 0, 0.42], step: [-0.24, 0, -0.1] }, paws: { first: [-0.05, 0, 0.5], step: [0.2, 0, -0.03] } } as const satisfies Record<string, { first: Vec; step: Vec }>

/** In along one line and out along another, so guests don't bump into each other. `side` is the side of the seat they come from. */
export const lanes = (door: readonly Vec[], laneIn: number, laneOut: number, side: 1 | -1 = 1, floor = 0.05) => ([x, , z]: Vec): Walk => {
  const inside = door.at(-1)!
  const step: Vec = [x + side * 0.25, floor, z + 0.85]
  return {
    arrive: [...door, [inside[0] - side * 0.4, floor, laneIn], [x + side * 1.1, floor, laneIn], step],
    leave: [step, [x + side, floor, laneOut], [inside[0] - side * 0.4, floor, laneOut], ...[...door].reverse()],
  }
}

/** A station at a table of its own, as high as `top`. Hot things happen at the table too. `keeps` is where the drawer or chest is. */
export function tableStation({ x, z, top, seat, stoolYaw, keeps, walk }: { x: number; z: number; top: number; seat: number; stoolYaw: number; keeps: { x: number; z: number; handle: Vec }; walk: (stool: Vec) => Walk }): StationLayout {
  const stool: Vec = [x, seat, z + 3.1]
  return {
    home: { x, z, yaw: 0 },
    stove: { x: x - 0.1, z, yaw: 0.42 },
    pantry: { x: keeps.x, z: keeps.z, yaw: Math.PI },
    burner: (slot) => [x + 0.62 - (slot % 3) * 0.56, top + 0.06 + Math.floor(slot / 3) * 0.24, z + 1.05 + (slot % 3 === 1 ? 0.12 : 0)],
    board: [x - 0.1, top, z + 0.95],
    side: [x + 0.72, top, z + 1.3],
    bell: [x - 0.86, top, z + 1.35],
    plate: [x, top, z + 1.84],
    pantryHandle: keeps.handle,
    stool, stoolYaw,
    ...walk(stool),
  }
}
