/** Words that poses and props share: how a robot holds itself, and what a prop may look at. */
import type { Frame } from '../kit/frame.ts'
import type { Kit } from '../kit/kit.ts'
import type { Vec } from '../kit/math.ts'
import type { Spot, StationLayout } from '../places/layout.ts'
import type { Task } from '../timeline.ts'
import type { Hands } from './robot.ts'

export type Pose = {
  x: number; z: number; yaw: number
  /** Body: up and down, forward, sideways. */
  lift: number; lean: number; roll: number
  headYaw: number; headPitch: number; headRoll: number
  /** Hands, seen from the robot: x to its left, y up, z forward. */
  lx: number; ly: number; lz: number
  rx: number; ry: number; rz: number
}
export type Part = Partial<Omit<Pose, 'x' | 'z' | 'yaw'>>

export const left = ([lx, ly, lz]: Vec): Part => ({ lx, ly, lz })
export const right = ([rx, ry, rz]: Vec): Part => ({ rx, ry, rz })
/** A point of the room, seen from a robot at this spot. */
export function from({ x, z, yaw }: Spot, [px, py, pz]: Vec): Vec {
  const dx = px - x, dz = pz - z, c = Math.cos(yaw), s = Math.sin(yaw)
  return [dx * c - dz * s, py - 0.05, dx * s + dz * c]
}

/** One piece of work: `k` runs from 0 to 1 while it lasts, `w` is the same in seconds, `size` is for appearing and going away. */
export type Drawing = { kit: Kit; at: StationLayout; hands: Hands; task: Task; t: number; frame: Frame; size: number; k: number; w: number; dark: boolean }
/** What a pose may look at while a tool is in use. */
export type Moving = { at: StationLayout; k: number; w: number; calm: boolean; task: Task }
