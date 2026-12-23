/** Week 2. A golden afternoon in the dining room: guests at tables, sun through the windows, and recipes in the cellar. */
import type { Frame } from '../kit/frame.ts'
import { CREAM, NIGHT, pendant, plant, STEEL, wall, WOOD } from '../kit/furniture.ts'
import type { Kit } from '../kit/kit.ts'
import { ease, type Vec } from '../kit/math.ts'
import { StageSet } from '../kit/set.ts'
import { GLOSS, METAL, type Shape } from '../kit/shape.ts'
import { Motes } from '../kit/weather.ts'
import { openAt } from './doors.ts'
import { lanes, tableStation, TICKETS, type Layout } from './layout.ts'
import type { Place } from './place.ts'

const TOP = 1.1
/** Where each robot stands. The middle table is closer to the viewer. */
const TABLES = [[-3.3, -1.75], [0.15, -0.95], [3.55, -1.75]] as const
const DRAWERS = [-2.5, -0.95, 0.6] as const
const BACK = -4.55
const SAGE = '#6f9468', HONEY = '#c98b52', DARK_WOOD = '#8a5638', MUSTARD = '#e3a93f', CORAL = '#d9694f'
const PAINT = { low: SAGE, groove: '#5b7d56', high: '#f6dcaa', rail: CREAM, cap: DARK_WOOD, foot: '#54724f' }

const walk = lanes([[-4.55, 0.05, -5.9], [-4.55, 0.05, -4.3], [-5.35, 0.05, -2.6], [-5.35, 0.05, 1.6]], 3.35, 4.2, -1)

const station = (i: number) => {
  const [x, z] = TABLES[i]!
  return tableStation({ x, z, top: TOP, seat: 0.68, stoolYaw: Math.PI + 0.3, keeps: { x: DRAWERS[i]! + (i === 2 ? 0.35 : 0), z: -3.15, handle: [DRAWERS[i]!, 1.2, BACK + 0.55] }, walk })
}
const layout: Layout = {
  stations: [station(0), station(1), station(2)],
  top: TOP, visits: 'sit',
  chef: { at: [5.25, 1.1, 1.25], yaw: -0.6, tickets: TICKETS.beside },
}

