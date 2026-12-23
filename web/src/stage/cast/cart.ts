/** In the office the visits are things: a dish under its lid or a pile of folders, on a cart that finds its own way. */
import type { Kit } from '../kit/kit.ts'
import { arch, clamp, ease, pop, type Vec } from '../kit/math.ts'
import { METAL } from '../kit/shape.ts'
import type { Guest, Station } from '../timeline.ts'
import { lookOfTool } from './tools.ts'

const STEEL = '#c9cde0', NAVY = '#33466b'
const TOP = 0.86

export type Load = 'dish' | 'folders'
/** People have a name with a capital letter, and chefs come in person. */
export function loadOf({ name }: Guest): Load | null {
  if (/folder|file|case|document|page/i.test(name)) return 'folders'
  return /^[A-Z]/.test(name) || /chef$/.test(name) ? null : 'dish'
}

export function defineCart(kit: Kit) {
  kit.define('cart', (s) => {
    for (const y of [0.3, TOP - 0.03]) s.box(0.98, 0.06, 0.72, y < 0.5 ? NAVY : '#eef1f6', [0, y, 0], { round: 0.025, smooth: 2 }).box(1.02, 0.04, 0.76, STEEL, [0, y - 0.035, 0], METAL)
    for (const x of [-0.44, 0.44]) for (const z of [-0.31, 0.31]) s.tube(0.026, 0.026, 0.72, STEEL, [x, 0.5, z], METAL)
    // A bar to push, a small flag, and a lamp that shows it drives by itself.
    s.tube(0.026, 0.026, 0.72, STEEL, [0.56, 1.06, 0], { turn: [Math.PI / 2, 0, 0], ...METAL })
    for (const z of [-0.31, 0.31]) s.tube(0.022, 0.022, 0.26, STEEL, [0.5, 0.96, z], { turn: [0, 0, -0.5], ...METAL })
    s.ball(0.07, '#ffc561', [-0.42, 0.58, 0.36], { glow: 1.2, battery: true }).ball(0.07, '#ffc561', [0.42, 0.58, 0.36], { glow: 1.2, battery: true })
    s.box(0.42, 0.22, 0.3, '#7fb3c9', [-0.18, 0.44, 0], { round: 0.03 }).box(0.3, 0.12, 0.34, '#f3dcb4', [0.24, 0.39, 0], { round: 0.02 })
  }, 6)
}

/** Draws it at a place on the floor. `roll` is how far the wheels went. */
export function drawCart(kit: Kit, guest: Guest, load: Load, station: Station, [x, y, z]: Vec, yaw: number, lean: number, roll: number, t: number): Vec {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const on = (px: number, py: number, pz: number): Vec => [x + px * c + pz * s, y + py, z - px * s + pz * c]
  kit.feet.push([x, z, 1.5])
  kit.put('cart', [x, y, z], { turn: [lean, yaw, 0] })
  for (const px of [-0.42, 0.42]) for (const pz of [-0.29, 0.29]) {
    const [wx, , wz] = on(px, 0, pz)
    kit.put('bead', [wx, 0.05 + 0.09, wz], { scale: [0.035, 0.09, 0.09], turn: [roll * 8, yaw, 0], color: '#2a2446' })
  }
  if (load === 'folders') for (let i = 0; i < 4; i++) kit.put('folder', on(-0.05 + (i % 2) * 0.05, TOP + 0.03 + i * 0.065, (i % 3) * 0.02), { turn: [-Math.PI / 2, yaw + (i % 3) * 0.12 - 0.1, 0], scale: 0.95 })
  else {
    // A robot that tastes takes the plate and the lid.
    const away = station.guest === guest && station.tasks.some((task) => lookOfTool(task.tool) === 'taste' && task.at >= guest.at && t >= task.at)
    if (!away) { kit.put('plate', on(0, TOP, 0)); kit.put('cloche', on(0, TOP + 0.07, 0)) }
  }
  if (guest.left) {
    const since = t - guest.left.at
    const at = on(0, 1.5 + arch(clamp(since / 300)) * 0.2, 0)
    kit.put(guest.left.happy ? 'tick' : 'cross', at, { scale: 1.7 * pop(since / 200) * (1 - ease((since - 1500) / 300)), turn: [-0.2, 0.5, 0] })
  }
  return on(0, 1.32, 0)
}
