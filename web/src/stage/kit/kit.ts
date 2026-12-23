/**
 * Draws everything that moves. Each frame the actors say what goes where, and
 * equal shapes are sent to the graphics card together.
 */
import * as THREE from 'three'
import type { Vec } from './math.ts'
import { toyMaterial, type Shared } from './material.ts'
import { Shape } from './shape.ts'

type Layer = 'solid' | 'glow' | 'soft'
type Pool = { mesh: THREE.InstancedMesh; count: number }
export type PutOptions = { turn?: Vec; scale?: number | Vec; color?: THREE.ColorRepresentation; bright?: number }

const position = new THREE.Vector3()
const target = new THREE.Vector3()
const size = new THREE.Vector3()
const spin = new THREE.Quaternion()
const euler = new THREE.Euler(0, 0, 0, 'YXZ')
const matrix = new THREE.Matrix4()
const tint = new THREE.Color()
const UP = new THREE.Vector3(0, 1, 0)

export class Kit {
  readonly root = new THREE.Group()
  /** Who stands where this frame, as x, z and size: the room draws a soft shadow there. */
  readonly feet: [number, number, number][] = []
  readonly shared: Shared = { power: { value: 1 }, rim: { value: new THREE.Color(0, 0, 0) } }
  readonly solid = toyMaterial(this.shared)
  private readonly glow = new THREE.MeshBasicMaterial({ toneMapped: false })
  private readonly soft = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.38, depthWrite: false })
  private readonly pools = new Map<string, Pool>()
  private readonly library = new Map<string, { draw: () => THREE.BufferGeometry; room: number; layer: Layer }>()

  constructor() {
    this.define('tube', (s) => s.tube(1, 1, 1, '#ffffff', [0, 0, 0], { sides: 12 }), 90)
    this.define('ball', (s) => s.ball(1, '#ffffff', [0, 0, 0], { fine: 12 }), 110)
    this.define('bead', (s) => s.ball(1, '#ffffff', [0, 0, 0], { fine: 8 }), 110)
    this.library.set('spark', { draw: () => new THREE.IcosahedronGeometry(1, 1), room: 160, layer: 'glow' })
    this.library.set('puff', { draw: () => new THREE.IcosahedronGeometry(1, 1), room: 90, layer: 'soft' })
  }

  /** Shapes are built when they are first used. */
  define(name: string, draw: (s: Shape) => void, room = 6) {
    if (this.library.has(name)) return
    this.library.set(name, { draw: () => { const s = new Shape(); draw(s); return s.build() }, room, layer: 'solid' })
  }
  has(name: string) { return this.library.has(name) }

  private pool(name: string): Pool {
    const known = this.pools.get(name)
    if (known) return known
    const entry = this.library.get(name)
    if (!entry) throw new Error(`The stage has no shape called ${name}.`)
    const mesh = new THREE.InstancedMesh(entry.draw(), entry.layer === 'solid' ? this.solid : entry.layer === 'glow' ? this.glow : this.soft, entry.room)
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(entry.room * 3).fill(1), 3)
    mesh.castShadow = mesh.receiveShadow = entry.layer === 'solid'
    mesh.frustumCulled = false
    mesh.name = name
    if (entry.layer === 'soft') mesh.renderOrder = 5
    this.root.add(mesh)
    const pool = { mesh, count: 0 }
    this.pools.set(name, pool)
    return pool
  }

  begin() { this.feet.length = 0; for (const pool of this.pools.values()) pool.count = 0 }
  end() {
    for (const { mesh, count } of this.pools.values()) {
      mesh.count = count
      mesh.visible = count > 0
      if (!count) continue
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  }

  /** Places a shape by its matrix: for parts of a body. */
  putAt(name: string, where: THREE.Matrix4, color: THREE.ColorRepresentation = '#ffffff', bright = 1) {
    const pool = this.pool(name)
    if (pool.count >= pool.mesh.instanceMatrix.count) return
    pool.mesh.setMatrixAt(pool.count, where)
    pool.mesh.setColorAt(pool.count++, tint.set(color).multiplyScalar(bright))
  }
  put(name: string, [x, y, z]: Vec, { turn, scale = 1, color, bright }: PutOptions = {}) {
    if (typeof scale === 'number') { if (scale <= 0.002) return; size.setScalar(scale) } else size.set(scale[0], scale[1], scale[2])
    if (turn) spin.setFromEuler(euler.set(turn[0], turn[1], turn[2])); else spin.identity()
    this.putAt(name, matrix.compose(position.set(x, y, z), spin, size), color, bright)
  }
  ball(at: Vec, r: number, color: THREE.ColorRepresentation) { this.put(r < 0.075 ? 'bead' : 'ball', at, { scale: r, color }) }
  spark(at: Vec, r: number, color: THREE.ColorRepresentation, bright = 1.6) { this.put('spark', at, { scale: r, color, bright }) }
  puff(at: Vec, r: number, color: THREE.ColorRepresentation = '#ffffff') { this.put('puff', at, { scale: r, color }) }
  /** A round bar between two points: arms, legs, handles. */
  limb(a: Vec, b: Vec, r: number, color: THREE.ColorRepresentation) {
    position.set(a[0], a[1], a[2])
    target.set(b[0], b[1], b[2]).sub(position)
    const length = target.length()
    if (length < 0.001) return
    spin.setFromUnitVectors(UP, target.divideScalar(length))
    position.addScaledVector(target, length / 2)
    this.putAt('tube', matrix.compose(position, spin, size.set(r, length, r)), color)
  }

  dispose() {
    for (const { mesh } of this.pools.values()) { mesh.geometry.dispose(); mesh.dispose() }
    this.solid.dispose(); this.glow.dispose(); this.soft.dispose()
  }
}