/** A cloth that hangs over an oval table. */
function table(s: Shape) {
  s.tube(0.13, 0.17, 0.9, DARK_WOOD, [0, 0.5, 0]).tube(0.42, 0.55, 0.09, DARK_WOOD, [0, 0.09, 0])
  s.tube(1, 1.04, 0.3, '#fff6e4', [0, 0.94, 0], { sides: 36, scale: [1.3, 1, 1], rough: 0.95 }).tube(1.045, 1.05, 0.05, CORAL, [0, 0.82, 0], { sides: 36, scale: [1.3, 1, 1], rough: 0.95 })
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; s.tube(0.035, 0.05, 0.27, '#f0dfc0', [Math.cos(a) * 1.325, 0.94, Math.sin(a) * 1.02], { sides: 5, rough: 0.95 }) }
  // a small vase, off to the side where no hands go
  s.tube(0.055, 0.08, 0.2, '#7fb3c9', [-1.0, TOP + 0.1, 0.35], GLOSS)
  for (const [x, y, z, c] of [[-1.05, 0.34, 0.33, CORAL], [-0.93, 0.38, 0.38, '#ffe49a'], [-0.99, 0.43, 0.3, '#fffaf0']] as const) s.ball(0.075, c, [x, TOP + y, z], { fine: 7 }).tube(0.01, 0.01, 0.2, '#68935b', [x * 0.99, TOP + y - 0.12, z], { sides: 4 })
  s.tube(0.17, 0.19, 0.04, NIGHT, [-0.86, TOP + 0.02, -0.1]).dome(0.15, 0.5, '#e9bb4f', [-0.86, TOP + 0.04, -0.1], METAL).ball(0.03, STEEL, [-0.86, TOP + 0.21, -0.1], METAL)
}
/** Bentwood: a round seat and a hoop, so you still see who sits in it. */
function chair(s: Shape) {
  s.tube(0.4, 0.38, 0.09, HONEY, [0, 0.56, 0], { sides: 22 }).tube(0.36, 0.38, 0.07, MUSTARD, [0, 0.63, 0], { sides: 22, rough: 0.95 })
  for (const [x, z] of [[-0.28, -0.24], [0.28, -0.24], [-0.28, 0.26], [0.28, 0.26]] as const) s.tube(0.035, 0.03, 0.54, DARK_WOOD, [x, 0.28, z])
  s.ring(0.36, 0.035, DARK_WOOD, [0, 1.0, 0.36], { arc: Math.PI, turn: [0.12, 0, 0] })
  for (const x of [-0.36, 0.36]) s.tube(0.035, 0.035, 0.44, DARK_WOOD, [x, 0.79, 0.34])
  s.ring(0.24, 0.022, HONEY, [0, 0.26, 0], { turn: [Math.PI / 2, 0, 0] })
}
/** A door on the back wall that stands open to a bright street. */
function entrance(s: Shape) {
  s.box(1.9, 3.3, 0.12, '#ffe2a0', [0, 1.65, 0.1], { round: 0, glow: 0.55, battery: true })
  for (const side of [-1, 1]) s.box(0.17, 3.5, 0.36, CREAM, [side * 1.02, 1.75, 0.08], { round: 0.03 })
  s.box(2.4, 0.2, 0.42, CREAM, [0, 3.5, 0.08], { round: 0.04, smooth: 2 }).box(1.9, 0.08, 0.7, DARK_WOOD, [0, 0.05, 0.36], { round: 0.02 })
  s.with((d) => {
    d.box(1.7, 3.1, 0.1, '#4f7f88', [0.85, 1.65, 0], { round: 0.03 })
    for (const x of [0.48, 1.22]) d.box(0.56, 1.2, 0.12, '#ffeab8', [x, 2.3, 0], { round: 0.02, glow: 0.2, battery: true })
    d.box(1.3, 0.9, 0.13, '#43707a', [0.85, 0.85, 0], { round: 0.02 }).ball(0.07, '#e9bb4f', [1.55, 1.5, 0.09], METAL)
  }, [-0.92, 0, 0.28], -1.28)
}
/** Small drawers full of recipe cards. The ones the robots use are drawn each frame. */
function cardDrawers(s: Shape) {
  s.box(4.75, 2.0, 0.86, DARK_WOOD, [0, 1.05, 0], { round: 0.05, smooth: 2 }).box(4.95, 0.12, 1.0, HONEY, [0, 2.1, 0.02], { round: 0.04, smooth: 2 })
  for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) {
    if (row === 1 && i % 3 === 1) continue
    const x = -2.07 + i * 0.5175, y = 1.75 - row * 0.45
    s.box(0.47, 0.39, 0.06, HONEY, [x, y, 0.44], { round: 0.025 }).box(0.22, 0.12, 0.02, '#fff6e0', [x, y + 0.06, 0.475], { round: 0 }).ball(0.032, '#e9bb4f', [x, y - 0.1, 0.49], { fine: 6, ...METAL })
  }
}
/** Steps that go down into the light of the cellar, with a rail around them. */
function cellar(s: Shape) {
  s.box(2.1, 0.02, 1.5, '#1c1220', [0, 0.075, 0], { round: 0 })
  for (let i = 0; i < 5; i++) s.box(0.36, 0.03, 1.3, ['#e9b878', '#c98f58', '#9a6844', '#6a4436', '#3f2a2c'][i]!, [0.8 - i * 0.4, 0.1 - i * 0.004, 0], { round: 0 })
  s.box(2.3, 0.1, 0.12, DARK_WOOD, [0, 0.12, -0.78]).box(2.3, 0.1, 0.12, DARK_WOOD, [0, 0.12, 0.78]).box(0.12, 0.1, 1.5, DARK_WOOD, [-1.1, 0.12, 0])
  for (const [x, z] of [[-1.1, 0.78], [0, 0.78], [1.1, 0.78], [-1.1, -0.78]] as const) s.tube(0.05, 0.05, 1.0, HONEY, [x, 0.55, z]).ball(0.08, '#e9bb4f', [x, 1.08, z], { fine: 8, ...METAL })
  s.tube(0.04, 0.04, 2.2, HONEY, [0, 0.95, 0.78], { turn: [0, 0, Math.PI / 2] }).tube(0.03, 0.03, 2.2, HONEY, [0, 0.55, 0.78], { turn: [0, 0, Math.PI / 2] }).tube(0.04, 0.04, 1.56, HONEY, [-1.1, 0.95, 0], { turn: [Math.PI / 2, 0, 0] })
}
/** A window with curtains, in a wall along z. */
function sunWindow(s: Shape) {
  for (const z of [-1.2, 0, 1.2]) s.box(0.2, 2.9, 0.12, CREAM, [0, 2.75, z])
  for (const y of [1.36, 2.9, 4.14]) s.box(0.2, 0.12, 2.5, CREAM, [0, y, 0])
  s.box(0.5, 0.13, 2.8, CREAM, [-0.12, 1.3, 0], { round: 0.05, smooth: 2 }).tube(0.045, 0.045, 3.4, '#e9bb4f', [-0.24, 4.36, 0], { turn: [Math.PI / 2, 0, 0], ...METAL })
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) s.tube(0.09, 0.1, 2.95, MUSTARD, [-0.24 - (i % 2) * 0.05, 2.85, side * (1.22 + i * 0.13)], { sides: 8, rough: 0.95 })
    s.ring(0.27, 0.05, CORAL, [-0.25, 2.3, side * 1.42], { turn: [Math.PI / 2, 0, 0], scale: [0.65, 1, 1] })
  }
}

