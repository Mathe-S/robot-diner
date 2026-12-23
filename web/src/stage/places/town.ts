/** Week 4. The town square on a festival evening: a bakery, a food truck and a club under strings of lights. */
import * as THREE from 'three'
import { itemOf } from '../../../../shared/shop.ts'
import type { Frame } from '../kit/frame.ts'
import { CREAM, fairyLights, NIGHT, STEEL, WOOD } from '../kit/furniture.ts'
import type { Kit } from '../kit/kit.ts'
import { mix, type Vec } from '../kit/math.ts'
import { MINT_GLOW, neon, NEON_FONT, PINK } from '../kit/neon.ts'
import { StageSet } from '../kit/set.ts'
import { GLOSS, METAL, type Shape } from '../kit/shape.ts'
import { Motes } from '../kit/weather.ts'
import { openAt } from './doors.ts'
import { drawFireworks } from './fireworks.ts'
import { lanes, tableStation, TICKETS, type Layout } from './layout.ts'
import type { Place } from './place.ts'

const TOP = 1.1
/** The bakery, the truck and the club, from left to right. */
const STALLS = [[-3.9, -1.75], [0.1, -1.25], [4.0, -1.75]] as const
const FRONT = -3.7
const ROSE = '#e98aa4', MINT = '#8fdccf', TEAL = '#3f8f95', PLUM = '#5b3a80', GOLD = '#f0bd59', RED = '#d2485f', GLOW = '#ffcf7a', STONE = '#8d7fa8'

const walk = lanes([[-10.5, -0.6, 3.5], [-7.5, -0.6, 3.5], [-6.7, 0.05, 3.5], [-5.9, 0.05, 3.5]], 3.1, 4.0, -1)
const chest = (i: number): Vec => [STALLS[i]![0] + [-0.9, 0.2, -0.7][i]!, 0.05, FRONT + 0.42]
const station = (i: number) => {
  const [x, z] = STALLS[i]!, [cx, , cz] = chest(i)
  return tableStation({ x, z, top: TOP, seat: 0.67, stoolYaw: Math.PI - 0.12, keeps: { x: cx, z: cz + 1.05, handle: [cx, 1.0, cz + 0.42] }, walk })
}
const layout: Layout = {
  stations: [station(0), station(1), station(2)],
  top: TOP, visits: 'stand',
  chef: { at: [-5.9, 1.12, 1.5], yaw: 0.4, tickets: TICKETS.paws },
}

