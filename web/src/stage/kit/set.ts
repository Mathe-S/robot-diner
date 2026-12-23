/** What every place is built from: one mesh that throws shadows, one that lies flat, the ground, pictures and spots of light. */
import * as THREE from 'three'
import { picture, Spots } from './decals.ts'
import type { Kit } from './kit.ts'
import type { Vec } from './math.ts'
import { Shape } from './shape.ts'

export class StageSet {
  readonly root = new THREE.Group()
  /** Light on the ground, and soft shade under things that stand on the floor. */
  readonly glow = new Spots(8, true, 0.55)
  readonly shade = new Spots(28, false, 0.42)
  private readonly mine: { dispose(): void }[] = [this.glow, this.shade]

  /** `shadows`: in daylight they would fall far outside the room, where they only distract. */
  constructor(private readonly kit: Kit, ground: string, shadows = true) {
    const mesh = this.add(new THREE.CircleGeometry(46, 40), new THREE.MeshStandardMaterial({ color: ground, roughness: 0.55 }), [0, -0.62, 0])
    mesh.rotation.x = -Math.PI / 2
    mesh.receiveShadow = shadows
    this.root.add(this.glow.mesh, this.shade.mesh)
  }

  private add<M extends THREE.Material>(geometry: THREE.BufferGeometry, material: M, at: Vec = [0, 0, 0]) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(...at)
    this.mine.push(geometry, material)
    this.root.add(mesh)
    return mesh
  }
  /** Walls and furniture. What lies flat or gives light goes in `flat`: it throws no shadow, so the shadow light can skip it. */
  solid(draw: (s: Shape) => void) { this.merged(draw, true) }
  flat(draw: (s: Shape) => void) { this.merged(draw, false) }
  private merged(draw: (s: Shape) => void, shadow: boolean) {
    const shape = new Shape()
    draw(shape)
    const mesh = new THREE.Mesh((shadow ? shape : shape.withoutUndersides()).build(), this.kit.solid)
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    this.mine.push(mesh.geometry)
    this.root.add(mesh)
  }
  /** A picture on a wall. `lit` ones shine by themselves. */
  picture(size: readonly [number, number], pixels: readonly [number, number], draw: (pen: CanvasRenderingContext2D) => void, at: Vec, { font, lit = false, turnY = 0 }: { font?: string; lit?: boolean; turnY?: number } = {}) {
    const { texture, redraw } = picture(...pixels, draw, font)
    const material = lit ? new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }) : new THREE.MeshLambertMaterial({ map: texture, transparent: true })
    const mesh = this.add(new THREE.PlaneGeometry(...size), material, at)
    mesh.rotation.y = turnY
    this.mine.push(texture)
    return { redraw, color: material.color }
  }
  pane(size: readonly [number, number], at: Vec, turnY: number, color: string) {
    const mesh = this.add(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, depthWrite: false }), at)
    mesh.rotation.y = turnY
    return mesh.material
  }
  lamp(color: string, distance: number, at: Vec) {
    const light = new THREE.PointLight(color, 0, distance)
    light.position.set(...at)
    this.root.add(light)
    return light
  }
  /** Light that falls through windows onto the floor. `way` is where it goes while it sinks by one. */
  shaft(windows: readonly (readonly Vec[])[], way: readonly [number, number], color: string) {
    const points: number[] = [], alpha: number[] = []
    const land = ([x, y, z]: Vec): Vec => [x + way[0] * y, 0.09, z + way[1] * y]
    for (const corners of windows) {
      corners.forEach((p, i) => {
        const q = corners[(i + 1) % corners.length]!, lp = land(p), lq = land(q)
        points.push(...p, ...q, ...lp, ...q, ...lq, ...lp)
        alpha.push(0.5, 0.5, 0.06, 0.5, 0.06, 0.06)
      })
      const [a, b, c, d] = corners.map(land) as [Vec, Vec, Vec, Vec]
      points.push(...a, ...b, ...c, ...a, ...c, ...d)
      alpha.push(1.5, 1.5, 1.5, 1.5, 1.5, 1.5)
    }
    const shape = new THREE.BufferGeometry()
    shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
    shape.setAttribute('color', new THREE.Float32BufferAttribute(alpha.flatMap((v) => [v, v, v]), 3))
    const mesh = this.add(shape, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }))
    mesh.renderOrder = 4
    return mesh.material
  }
  /** Soft shade under whoever walks around. Call between begin and end. */
  feet(color: string) { for (const [x, z, size] of this.kit.feet) this.shade.put([x, 0.074, z], size, size, color) }
  dispose() { for (const thing of this.mine) thing.dispose() }
}