function drawRoom(s: Shape) {
  s.with(wall(12.4, 4.7, PAINT), [0, 0, -5.1])
  // the right wall: low panelling, and three windows with posts between them
  const X = 6.1
  s.box(0.24, 1.3, 10.2, SAGE, [X, 0.65, 0]).box(0.24, 0.42, 10.2, PAINT.high, [X, 4.42, 0]).box(0.46, 0.2, 10.4, DARK_WOOD, [X, 4.75, 0], { round: 0.08, smooth: 2, ...GLOSS })
  for (const [z, w] of [[-4.75, 0.7], [-1.75, 0.55], [1.25, 0.55], [4.4, 1.4]] as const) s.box(0.24, 3.1, w, PAINT.high, [X, 2.8, z])
  for (let z = -4.6; z < 5; z += 0.62) s.box(0.03, 1.1, 0.035, PAINT.groove, [X - 0.13, 0.68, z], { round: 0.01 })
  for (const z of [-3.15, -0.25, 2.65]) s.with(sunWindow, [X, 0, z])
  s.with(entrance, [-4.55, 0, -5.02]).with(cardDrawers, [-0.95, 0, BACK]).with(cellar, [2.95, 0, -4.05])
  // things on top of the drawers
  s.with(plant('#d9694f'), [-3.0, 2.16, BACK], 0, 1.1).with(plant(CREAM), [1.0, 2.16, BACK], 0, 0.85)
  for (const [i, c] of ([CORAL, '#5f8fa0', MUSTARD, SAGE] as const).entries()) s.box(0.11, 0.42 + (i % 2) * 0.06, 0.32, c, [-0.9 + i * 0.13, 2.38, BACK], { round: 0.02 })
  s.tube(0.2, 0.24, 0.1, DARK_WOOD, [-1.9, 2.21, BACK]).ball(0.21, '#7fb3c9', [-1.9, 2.5, BACK], { fine: 14 }).ring(0.25, 0.02, '#e9bb4f', [-1.9, 2.5, BACK], { turn: [0.3, 0.6, 0], ...METAL })
  // the hatch to the kitchen, with a shelf that keeps plates warm
  s.box(2.1, 1.35, 0.1, '#ffb45e', [4.6, 2.45, -4.97], { round: 0, glow: 0.5 }).box(2.5, 0.14, 0.9, STEEL, [4.6, 1.5, -4.62], { round: 0.03, ...METAL }).box(2.4, 0.2, 0.3, DARK_WOOD, [4.6, 3.2, -4.92], { round: 0.03 })
  for (const x of [3.48, 5.72]) s.box(0.16, 1.7, 0.3, DARK_WOOD, [x, 2.4, -4.92], { round: 0.03 }).box(0.12, 0.5, 0.6, DARK_WOOD, [x, 1.22, -4.7])
  // tables, chairs, and a sideboard where the chef naps in the sun
  for (const [x, z] of TABLES) s.with(table, [x, 0.05, z + 1.45]).with(chair, [x, 0.05, z + 3.1], 0.3 * -1)
  s.box(1.3, 0.95, 2.2, DARK_WOOD, [5.3, 0.55, 1.2], { round: 0.06, smooth: 2 }).box(1.44, 0.1, 2.34, HONEY, [5.3, 1.05, 1.2], { round: 0.04, smooth: 2 }).box(0.9, 0.06, 0.95, CORAL, [5.25, 1.11, 1.25], { round: 0.025, smooth: 2, rough: 1 })
  for (const z of [0.68, 1.72]) s.box(0.05, 0.66, 0.92, HONEY, [4.64, 0.55, z], { round: 0.02 }).ball(0.045, '#e9bb4f', [4.6, 0.6, z + (z < 1.2 ? 0.34 : -0.34)], METAL)
  s.with(plant('#7fb3c9'), [5.5, 1.1, 2.1], 0, 0.8)
  // a coat stand and a palm by the open sides
  s.tube(0.04, 0.05, 2.3, DARK_WOOD, [-5.6, 1.2, -4.2]).tube(0.28, 0.32, 0.07, DARK_WOOD, [-5.6, 0.09, -4.2])
  for (const a of [0.4, 2.5, 4.6]) s.tube(0.025, 0.025, 0.4, DARK_WOOD, [-5.6 + Math.cos(a) * 0.15, 2.2, -4.2 + Math.sin(a) * 0.15], { turn: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9] })
  s.ball(0.24, '#a0476a', [-5.42, 1.75, -4.05], { scale: [0.7, 1.9, 0.7], rough: 1 })
  s.tube(0.34, 0.25, 0.5, CORAL, [5.35, 0.3, 4.2])
  for (let i = 0; i < 9; i++) { const a = i * 0.698; s.ball(0.5, i % 2 ? '#5fa05a' : '#7cb765', [5.35 + Math.cos(a) * 0.48, 1.12 + (i % 3) * 0.26, 4.2 + Math.sin(a) * 0.48], { scale: [1, 0.12, 0.3], turn: [0, -a, 0.75], fine: 9 }) }
  // paintings between the door and the hatch
  for (const [x, w, c] of [[-2.35, 0.95, '#7fb3c9'], [-0.95, 1.2, '#e39a6a'], [0.55, 0.95, '#8fae78']] as const) s.box(w, 0.95, 0.07, '#b9823f', [x, 3.45, -4.95], { round: 0.03 }).box(w - 0.18, 0.77, 0.08, c, [x, 3.45, -4.94], { round: 0.01 }).ball(0.16, '#fff1c4', [x + 0.12, 3.6, -4.91], { scale: [1, 1, 0.15] }).ball(0.3, '#5d7f55', [x - 0.12, 3.14, -4.91], { scale: [1.2, 0.5, 0.12] })
  for (const [x, z] of TABLES) s.with(pendant(4.35, 6.0, SAGE, '#ffe49a'), [x, 0, z + 1.45])
}