const glass = (s: Shape, w: number, h: number, at: Vec, color = GLOW, glow = 1) => s.box(w + 0.16, h + 0.16, 0.08, CREAM, at, { round: 0 }).box(w, h, 0.1, color, [at[0], at[1], at[2] + 0.01], { round: 0, glow })
/** Stripes of cloth that hang out from a wall. */
function awning(s: Shape, width: number, [x, y, z]: Vec, a: string, b: string) {
  const count = Math.round(width / 0.4), w = width / count
  for (let i = 0; i < count; i++) {
    const at = x - width / 2 + w * (i + 0.5), color = i % 2 ? a : b
    s.box(w, 0.05, 1.0, color, [at, y - 0.24, z + 0.42], { round: 0, turn: [0.5, 0, 0] }).ball(w / 2, color, [at, y - 0.49, z + 0.86], { scale: [1, 0.8, 0.15], fine: 8 })
  }
}
function bakery(s: Shape) {
  s.box(3.9, 3.9, 1.6, '#f3c9b0', [0, 1.95, -0.8], { round: 0.04 }).box(4.0, 0.9, 1.66, ROSE, [0, 0.45, -0.8], { round: 0.04 })
  // a steep roof with a chimney
  for (const side of [-1, 1]) s.box(2.75, 0.16, 1.95, '#a8506a', [side * 1.02, 4.62, -0.8], { round: 0.03, turn: [0, 0, -side * 0.72] })
  s.add(gable(3.9, 1.72, 1.5), '#f3c9b0', [0, 3.88, -0.8]).box(0.42, 1.1, 0.42, '#b9736a', [1.25, 4.9, -1.0], { round: 0.03 })
  glass(s, 0.62, 0.62, [0, 4.5, -0.02])
  glass(s, 1.35, 1.25, [0.95, 1.95, 0.02])
  s.box(1.45, 0.06, 0.2, WOOD, [0.95, 1.62, 0.12], { round: 0 })
  for (const [x, c] of [[0.5, '#d8924a'], [0.95, '#c98142'], [1.4, '#e8b265']] as const) s.ball(0.17, c, [x, 1.74, 0.14], { scale: [1.15, 0.7, 0.8], fine: 9 })
  glass(s, 0.95, 2.1, [-1.05, 1.3, 0.02], '#ffdca0', 0.7)
  awning(s, 3.6, [0.05, 3.1, 0], CREAM, ROSE)
  // a pretzel as a sign
  s.ring(0.27, 0.075, '#c97f38', [-0.17, 3.52, 0.12], GLOSS).ring(0.27, 0.075, '#c97f38', [0.17, 3.52, 0.12], GLOSS)
}
function truck(s: Shape) {
  s.box(3.5, 2.25, 1.7, MINT, [0.35, 1.72, -0.75], { round: 0.2, smooth: 3, ...GLOSS }).box(3.54, 0.42, 1.74, CREAM, [0.35, 0.95, -0.75], { round: 0.1, smooth: 2, ...GLOSS }).box(3.55, 0.08, 1.75, RED, [0.35, 1.2, -0.75], { round: 0 })
  // the cab, with a window, a lamp and a bumper
  s.box(1.0, 1.55, 1.6, MINT, [-1.75, 1.25, -0.75], { round: 0.2, smooth: 3, ...GLOSS }).box(0.62, 0.56, 1.64, '#4b5f86', [-1.8, 1.55, -0.75], { round: 0.08, smooth: 2, rough: 0.15 }).ball(0.12, '#fff0c0', [-2.24, 0.95, -0.25], { glow: 1.6 }).box(0.16, 0.14, 1.7, STEEL, [-2.26, 0.62, -0.75], { round: 0.04, ...METAL })
  for (const x of [-1.55, 1.35]) s.tube(0.42, 0.42, 0.22, NIGHT, [x, 0.42, 0.04], { turn: [Math.PI / 2, 0, 0], sides: 24 }).tube(0.2, 0.2, 0.24, STEEL, [x, 0.42, 0.05], { turn: [Math.PI / 2, 0, 0], ...METAL })
  // the hatch, with warm light inside and its flap up
  s.box(2.5, 1.0, 0.08, '#ffb95e', [0.35, 2.05, 0.1], { round: 0, glow: 0.75 }).box(2.7, 0.08, 0.3, STEEL, [0.35, 1.52, 0.2], { round: 0, ...METAL })
  for (const [x, h, c] of [[-0.55, 0.34, RED], [-0.25, 0.28, GOLD], [0.75, 0.4, TEAL], [1.1, 0.3, ROSE]] as const) s.tube(0.1, 0.1, h, c, [x, 1.56 + h / 2, 0.2], { sides: 10 })
  awning(s, 2.8, [0.35, 2.86, 0.06], CREAM, RED)
  s.box(3.2, 0.7, 0.14, NIGHT, [0.35, 3.45, 0.1], { round: 0.05, smooth: 2 })
  s.tube(0.13, 0.13, 0.35, STEEL, [1.6, 3.0, -0.9], METAL).tube(0.2, 0.2, 0.06, STEEL, [1.6, 3.2, -0.9], METAL)
}
function club(s: Shape) {
  s.box(3.9, 4.5, 1.6, PLUM, [0, 2.25, -0.8], { round: 0.04 }).box(4.1, 0.24, 1.8, GOLD, [0, 4.55, -0.8], { round: 0.04, ...METAL }).box(4.0, 0.3, 1.66, '#43295f', [0, 0.2, -0.8], { round: 0.02 })
  for (const x of [-1.82, 1.82]) s.box(0.26, 4.3, 0.2, '#6f4a99', [x, 2.2, 0.05], { round: 0.03 })
  // a round door in gold, with a small window: say the word and it opens
  s.box(1.5, 2.6, 0.16, GOLD, [0.7, 1.35, 0.02], { round: 0.04, ...METAL }).tube(0.75, 0.75, 0.16, GOLD, [0.7, 2.62, 0.02], { turn: [Math.PI / 2, 0, 0], sides: 30, ...METAL })
  s.box(1.24, 2.5, 0.2, '#8c2f4c', [0.7, 1.3, 0.03], { round: 0.03 }).tube(0.62, 0.62, 0.2, '#8c2f4c', [0.7, 2.6, 0.03], { turn: [Math.PI / 2, 0, 0], sides: 30 })
  for (let y = 0.5; y < 2.5; y += 0.5) for (const x of [0.38, 0.7, 1.02]) s.ball(0.045, GOLD, [x, y, 0.14], { fine: 6, ...METAL })
  s.box(0.5, 0.2, 0.06, GLOW, [0.7, 2.62, 0.13], { round: 0, glow: 1.4 })
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; s.ball(0.065, '#ffe6a8', [0.7 + Math.cos(a) * 0.9, 2.62 + Math.sin(a) * 0.9, 0.12], { glow: 1.7, fine: 6 }) }
  glass(s, 0.6, 1.5, [-0.95, 2.1, 0.02], '#c77dff', 0.8)
  s.box(1.7, 0.03, 1.5, '#a83a52', [0.7, 0.09, 0.8], { round: 0, rough: 1 })
}

