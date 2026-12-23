import type * as THREE from 'three'
import type { Frame } from '../kit/frame.ts'
import type { Kit } from '../kit/kit.ts'
import type { LampSpot, Mood } from '../kit/lights.ts'
import type { Vec } from '../kit/math.ts'
import type { Layout } from './layout.ts'

/** The camera shows all `frame` points on a wide stage, and at least the `core` points on a small one. `sign` joins them in a low, wide window behind a menu. */
export type View = { azimuth: number; polar: number; fov: number; frame: readonly Vec[]; core: readonly Vec[]; sign: readonly Vec[]; target: Vec }

export type BuiltPlace = {
  root: THREE.Object3D
  /** Moves what belongs to the room: doors, signs, weather light. `each` is the light per station. */
  update(kit: Kit, frame: Frame, each: number[]): void
  dispose(): void
}
/** One place is one module: where things stand, what light there is, and how to build the room. */
export type Place = {
  name: string
  layout: Layout
  mood: Mood
  lamps: LampSpot[]
  view: View
  rain: { x: number; z: number } | null
  build(kit: Kit): BuiltPlace
}