function drawFloor(s: Shape) {
  s.box(13.4, 0.6, 10.4, '#8d5f45', [0, -0.31, 0], { round: 0.18, smooth: 3 })
  // boards of different lengths and browns
  const browns = ['#d9a066', '#cf9259', '#e0ab72', '#c98a52']
  for (let row = 0; row < 14; row++) {
    let x = -6.1
    for (let i = 0; x < 6; i++) { const w = Math.min([2.6, 3.4, 1.9][(row * 2 + i) % 3]!, 6.05 - x); s.box(w - 0.03, 0.08, 0.69, browns[(row * 3 + i * 5) % 4]!, [x + w / 2, 0.02, -4.65 + row * 0.715], { round: 0.02, rough: 0.42 }); x += w }
  }
  // a carpet that ties the tables together, and lanterns outside
  s.tube(1, 1, 0.03, '#a8503f', [0.1, 0.07, 0.9], { sides: 44, scale: [5.1, 1, 2.55], rough: 1 }).tube(1, 1, 0.032, '#e7bd72', [0.1, 0.073, 0.9], { sides: 44, scale: [4.8, 1, 2.32], rough: 1 }).tube(1, 1, 0.034, '#bd5e48', [0.1, 0.076, 0.9], { sides: 44, scale: [4.62, 1, 2.18], rough: 1 })
}