const tent = { sides: 3 }
/** Three stalls to work at, each in the colours of the house behind it. */
function stall(front: string, trim: string) {
  return (s: Shape) => {
    s.box(2.4, 0.1, 1.5, WOOD, [0, TOP - 0.05, 0], { round: 0.04, smooth: 2, rough: 0.4 }).box(2.24, 0.96, 1.34, front, [0, 0.52, 0], { round: 0.03 }).box(2.3, 0.12, 1.4, trim, [0, 0.1, 0], { round: 0.02 })
    for (let i = 0; i < 6; i++) s.box(0.19, 0.7, 0.03, i % 2 ? trim : CREAM, [-0.93 + i * 0.372, 0.56, 0.685], { round: 0 })
    s.box(2.42, 0.1, 0.06, trim, [0, TOP - 0.1, 0.75], { round: 0 })
  }
}
/** Open on top: the lid is drawn each frame. */
function crate(s: Shape) {
  s.box(1.0, 0.72, 0.66, WOOD, [0, 0.38, 0], { round: 0.02 }).box(0.88, 0.04, 0.54, NIGHT, [0, 0.74, 0], { round: 0 })
  for (const y of [0.18, 0.42, 0.66]) s.box(1.06, 0.14, 0.72, '#c08a5c', [0, y, 0], { round: 0.015 })
}
const lantern = ([x, y, z]: Vec) => (s: Shape) => {
  s.ball(0.3, '#ffb868', [x, y, z], { scale: [1, 0.86, 1], glow: 0.75, fine: 16 }).tube(0.12, 0.12, 0.06, NIGHT, [x, y + 0.27, z]).tube(0.12, 0.12, 0.06, NIGHT, [x, y - 0.27, z]).tube(0.01, 0.01, 0.5, NIGHT, [x, y + 0.5, z], { sides: 5 })
  for (const k of [-0.12, 0, 0.12]) s.ring(Math.sqrt(0.09 - k * k * 1.3), 0.009, '#d98a3c', [x, y + k, z], { turn: [Math.PI / 2, 0, 0] })
}
function bunting(s: Shape, a: Vec, b: Vec, count: number) {
  const colors = [RED, CREAM, TEAL, GOLD, ROSE]
  for (let i = 0; i < count; i++) {
    const k = (i + 0.5) / count, drop = Math.sin(k * Math.PI) * 0.35
    const at: Vec = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - drop, a[2] + (b[2] - a[2]) * k]
    s.cone(0.17, 0.32, colors[i % 5]!, [at[0], at[1] - 0.16, at[2]], { ...tent, turn: [Math.PI, Math.atan2(a[0] - b[0], a[2] - b[2]) + Math.PI / 2, 0], scale: [1, 1, 0.15] })
  }
}
/** A house in the streets behind the square. */
const house = (w: number, h: number, wall: string, roof: string, seed: number) => (s: Shape) => {
  s.box(w, h, 1.6, wall, [0, h / 2, 0], { round: 0 })
  for (const side of [-1, 1]) s.box(w * 0.68, 0.12, 1.8, roof, [side * w * 0.26, h + w * 0.2, 0], { round: 0, turn: [0, 0, -side * 0.7] })
  s.add(gable(w, w * 0.42, 1.5), wall, [0, h, 0])
  for (let y = 0.7; y < h - 0.3; y += 0.85) for (let i = 0; i < 2; i++) s.box(0.34, 0.45, 0.04, '#ffd58a', [(i - 0.5) * w * 0.46, y, 0.81], { round: 0, glow: (Math.round(y * 7) + i + seed) % 3 ? 0.9 : 0.05 })
}
const tree = (r: number, color: string) => (s: Shape) => { s.tube(0.1, 0.14, 1, WOOD, [0, 0.5, 0], { sides: 7 }).ball(r, color, [0, 1 + r * 0.6, 0], { fine: 10 }).ball(r * 0.7, color, [r * 0.6, 0.9 + r * 0.4, 0.1], { fine: 8 }).ball(r * 0.65, color, [-r * 0.6, 1 + r * 0.3, 0.15], { fine: 8 }) }

