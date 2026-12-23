/**
 * Builds one mesh out of many painted pieces. Colour, roughness, metal and
 * glow live in the vertices, so a whole room is a single draw call.
 */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Vec } from './math.ts'

export type Finish = {
  rough?: number
  metal?: number
  /** Light it gives off. */
  glow?: number
  /** Glows on its own battery: a power cut doesn't touch it. */
  battery?: boolean
}
export type Place = Finish & { turn?: Vec; scale?: number | Vec }
const MATT = 0.68
export const METAL: Finish = { metal: 0.75, rough: 0.28 }
export const GLOSS: Finish = { rough: 0.24 }

const matrix = new THREE.Matrix4()
const spin = new THREE.Quaternion()
const euler = new THREE.Euler()
const paint = new THREE.Color()

export class Shape {
  private parts: THREE.BufferGeometry[] = []

  add(source: THREE.BufferGeometry, color: string, [x, y, z]: Vec = [0, 0, 0], { turn = [0, 0, 0], scale = 1, rough = MATT, metal = 0, glow = 0, battery = false }: Place = {}): this {
    const geometry = source.index ? source.toNonIndexed() : source.clone()
    for (const name of Object.keys(geometry.attributes)) if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name)
    const [sx, sy, sz] = typeof scale === 'number' ? [scale, scale, scale] : scale
    geometry.applyMatrix4(matrix.compose(new THREE.Vector3(x, y, z), spin.setFromEuler(euler.set(turn[0], turn[1], turn[2])), new THREE.Vector3(sx, sy, sz)))
    const { count } = geometry.attributes.position!
    paint.set(color)
    const colors = new Float32Array(count * 3)
    const finish = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      paint.toArray(colors, i * 3)
      finish.set([rough, metal, battery ? -glow : glow], i * 3)
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geometry.setAttribute('finish', new THREE.BufferAttribute(finish, 3))
    this.parts.push(geometry)
    source.dispose()
    return this
  }

  box(w: number, h: number, d: number, color: string, at?: Vec, place: Place & { round?: number; smooth?: number } = {}) {
    const round = Math.min(place.round ?? 0.05, w / 2.01, h / 2.01, d / 2.01)
    // Nobody sees the round edge of a thin slat, and it costs nine times the triangles.
    if (round < 0.02 || (place.round === undefined && Math.min(w, h, d) <= 0.07)) return this.add(new THREE.BoxGeometry(w, h, d), color, at, place)
    return this.add(new RoundedBoxGeometry(w, h, d, place.smooth ?? (round > 0.09 ? 3 : 1), round), color, at, place)
  }
  tube(top: number, bottom: number, h: number, color: string, at?: Vec, place: Place & { sides?: number; open?: boolean } = {}) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, place.sides ?? (Math.max(top, bottom) < 0.12 ? 10 : 20), 1, place.open ?? false), color, at, place)
  }
  ball(r: number, color: string, at?: Vec, place: Place & { fine?: number } = {}) {
    const fine = place.fine ?? (r > 0.2 ? 20 : r > 0.09 ? 14 : 8)
    return this.add(new THREE.SphereGeometry(r, fine, Math.round(fine * 0.7)), color, at, place)
  }
  /** The top part of a ball: 0.5 is half of it. */
  dome(r: number, part: number, color: string, at?: Vec, place: Place = {}) {
    return this.add(new THREE.SphereGeometry(r, 20, Math.max(4, Math.round(12 * part)), 0, Math.PI * 2, 0, Math.PI * part), color, at, place)
  }
  pill(r: number, h: number, color: string, at?: Vec, place: Place = {}) {
    return this.add(new THREE.CapsuleGeometry(r, h, 4, r > 0.2 ? 18 : 10), color, at, place)
  }
  ring(r: number, thick: number, color: string, at?: Vec, place: Place & { arc?: number } = {}) {
    return this.add(new THREE.TorusGeometry(r, thick, thick < 0.04 ? 5 : 8, 24, place.arc ?? Math.PI * 2), color, at, place)
  }
  cone(r: number, h: number, color: string, at?: Vec, place: Place & { sides?: number } = {}) {
    return this.add(new THREE.ConeGeometry(r, h, place.sides ?? 16), color, at, place)
  }
  /** Copies another drawing into this one. */
  with(draw: (s: Shape) => void, [x, y, z]: Vec = [0, 0, 0], turnY = 0, scale = 1) {
    const inner = new Shape()
    draw(inner)
    const move = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turnY, 0)), new THREE.Vector3(scale, scale, scale))
    for (const part of inner.parts) this.parts.push(part.applyMatrix4(move))
    return this
  }
  /** Leaves out what faces the ground. Only for things that throw no shadow. */
  withoutUndersides(): this {
    this.parts = this.parts.map((part) => {
      const names = Object.keys(part.attributes), normal = part.attributes.normal!
      const keep: number[] = []
      for (let i = 0; i < normal.count; i += 3) if (normal.getY(i) + normal.getY(i + 1) + normal.getY(i + 2) > -0.9) keep.push(i, i + 1, i + 2)
      const less = new THREE.BufferGeometry()
      for (const name of names) {
        const from = part.attributes[name]!
        less.setAttribute(name, new THREE.Float32BufferAttribute(keep.flatMap((i) => [from.getX(i), from.getY(i), from.getZ(i)]), 3))
      }
      part.dispose()
      return less
    })
    return this
  }
  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts)
    for (const part of this.parts) part.dispose()
    this.parts = []
    return merged
  }
}