const letters = (pen: CanvasRenderingContext2D) => {
  pen.clearRect(0, 0, 512, 110)
  pen.fillStyle = '#3d5a40'; pen.beginPath(); pen.roundRect(4, 4, 504, 102, 18); pen.fill()
  pen.strokeStyle = '#ffe49a'; pen.lineWidth = 5; pen.beginPath(); pen.roundRect(14, 14, 484, 82, 12); pen.stroke()
  pen.fillStyle = '#fff3dc'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = '54px "Lilita One", system-ui, sans-serif'; pen.fillText('Dining room', 256, 58)
}
const cellarSign = (pen: CanvasRenderingContext2D) => {
  pen.fillStyle = '#6a4436'; pen.beginPath(); pen.roundRect(2, 2, 252, 92, 14); pen.fill()
  pen.fillStyle = '#ffe49a'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = '46px "Lilita One", system-ui, sans-serif'; pen.fillText('Cellar ↓', 128, 51)
}

function build(kit: Kit) {
  const set = new StageSet(kit, '#d3ad7c', false)
  set.solid(drawRoom)
  set.flat(drawFloor)
  set.picture([2.7, 0.58], [512, 110], letters, [-0.95, 4.36, -4.94], { font: '54px "Lilita One"' })
  set.picture([1.15, 0.43], [256, 96], cellarSign, [2.4, 2.35, -4.95], { font: '46px "Lilita One"' })
  const sun = set.shaft([-3.15, -0.25, 2.65].map((z) => [[5.95, 4.05, z - 1.15], [5.95, 4.05, z + 1.15], [5.95, 1.42, z + 1.15], [5.95, 1.42, z - 1.15]] as const), [-1.05, -0.3], '#ffbf66')
  const hatch = set.lamp('#ffb45e', 6, [4.6, 2.6, -3.9])
  const below = set.lamp('#ffb866', 3.5, [2.6, 0.6, -4.05])
  const { glow, shade } = set
  const DARK = '#3a1c14'

  kit.define('card-drawer', (s) => {
    s.box(0.47, 0.39, 0.06, '#dba066', [0, 0, 0], { round: 0.025 }).box(0.22, 0.12, 0.02, '#fff6e0', [0, 0.06, 0.035], { round: 0 }).ball(0.035, '#e9bb4f', [0, -0.1, 0.05], { fine: 7, ...METAL })
    s.box(0.4, 0.05, 0.8, WOOD, [0, -0.15, -0.4]).box(0.03, 0.28, 0.8, WOOD, [-0.2, -0.04, -0.4]).box(0.03, 0.28, 0.8, WOOD, [0.2, -0.04, -0.4])
    for (let i = 0; i < 8; i++) s.box(0.34, 0.27, 0.02, i % 3 ? '#fffaf0' : '#ffe0a0', [0, 0.02 + (i % 2) * 0.03, -0.1 - i * 0.085], { turn: [-0.15, 0, 0] })
  }, 3)

  return {
    root: set.root,
    update(kit: Kit, { scene, t, lit, dark, calm }: Frame) {
      const night = 1 - lit
      hatch.intensity = 22 * lit
      below.intensity = 7 * lit + 1
      sun.opacity = 0.13 + 0.1 * (dark === null ? 0 : ease((dark - 200) / 1200)) * night
      DRAWERS.forEach((x, i) => {
        const { open, jam } = openAt(scene.stations[i]!, t, calm)
        kit.put('card-drawer', [x + jam, 1.3, BACK + 0.44 + open * 0.62])
      })
      TABLES.forEach(([x, z]) => kit.spark([x, 4.4, z + 1.45], 0.13, '#ffd98f', 0.08 + 1.2 * lit))

      glow.begin()
      glow.put([-6, -0.6, -8.6], 14, 7, '#ffd27a', 0.35)
      glow.put([2, -0.6, 8.2], 18, 8, '#ffc561', 0.3)
      glow.put([10.5, -0.6, 1], 9, 16, '#ffe0a0', 0.4)
      glow.put([-9.4, -0.6, 2], 7, 11, '#ff9a5a', 0.22)
      glow.end()
      shade.begin()
      for (const [x, z] of TABLES) { shade.put([x, 0.1, z + 1.45], 3.4, 2.7, DARK); shade.put([x, 0.102, z + 3.1], 1.25, 1.25, DARK) }
      shade.put([-0.95, 0.07, -4.2], 6, 2, DARK)
      shade.put([5.2, 0.072, 1.2], 2.4, 3.3, DARK)
      shade.put([5.35, 0.072, 4.2], 1.5, 1.5, DARK)
      set.feet(DARK)
      shade.end()
    },
    dispose() { set.dispose() },
  }
}