const POSTS: Vec[] = [[-6.2, 4.7, 4.55], [6.2, 4.7, 4.55]]
function drawSquare(s: Shape) {
  s.with(bakery, [-4.45, 0.05, FRONT]).with(truck, [0.05, 0.05, FRONT]).with(club, [4.5, 0.05, FRONT])
  STALLS.forEach(([x, z], i) => {
    s.with(stall([ROSE, TEAL, PLUM][i]!, ['#a8506a', RED, GOLD][i]!), [x, 0.05, z + 1.45]).with(crate, chest(i)).with(lantern([x + (i - 1) * -0.1, 3.75, z + 1.2]))
  })
  for (const [x, y, z] of POSTS) s.tube(0.07, 0.1, y, NIGHT, [x, y / 2, z]).tube(0.22, 0.26, 0.2, NIGHT, [x, 0.14, z]).ball(0.24, '#ffe2a0', [x, y + 0.15, z], { glow: 1.3 }).cone(0.3, 0.2, NIGHT, [x, y + 0.45, z], { sides: 8 })
  // two barrels: one with a cushion for the chef, one with flowers
  for (const [x, z, h] of [[-5.9, 1.5, 1.0], [6.0, 1.6, 0.75]] as const) {
    s.tube(0.52, 0.52, h, '#a06a48', [x, 0.05 + h / 2, z], { sides: 16 }).tube(0.58, 0.58, h * 0.42, '#b07a55', [x, 0.05 + h / 2, z], { sides: 16 })
    for (const y of [0.14, 0.86]) s.ring(0.535, 0.028, STEEL, [x, 0.05 + h * y, z], { turn: [Math.PI / 2, 0, 0], ...METAL })
  }
  s.ball(0.55, RED, [-5.9, 1.08, 1.5], { scale: [1, 0.16, 1], rough: 1 })
  for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.42 * Math.sqrt(i / 11); s.ball(0.15, [ROSE, GOLD, CREAM, '#7cb765'][i % 4]!, [6.0 + Math.cos(a) * r, 0.98 - r * 0.2, 1.6 + Math.sin(a) * r], { fine: 7 }) }
}
function drawBackdrop(s: Shape) {
  s.box(13.8, 0.6, 10.6, '#4c3d68', [0, -0.31, 0], { round: 0.18, smooth: 3 })
  // cobbles in curved rows
  const stones = [STONE, '#9a8cb4', '#82749c', '#a296b8']
  for (let row = 0; row < 17; row++) for (let i = 0; i < 20; i++) s.box(0.62, 0.08, 0.56, stones[(row * 7 + i * 5 + ((row * i) % 3)) % 4]!, [-6.4 + (row % 2) * 0.33 + i * 0.658, 0.02 + ((row * 3 + i * 7) % 5) * 0.005, -4.75 + row * 0.6], { round: 0, rough: 0.5 })
  // strings of light: along the sides, and in front of the roofs
  const [left, right] = POSTS as [Vec, Vec]
  s.with(fairyLights([-6.2, 4.75, 4.5], [-6.3, 4.0, FRONT + 0.1], 16, 0.4)).with(fairyLights([6.2, 4.75, 4.5], [6.45, 4.5, FRONT + 0.1], 16, 0.4)).with(fairyLights([-2.7, 4.35, FRONT + 0.2], [2.6, 4.45, FRONT + 0.2], 20, 0.3))
  bunting(s, [left[0], 4.3, left[2]], [-6.3, 3.6, FRONT + 0.1], 14)
  bunting(s, [right[0], 4.3, right[2]], [6.45, 4.0, FRONT + 0.1], 14)
  // the town behind the square, lower than the square and half in the dusk
  const homes: [number, number, number, number, string, string][] = [
    [-8.6, -7.6, 2.3, 2.6, '#7d6296', '#54406f'], [-5.6, -8.8, 2.6, 3.4, '#8a6a92', '#5b4272'], [-2.2, -8.2, 2.2, 2.9, '#6f5a90', '#4d3a69'], [0.9, -9.2, 2.6, 3.8, '#80648f', '#583f6e'], [4.1, -8.3, 2.2, 2.8, '#75608f', '#503c6b'], [7.2, -9.0, 2.6, 3.5, '#846690', '#5a4170'], [10.0, -7.4, 2.2, 2.5, '#74588a', '#4f3a69'], [-11.4, -6.0, 2.2, 2.7, '#765d90', '#523d6c'],
  ]
  homes.forEach(([x, z, w, h, wall, roof], i) => s.with(house(w, h, wall, roof, i), [x, -0.62, z], x * -0.03))
  for (const [x, z, r] of [[-10.2, -3.4, 0.9], [-9.0, -0.4, 0.7], [9.4, -4.2, 0.95], [10.2, -0.8, 0.75], [8.6, 6.4, 0.7], [-3.9, -6.6, 0.7], [2.7, -6.7, 0.75]] as const) s.with(tree(r, z < -6 ? '#4f5f7a' : '#5b7a72'), [x, -0.62, z])
  s.box(1.3, 0.3, 2.4, '#5a497a', [-7.3, -0.5, 3.6], { round: 0.05 })
}
/** The triangle under a roof. */
function gable(width: number, height: number, depth: number) {
  const outline = new THREE.Shape([new THREE.Vector2(-width / 2, 0), new THREE.Vector2(width / 2, 0), new THREE.Vector2(0, height)])
  return new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2)
}

