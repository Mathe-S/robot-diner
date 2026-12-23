/** Where the camera stands: far enough to show the action in any window, leaning a little towards it. */
import * as THREE from 'three'
import { clamp, mix, type Vec } from './kit/math.ts'
import type { Layout } from './places/layout.ts'
import type { View } from './places/place.ts'
import { running, type SceneState } from './timeline.ts'

type Shot = { target: THREE.Vector3; distance: number }

const direction = (azimuth: number, polar: number) => new THREE.Vector3(Math.sin(azimuth) * Math.sin(polar), Math.cos(polar), Math.cos(azimuth) * Math.sin(polar))

/** The closest shot from this side that shows all points, with them in the middle. */
export function fit(points: readonly Vec[], view: View, aspect: number, margin = 0.05): Shot {
  const back = direction(view.azimuth, view.polar)
  const right = new THREE.Vector3(0, 1, 0).cross(back).normalize()
  const up = back.clone().cross(right)
  const target = new THREE.Vector3(...view.target)
  const tall = Math.tan((view.fov * Math.PI) / 360) * (1 - margin)
  const wide = tall * aspect
  let distance = 30
  const eye = new THREE.Vector3(), at = new THREE.Vector3()
  for (let round = 0; round < 24; round++) {
    eye.copy(target).addScaledVector(back, distance)
    let [left, rightmost, low, high] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const point of points) {
      at.set(...point).sub(eye)
      const depth = -at.dot(back)
      left = Math.min(left, at.dot(right) / depth); rightmost = Math.max(rightmost, at.dot(right) / depth)
      low = Math.min(low, at.dot(up) / depth); high = Math.max(high, at.dot(up) / depth)
    }
    target.addScaledVector(right, ((left + rightmost) / 2) * distance).addScaledVector(up, ((low + high) / 2) * distance)
    distance *= mix(1, Math.max((rightmost - left) / 2 / wide, (high - low) / 2 / tall), 0.8)
  }
  return { target, distance }
}

export const LIMITS = { azimuth: [-0.45, 0.72], polar: [-0.3, 0.27], zoom: [0.5, 1.25] } as const

export class CameraRig {
  /** What the player added to the main angle. */
  readonly turned = { azimuth: 0, polar: 0, zoom: 1 }
  private readonly shown = { azimuth: 0, polar: 0, zoom: 1, lean: 0, push: 1, near: 0 }
  private whole: Shot | null = null
  private closed: Shot | null = null
  private close: Shot | null = null
  private near = 0
  private size = ''
  private first = true

  constructor(private readonly view: View, private readonly layout: Layout) {}

  turn(azimuth: number, polar: number) {
    this.turned.azimuth = clamp(this.turned.azimuth + azimuth, ...LIMITS.azimuth)
    this.turned.polar = clamp(this.turned.polar + polar, ...LIMITS.polar)
  }
  zoom(factor: number) { this.turned.zoom = clamp(this.turned.zoom * factor, ...LIMITS.zoom) }
  reset() { Object.assign(this.turned, { azimuth: 0, polar: 0, zoom: 1 }) }

  private resize(width: number, height: number) {
    if (this.size === `${width}x${height}`) return
    this.size = `${width}x${height}`
    this.whole = fit(this.view.frame, this.view, width / height)
    this.close = fit(this.view.core, this.view, width / height, 0.09)
    this.closed = width / height > 2 ? fit([...this.view.core, ...this.view.sign], this.view, width / height, 0.06) : this.whole
    // A small window shows the counter, a big one the whole building.
    this.near = 1 - 0.9 * clamp((Math.min(width, height * 1.7) - 560) / 620)
  }

  /** Without an open diner there is no action to be near, so the sign shows too. */
  update(camera: THREE.PerspectiveCamera, width: number, height: number, scene: SceneState, dt: number, calm: boolean, open: boolean) {
    this.resize(width, height)
    const { shown, turned, close } = this
    const whole = open ? this.whole : this.closed
    if (!whole || !close) return
    const busy = scene.stations.flatMap((s, i) => (running(s.tasks).length ? [this.layout.stations[i]!.home.x] : []))
    const middle = busy.length ? busy.reduce((a, b) => a + b, 0) / busy.length : 0.3
    const goal = { ...turned, lean: calm ? 0 : (middle - 0.3) * 0.14, push: calm ? 1 : scene.power.state === 'off' ? 0.965 : busy.length ? 0.985 : 1, near: open || height < 340 ? this.near : 0 }
    for (const key of Object.keys(goal) as (keyof typeof goal)[]) {
      const speed = key === 'lean' || key === 'push' || key === 'near' ? 0.9 : 10
      shown[key] = this.first || (calm && speed > 1) ? goal[key] : mix(shown[key], goal[key], 1 - Math.exp(-dt * speed))
    }
    this.first = false
    // Zooming in goes towards the counter.
    const near = clamp(shown.near + (1 - shown.zoom) * 1.6)
    const target = whole.target.clone().lerp(close.target, near)
    target.x += shown.lean
    const distance = mix(whole.distance, close.distance, shown.near) * shown.zoom * shown.push
    camera.position.copy(target).addScaledVector(direction(this.view.azimuth + shown.azimuth, this.view.polar + shown.polar), distance)
    camera.lookAt(target)
    camera.fov = this.view.fov
    camera.aspect = width / height
    camera.near = Math.max(1, distance - 16)
    camera.far = distance + 70
    camera.updateProjectionMatrix()
  }
}