export const diningRoom: Place = {
  name: 'The dining room',
  layout,
  mood: {
    background: '#e0b57c', backgroundDark: '#5b4858', sky: '#fff1dc', ground: '#a8785c', lamp: '#ffd08a',
    moon: { color: '#ffd59a', from: [11, 9.5, 5.5], lit: 2.5, dark: 0.55 },
    skyLit: 1.15, skyDark: 0.2, lampLit: 9, beam: 0.3, thunder: false,
    shine: { color: '#6d5136', lit: 0.4, dark: 0.1 }, rim: { color: [0.16, 0.14, 0.26], lit: 0.2, dark: 0.9 },
  },
  lamps: TABLES.map(([x, z]) => ({ at: [x, 4.3, z + 1.45] as Vec, aim: [x, 0, z + 1.2] as Vec })),
  view: {
    azimuth: -0.52, polar: 1.04, fov: 24, target: [0, 1.4, -0.6],
    frame: [[6.4, -0.6, 4.6], [-5.6, -0.4, 4.4], [-6.6, -0.4, -5.2], [6.3, 4.9, 4.4], [6.4, 4.95, -5.2], [-6.4, 4.95, -5.2]],
    core: [[-4.6, 0.4, 2], [5.4, 0.4, 2], [0.2, 0.4, 2.9], [-4.4, 3.1, 0], [5.4, 3.1, 0.6], [-4.4, 2.9, -4.4], [4.6, 2.9, -4.4]],
    sign: [[-5.4, 4.9, -5.1], [5.6, 4.9, -5.1]],
  },
  air: () => new Motes({ low: [-5.5, 0.4, -4.4], high: [5.8, 4.3, 4.6], colors: ['#ffeab0', '#fff6da', '#ffd27a'], count: 110, size: 0.055, fall: 0.05 }),
  build,
}