const board = (words: string, back: string, ink: string) => (pen: CanvasRenderingContext2D) => {
  pen.clearRect(0, 0, 512, 128)
  pen.fillStyle = back; pen.beginPath(); pen.roundRect(4, 4, 504, 120, 30); pen.fill()
  pen.fillStyle = ink; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = '78px "Lilita One", system-ui, sans-serif'; pen.fillText(words, 256, 68)
}
const off = new THREE.Color(0.34, 0.3, 0.4), full = new THREE.Color('#ffffff')

function build(kit: Kit) {
  const set = new StageSet(kit, '#4a3b69')
  set.solid(drawSquare)
  set.flat(drawBackdrop)
  const sign = { font: NEON_FONT, lit: true }
  const signs = [
    set.picture([1.9, 0.48], [512, 128], board('Bakery', '#a8506a', '#fff3dc'), [-3.25, 3.52 + 0.05, FRONT + 0.06], sign),
    set.picture([3.3, 0.72], [1280, 280], neon(PINK), [0.4, 3.5, FRONT + 0.2], sign),
    set.picture([2.5, 0.72], [1280, 280], neon(MINT_GLOW, 'The Club'), [4.5, 4.08, FRONT + 0.14], sign),
  ]
  let colour = PINK
  const houses = [set.lamp('#ffc478', 7, [-4.2, 2.6, -2.5]), set.lamp('#ffb45e', 7, [0.3, 2.4, -2.5]), set.lamp('#c77dff', 7, [4.6, 2.6, -2.5])]
  const { glow, shade } = set
  const DARK = '#1b1236'

  kit.define('crate-lid', (s) => { for (const z of [0.12, 0.36, 0.6]) s.box(1.08, 0.07, 0.22, '#d09a6a', [0, 0.035, z], { round: 0 }); s.box(0.1, 0.05, 0.7, WOOD, [-0.36, 0.09, 0.36], { round: 0 }).box(0.1, 0.05, 0.7, WOOD, [0.36, 0.09, 0.36], { round: 0 }) }, 3)

  return {
    root: set.root,
    update(kit: Kit, frame: Frame, each: number[]) {
      const { scene, t, wall, lit, calm, wearing } = frame
      const wanted = itemOf(wearing.neon)?.colour ?? PINK
      if (wanted !== colour) { colour = wanted; signs[1]!.redraw(neon(colour)) }
      for (const { color } of signs) color.lerpColors(off, full, lit)
      houses.forEach((lamp, i) => { lamp.intensity = [15, 15, 18][i]! * lit * (each[i] ?? 1) })
      STALLS.forEach((_, i) => {
        const [x, y, z] = chest(i), { open, jam } = openAt(scene.stations[i]!, t, calm)
        kit.put('crate-lid', [x + jam, y + 0.76, z - 0.36], { turn: [-open * 1.8, 0, 0] })
      })
      // Candles don't need the power station.
      for (const [i, [x, z]] of STALLS.entries()) kit.spark([x + 1.0, TOP + 0.17, z + 2.0], 0.05 + (calm ? 0 : Math.sin(wall * 9 + i * 2) * 0.005), '#ffd27a', 1.8)
      drawFireworks(kit, frame)

      glow.begin()
      glow.put([-1, -0.6, -6.6], 26, 7, '#ff9a6a', mix(0.05, 0.42, lit))
      glow.put([-9.5, -0.6, 3], 8, 9, '#ff8f7a', mix(0.04, 0.32, lit))
      glow.put([3, -0.6, 8.4], 17, 7, '#c77dff', mix(0.06, 0.24, lit))
      glow.put([9.6, -0.6, 1], 7, 11, '#7f8cff', 0.24)
      for (const [x, z] of STALLS) glow.put([x, 0.1, z + 2.6], 3.6, 3.2, '#ffb868', 0.22 * lit)
      glow.end()
      shade.begin()
      for (const [x, z] of STALLS) shade.put([x, 0.074, z + 1.45], 3.3, 2.4, DARK)
      shade.put([0, 0.074, FRONT + 0.2], 13.4, 1.8, DARK)
      shade.put([-5.9, 0.074, 1.5], 1.8, 1.8, DARK)
      shade.put([6.0, 0.074, 1.6], 1.8, 1.8, DARK)
      set.feet(DARK)
      shade.end()
    },
    dispose() { set.dispose() },
  }
}

