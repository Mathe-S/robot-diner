import { PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { CameraRig, LIMITS } from './camera.ts'
import { kitchen } from './places/kitchen.ts'
import { createWatch } from './quality.ts'
import { atRest } from './timeline.ts'

const seen = (width: number, height: number, points: readonly (readonly [number, number, number])[], open = true) => {
  const camera = new PerspectiveCamera()
  new CameraRig(kitchen.view, kitchen.layout).update(camera, width, height, atRest, 0.016, false, open)
  camera.updateMatrixWorld()
  return points.map((p) => new Vector3(...p).project(camera)).every((p) => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1)
}

describe('the camera', () => {
  it.each([[480, 300], [390, 700], [900, 600], [1440, 900], [2560, 1080], [1600, 420]])('keeps the counter in view at %i by %i', (width, height) => {
    expect(seen(width, height, kitchen.view.core)).toBe(true)
  })
  it('shows the sign behind menus', () => {
    expect(seen(1120, 380, kitchen.view.sign, false)).toBe(true)
    expect(seen(1440, 900, kitchen.view.frame, false)).toBe(true)
  })
  it('stops turning and zooming at the limits', () => {
    const rig = new CameraRig(kitchen.view, kitchen.layout)
    rig.turn(9, -9); rig.zoom(0.01)
    expect(rig.turned).toEqual({ azimuth: LIMITS.azimuth[1], polar: LIMITS.polar[0], zoom: LIMITS.zoom[0] })
  })
})

describe('the quality watch', () => {
  const run = (ms: number, seconds: number) => { const watch = createWatch(0); let drops = 0; for (let t = ms; t < seconds * 1000; t += ms) if (watch(t)) drops++; return drops }
  it('drops when frames are slow, and leaves a fast computer alone', () => {
    expect(run(16.7, 20)).toBe(0)
    expect(run(40, 5)).toBe(1)
  })
  it('ignores a tab that was away', () => {
    const watch = createWatch(0)
    let t = 0, drops = 0
    for (let i = 0; i < 400; i++) { t += i % 50 === 49 ? 60_000 : 16; if (watch(t)) drops++ }
    expect(drops).toBe(0)
  })
})
