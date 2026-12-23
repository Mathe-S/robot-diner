/** Furniture and walls that any place can use. Each draws around its own middle, on the floor. */
import type { Shape } from './shape.ts'
import { GLOSS, METAL } from './shape.ts'
import type { Vec } from './math.ts'

export const CREAM = '#fff3dc', TEAL = '#3f8f93', RED = '#d2485f', WOOD = '#8a5a48', MINT = '#7fd6cf', NIGHT = '#2a2446', STEEL = '#c9cde0', PEACH = '#f2c9a0'
type Draw = (s: Shape) => void

export const tiles = (columns: number, rows: number, a = '#f6e8cf', b = '#d97f72'): Draw => (s) => {
  for (let x = 0; x < columns; x++) for (let z = 0; z < rows; z++) s.box(0.965, 0.08, 0.965, (x + z) % 2 ? a : b, [x - (columns - 1) / 2, 0.02, z - (rows - 1) / 2], { round: 0.025, rough: 0.36 })
}
export type Paint = { low: string; groove: string; high: string; rail: string; cap: string; foot: string }
const DINER: Paint = { low: TEAL, groove: '#357c82', high: PEACH, rail: CREAM, cap: RED, foot: '#2f6f76' }
/** A wall along x, with panelling below, a rail and a cap. Openings are gaps between pieces. */
export const wall = (width: number, height: number, paint = DINER): Draw => (s) => {
  s.box(width, 1.7, 0.24, paint.low, [0, 0.85, 0]).box(width, height - 1.7, 0.24, paint.high, [0, 1.7 + (height - 1.7) / 2, 0])
  s.box(width, 0.13, 0.36, paint.rail, [0, 1.74, 0.03], { round: 0.05, smooth: 2 }).box(width + 0.16, 0.2, 0.46, paint.cap, [0, height + 0.05, 0], { round: 0.08, smooth: 2, ...GLOSS })
  for (let x = -width / 2 + 0.5; x < width / 2; x += 0.62) s.box(0.035, 1.5, 0.03, paint.groove, [x, 0.88, 0.125], { round: 0.01 })
  s.box(width, 0.16, 0.3, paint.foot, [0, 0.1, 0.02])
}
export const stool: Draw = (s) => {
  s.tube(0.43, 0.45, 0.17, RED, [0, 0.93, 0], { sides: 26, ...GLOSS }).dome(0.43, 0.5, '#e25a70', [0, 1.0, 0], { scale: [1, 0.12, 1], ...GLOSS })
  s.tube(0.465, 0.465, 0.055, STEEL, [0, 0.83, 0], { sides: 26, ...METAL }).tube(0.075, 0.075, 0.8, STEEL, [0, 0.42, 0], METAL)
  s.ring(0.27, 0.025, STEEL, [0, 0.36, 0], { turn: [Math.PI / 2, 0, 0], ...METAL }).tube(0.3, 0.36, 0.07, STEEL, [0, 0.04, 0], METAL)
}
export const cabinet = (width: number, doors = 2, color = CREAM): Draw => (s) => {
  s.box(width, 1.16, 1.18, color, [0, 0.62, 0]).box(width + 0.04, 0.1, 1.3, WOOD, [0, 1.25, 0.02], { round: 0.03, smooth: 2 })
  const w = width / doors
  for (let i = 0; i < doors; i++) { const x = -width / 2 + w * (i + 0.5); s.box(w - 0.12, 0.82, 0.06, '#f7dcb4', [x, 0.6, 0.6], { round: 0.03 }).box(0.22, 0.045, 0.07, WOOD, [x, 0.9, 0.65]) }
}
export const stove: Draw = (s) => {
  s.box(1.74, 1.24, 1.24, RED, [0, 0.66, 0], { round: 0.07, smooth: 2, ...GLOSS }).box(1.72, 0.07, 1.2, '#2f2a4d', [0, 1.31, 0], { round: 0, rough: 0.3 })
  s.box(1.24, 0.56, 0.06, '#2f2a4d', [0, 0.53, 0.62], { round: 0.05, smooth: 2, rough: 0.2 }).box(1.0, 0.34, 0.03, '#ff9a4d', [0, 0.52, 0.645], { round: 0.03, glow: 0.35 })
  s.tube(0.035, 0.035, 1.2, CREAM, [0, 0.93, 0.7], { turn: [0, 0, Math.PI / 2], sides: 10 })
  for (const x of [-0.66, -0.33, 0, 0.33, 0.66]) s.tube(0.065, 0.065, 0.07, CREAM, [x, 1.12, 0.64], { turn: [Math.PI / 2, 0, 0], sides: 12 }).box(0.02, 0.07, 0.03, WOOD, [x, 1.13, 0.68])
  for (const x of [-0.56, 0, 0.56]) {
    s.ring(0.24, 0.022, '#17142c', [x, 1.365, 0.05], { turn: [Math.PI / 2, 0, 0], metal: 0.4 }).tube(0.08, 0.1, 0.03, '#17142c', [x, 1.35, 0.05])
    s.box(0.52, 0.025, 0.035, '#17142c', [x, 1.375, 0.05]).box(0.035, 0.025, 0.52, '#17142c', [x, 1.375, 0.05])
  }
  s.box(1.74, 0.34, 0.09, RED, [0, 1.5, -0.57], { round: 0.03, ...GLOSS })
}
/** The body only. The door is separate, because it opens. */
export const fridge = (color = MINT): Draw => (s) => {
  s.box(1.08, 2.36, 1.0, color, [0, 1.24, -0.06], { round: 0.16, smooth: 2, ...GLOSS })
  s.box(0.92, 2.1, 0.12, '#eaf7ff', [0, 1.24, 0.4], { round: 0.05, glow: 0.18, battery: true })
  for (const y of [0.75, 1.3, 1.85]) s.box(0.88, 0.035, 0.2, '#a9c6d6', [0, y, 0.41])
  for (const x of [-0.36, 0.36]) s.box(0.12, 0.1, 0.12, NIGHT, [x, 0.08, 0.3])
}
/** Hangs on its left edge: x runs from 0 to its width. */
export const fridgeDoor = (color = MINT): Draw => (s) => {
  s.box(1.06, 2.26, 0.17, color, [0.53, 1.24, 0], { round: 0.08, smooth: 1, ...GLOSS }).box(1.07, 0.03, 0.175, TEAL, [0.53, 1.62, 0])
  s.box(0.92, 2.06, 0.05, '#eaf7ff', [0.53, 1.24, -0.08])
  s.box(0.06, 0.42, 0.07, CREAM, [0.92, 1.98, 0.12], { round: 0.03, smooth: 2 }).box(0.06, 0.52, 0.07, CREAM, [0.92, 1.24, 0.12], { round: 0.03, smooth: 2 })
}
export const jar = (color: string, h: number): Draw => (s) => { s.tube(0.16, 0.16, h, color, [0, h / 2, 0], { sides: 14, ...GLOSS }).tube(0.125, 0.125, 0.08, NIGHT, [0, h + 0.03, 0], { sides: 14 }).box(0.16, h * 0.4, 0.02, CREAM, [0, h * 0.5, 0.155]) }
export const plant = (pot = RED): Draw => (s) => {
  s.tube(0.19, 0.14, 0.24, pot, [0, 0.12, 0])
  for (const [x, y, z, r] of [[0, 0.45, 0, 0.18], [0.16, 0.34, 0.05, 0.14], [-0.15, 0.35, -0.06, 0.15], [0.02, 0.32, 0.15, 0.13], [0.04, 0.58, -0.04, 0.12]] as const) s.ball(r, '#68b35b', [x, y, z], { fine: 9 })
}
export const pendant = (y: number, ceiling = 6.05, shade = RED, rim = '#ff9aa8'): Draw => (s) => {
  s.tube(0.018, 0.018, ceiling - y, NIGHT, [0, y + (ceiling - y) / 2 + 0.28, 0], { sides: 6 }).tube(0.1, 0.13, 0.12, NIGHT, [0, y + 0.31, 0]).tube(0.13, 0.09, 0.07, NIGHT, [0, ceiling + 0.28, 0])
  s.tube(0.11, 0.38, 0.27, shade, [0, y + 0.16, 0], { sides: 26, open: true, ...GLOSS }).ring(0.38, 0.02, rim, [0, y, 0], { turn: [Math.PI / 2, 0, 0] })
  s.tube(0.1, 0.36, 0.25, '#ffdca0', [0, y + 0.14, 0], { sides: 26, open: true, turn: [0, 0, 0], scale: [-1, 1, 1], glow: 0.9 })
}
export const booth: Draw = (s) => {
  for (const side of [-1, 1]) {
    s.box(2, 0.46, 0.8, RED, [0, 0.33, side * 1.25], { round: 0.13, smooth: 2, ...GLOSS }).box(2, 1.12, 0.26, '#b83a53', [0, 0.78, side * 1.6], { round: 0.12, smooth: 2, ...GLOSS })
    for (const x of [-0.6, 0, 0.6]) s.box(0.5, 0.62, 0.06, RED, [x, 0.95, side * 1.46], { round: 0.05 })
  }
  s.box(1.8, 0.1, 1.1, CREAM, [0, 1, 0], { round: 0.05, smooth: 2, ...GLOSS }).box(1.83, 0.05, 1.13, STEEL, [0, 0.97, 0], METAL).tube(0.09, 0.09, 0.9, STEEL, [0, 0.5, 0], METAL).tube(0.3, 0.34, 0.05, STEEL, [0, 0.06, 0], METAL)
  s.tube(0.1, 0.08, 0.2, MINT, [0.4, 1.15, 0.1], GLOSS).with(plant('#ffe49a'), [-0.5, 1.05, -0.1], 0, 0.5)
}
export const jukebox: Draw = (s) => {
  s.box(1.1, 1.5, 0.7, '#6a4a9a', [0, 0.77, 0], { round: 0.14, smooth: 2, ...GLOSS }).tube(0.55, 0.55, 0.68, '#6a4a9a', [0, 1.5, 0], { turn: [Math.PI / 2, 0, 0], sides: 30, ...GLOSS })
  s.ring(0.44, 0.055, '#ffc561', [0, 1.5, 0.35], { arc: Math.PI, glow: 1.3 }).ring(0.32, 0.035, '#ff8fb0', [0, 1.5, 0.35], { arc: Math.PI, glow: 1.2 })
  for (const side of [-1, 1]) s.pill(0.05, 1.1, '#ffc561', [side * 0.45, 0.86, 0.35], { glow: 1.2 })
  s.box(0.66, 0.56, 0.06, '#ff8fb0', [0, 0.55, 0.35], { glow: 0.45 }).box(0.62, 0.2, 0.06, '#7fe0c3', [0, 1.2, 0.35], { glow: 0.7 })
  for (let i = 0; i < 5; i++) s.box(0.62, 0.03, 0.03, '#6a4a9a', [0, 0.36 + i * 0.1, 0.39])
}
/** Bulbs on a wire that hangs between two points. */
export const fairyLights = (a: Vec, b: Vec, count: number, sag = 0.28): Draw => (s) => {
  const colors = ['#ffd27a', '#ff9fb6', '#7fe0c3', '#ffd27a', '#9db4ff']
  let before: Vec | null = null
  for (let i = 0; i <= count; i++) {
    const k = i / count
    const drop = Math.sin(((i * 6) / count) % 1 * Math.PI) * sag
    const at: Vec = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - drop, a[2] + (b[2] - a[2]) * k]
    s.ball(0.055, colors[i % 5]!, [at[0], at[1] - 0.06, at[2]], { glow: 1.7, fine: 5 })
    if (before) {
      const dx = at[0] - before[0], dy = at[1] - before[1], dz = at[2] - before[2], flat = Math.hypot(dx, dz)
      s.box(Math.hypot(flat, dy), 0.014, 0.014, NIGHT, [(at[0] + before[0]) / 2, (at[1] + before[1]) / 2, (at[2] + before[2]) / 2], { turn: [0, Math.atan2(-dz, dx), Math.atan2(dy, flat)], round: 0.002 })
    }
    before = at
  }
}