export const town: Place = {
  name: 'The town square',
  layout,
  mood: {
    background: '#5a4480', backgroundDark: '#201b45', sky: '#d9c2ff', ground: '#9a5f7a', lamp: '#ffc27a',
    moon: { color: '#ffae8c', from: [-10, 11, 8], lit: 1.35, dark: 0.45 },
    skyLit: 0.95, skyDark: 0.22, lampLit: 34, beam: 0.35, thunder: false,
    shine: { color: '#4a3568', lit: 0.45, dark: 0.09 }, rim: { color: [0.2, 0.13, 0.32], lit: 0.35, dark: 0.9 },
  },
  lamps: STALLS.map(([x, z], i) => ({ at: [x + (i - 1) * -0.1, 3.75, z + 1.2] as Vec, aim: [x, 0, z + 1.3] as Vec })),
  view: {
    azimuth: 0.2, polar: 1.1, fov: 24, target: [0, 1.6, -0.6],
    frame: [[-6.7, -0.5, 5.0], [6.7, -0.5, 5.0], [6.7, -0.4, -5.2], [-6.5, 5.0, 4.5], [6.5, 5.0, 4.5], [6.5, 5.3, -4.5], [-6.4, 5.8, -4.5]],
    core: [[-6.3, 0.4, 1.6], [5.3, 0.4, 2], [0.1, 0.4, 2.6], [-5.2, 3.1, 0.2], [5.3, 3.1, 0.2], [-5.4, 3, -3.6], [5.4, 3, -3.6]],
    sign: [[-3.4, 4.6, FRONT], [6.0, 4.75, FRONT]],
  },
  air: () => new Motes({ low: [-7, 0.2, -4], high: [7, 6.5, 5], colors: ['#ff8fb0', '#ffe49a', '#7fe0c3', '#ffffff', '#9db4ff'], count: 90, size: 0.1, fall: 0.28 }),
  build,
}
