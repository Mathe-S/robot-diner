/** Week 3. A grey morning in the back office: drizzle behind the blinds, a board full of clues, and work that comes in on carts. */
import type { Frame } from '../kit/frame.ts'
import { NIGHT, plant, STEEL, wall } from '../kit/furniture.ts'
import type { Kit } from '../kit/kit.ts'
import { ease, type Vec } from '../kit/math.ts'
import { StageSet } from '../kit/set.ts'
import { GLOSS, METAL, type Shape } from '../kit/shape.ts'
import { Rain } from '../kit/weather.ts'
import { openAt } from './doors.ts'
import { lanes, tableStation, TICKETS, type Layout } from './layout.ts'
import type { Place } from './place.ts'

const TOP = 1.1
/** Where each robot stands. The tasting table is in the middle. */
const DESKS = [[-3.3, -1.35], [0.1, -1.0], [3.45, -1.35]] as const
/** The cabinets stand side by side. These are the ones the robots use. */
const CABINET = 0.78
const CABINETS = [-2.89, -0.55, 2.57] as const
const BACK = -4.5
const SLATE = '#5d7390', WALNUT = '#7a5342', OAK = '#b98a63', FILE = '#8fa0ae', FILE_LIGHT = '#a5b4c0', MUSTARD = '#e3a93f', RED = '#d2485f', GREEN = '#3d7a68', PAPER = '#fffaf0'
const PAINT = { low: SLATE, groove: '#4d627d', high: '#ccd6de', rail: '#eef2f5', cap: '#3c4b63', foot: '#475a73' }

const walk = lanes([[4.95, 0.05, -5.9], [4.95, 0.05, -4.3], [5.75, 0.05, -2.6], [5.75, 0.05, 1.6]], 3.35, 4.2)
const station = (i: number) => {
  const [x, z] = DESKS[i]!, drawer = CABINETS[i]!
  return tableStation({ x, z, top: TOP, seat: 0.67, stoolYaw: Math.PI - 0.3, keeps: { x: drawer, z: -3.0, handle: [drawer, 1.36, BACK + 0.62] }, walk })
}
const layout: Layout = {
  stations: [station(0), station(1), station(2)],
  top: TOP, visits: 'carts',
  chef: { at: [-5.0, 0.83, 3.35], yaw: 0.75, tickets: TICKETS.paws },
}

const lamp = (x: number, z: number) => (s: Shape) => {
  s.tube(0.15, 0.17, 0.05, '#c9a04c', [x, TOP + 0.03, z], METAL).tube(0.022, 0.022, 0.42, '#c9a04c', [x, TOP + 0.24, z], METAL)
  s.tube(0.13, 0.17, 0.5, '#2f8a68', [x, TOP + 0.5, z], { turn: [0, 0, Math.PI / 2], ...GLOSS }).tube(0.1, 0.1, 0.44, '#fff0c0', [x, TOP + 0.44, z], { turn: [0, 0, Math.PI / 2], glow: 1.2 })
}
function desk(s: Shape) {
  s.box(2.36, 0.12, 1.5, OAK, [0, TOP - 0.06, 0], { round: 0.04, smooth: 2, rough: 0.4 }).box(1.5, 0.76, 0.1, WALNUT, [0, 0.62, 0.5], { round: 0.02 })
  for (const x of [-0.9, 0.9]) {
    s.box(0.5, 0.98, 1.32, WALNUT, [x, 0.52, 0], { round: 0.03 })
    for (const y of [0.3, 0.62, 0.9]) s.box(0.4, 0.24, 0.05, '#8d6350', [x, y, 0.67], { round: 0.02 }).box(0.14, 0.035, 0.04, '#d9b566', [x, y + 0.02, 0.71], { round: 0, ...METAL })
  }
}
/** White cloth, small bowls, spoons in a glass: here the panel tastes. */
function tastingTable(s: Shape) {
  s.box(2.42, 0.1, 1.56, '#fbfcfd', [0, TOP - 0.05, 0], { round: 0.04, smooth: 2, rough: 0.95 })
  for (const z of [-0.77, 0.77]) s.box(2.4, 0.5, 0.05, '#eef2f5', [0, TOP - 0.3, z], { round: 0, rough: 0.95 }).box(2.4, 0.05, 0.06, '#6f95c2', [0, TOP - 0.5, z], { round: 0, rough: 0.95 })
  for (const x of [-1.2, 1.2]) s.box(0.05, 0.5, 1.54, '#eef2f5', [x, TOP - 0.3, 0], { round: 0, rough: 0.95 }).box(0.06, 0.05, 1.54, '#6f95c2', [x, TOP - 0.5, 0], { round: 0, rough: 0.95 })
  for (const x of [-1.05, 1.05]) for (const z of [-0.6, 0.6]) s.box(0.1, 1, 0.1, WALNUT, [x, 0.52, z], { round: 0.02 })
  ;[[-1.02, RED], [-0.76, MUSTARD], [-1.02, GREEN]].forEach(([x, c], i) => s.tube(0.115, 0.07, 0.09, '#7fb3c9', [x as number, TOP + 0.045, -0.5 + i * 0.27], GLOSS).tube(0.095, 0.095, 0.02, c as string, [x as number, TOP + 0.085, -0.5 + i * 0.27], GLOSS))
  s.tube(0.085, 0.07, 0.24, '#dfe9f0', [1.02, TOP + 0.12, -0.5], GLOSS)
  for (const a of [-0.3, 0, 0.35]) s.pill(0.014, 0.34, STEEL, [1.02 + a * 0.25, TOP + 0.34, -0.5], { turn: [0, 0, -a], ...METAL }).ball(0.045, STEEL, [1.02 + a * 0.44, TOP + 0.53, -0.5], { scale: [1, 1.3, 0.4], fine: 7, ...METAL })
}
/** Steel cabinets. The drawers that open are drawn each frame. */
function cabinets(s: Shape) {
  for (let i = 0; i < 9; i++) {
    const x = -3.67 + i * CABINET
    s.box(CABINET - 0.04, 2.02, 1.0, FILE, [x, 1.07, 0], { round: 0.03, metal: 0.15, rough: 0.45 })
    for (let row = 0; row < 4; row++) {
      if (row === 1 && CABINETS.some((one) => Math.abs(one - x) < 0.1)) { s.box(0.66, 0.42, 0.04, NIGHT, [x, 1.31, 0.49], { round: 0 }); continue }
      drawerFront(s, x, 1.79 - row * 0.48, 0.51)
    }
  }
}
function drawerFront(s: Shape, x: number, y: number, z: number) {
  s.box(0.68, 0.43, 0.05, FILE_LIGHT, [x, y, z], { round: 0.02, metal: 0.15, rough: 0.4 }).box(0.24, 0.1, 0.02, PAPER, [x, y + 0.1, z + 0.03], { round: 0 }).box(0.2, 0.04, 0.05, '#5a6875', [x, y - 0.05, z + 0.04], { round: 0, ...METAL })
}
/** Photos, notes and a map, tied together with red string. */
function evidence(s: Shape) {
  s.box(4.5, 1.9, 0.08, '#8a6048', [0, 0, 0], { round: 0.03 }).box(4.28, 1.68, 0.09, '#c79b6d', [0, 0, 0.01], { round: 0, rough: 1 })
  const pins: [number, number][] = [[-1.75, 0.42], [-0.85, -0.12], [0.05, 0.45], [0.95, -0.2], [1.72, 0.4], [-1.65, -0.42], [0.12, -0.5]]
  const faces = ['#e8b265', '#e2543f', '#fffaf0', '#8fce62', '#7fb3c9', '#d8904a', '#ffc03d']
  pins.forEach(([x, y], i) => {
    const turn: Vec = [0, 0, ((i * 5) % 7) * 0.04 - 0.12]
    if (i === 2) { s.box(0.92, 0.62, 0.015, '#dbe7ee', [x, y - 0.08, 0.065], { round: 0, turn }).box(0.6, 0.05, 0.02, '#8fb3a0', [x, y - 0.1, 0.066], { round: 0, turn: [0, 0, 0.5] }).box(0.05, 0.5, 0.02, '#8fa8c0', [x + 0.1, y - 0.08, 0.066], { round: 0 }) }
    else s.box(0.5, 0.56, 0.015, PAPER, [x, y - 0.14, 0.065], { round: 0, turn }).box(0.4, 0.34, 0.02, i % 2 ? '#51657f' : '#6d5a78', [x, y - 0.09, 0.068], { round: 0, turn }).ball(0.12, faces[i]!, [x, y - 0.1, 0.075], { scale: [1.2, 0.8, 0.15], fine: 9 })
    s.ball(0.045, RED, [x, y + 0.12, 0.1], { fine: 7, ...GLOSS })
  })
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [1, 6], [5, 1], [6, 3]] as const) {
    const [ax, ay] = pins[a]!, [bx, by] = pins[b]!
    s.box(Math.hypot(bx - ax, by - ay), 0.022, 0.012, RED, [(ax + bx) / 2, (ay + by) / 2 + 0.12, 0.1], { round: 0, turn: [0, 0, Math.atan2(by - ay, bx - ax)] })
  }
  for (const [x, y, c] of [[-0.35, 0.55, '#ffe27a'], [1.35, 0.05, '#ffb7c5'], [-1.2, 0.5, '#bfe6d8'], [0.62, 0.5, '#ffe27a'], [1.9, -0.45, '#ffe27a']] as const) s.box(0.24, 0.24, 0.015, c, [x, y, 0.065], { round: 0, turn: [0, 0, x * 0.1] })
}
/** A window with blinds, in a wall along z. */
function blinds(s: Shape) {
  for (const z of [-1.3, 0, 1.3]) s.box(0.22, 2.3, 0.12, '#eef2f5', [0, 3.0, z])
  for (const y of [1.9, 4.1]) s.box(0.24, 0.14, 2.74, '#eef2f5', [0, y, 0])
  s.box(0.46, 0.1, 2.9, '#eef2f5', [0.12, 1.84, 0], { round: 0.03 }).box(0.16, 0.12, 2.6, '#aebbc6', [0.18, 4.02, 0], { round: 0.02 })
  for (let i = 0; i < 9; i++) s.box(0.13, 0.016, 2.52, '#f3f6f8', [0.18, 3.88 - i * 0.135, 0], { round: 0, turn: [0, 0, -0.55] })
  for (const z of [-0.9, 0.9]) s.box(0.012, 1.3, 0.012, '#aebbc6', [0.19, 3.4, z], { round: 0 })
}
/** Frosted glass with a warm hall behind it. It stands open. */
function door(s: Shape) {
  s.box(1.9, 3.3, 0.1, '#f7e3bd', [0, 1.65, 0.1], { round: 0, glow: 0.4 })
  for (const side of [-1, 1]) s.box(0.16, 3.5, 0.34, WALNUT, [side * 1.02, 1.75, 0.08], { round: 0.03 })
  s.box(2.36, 0.18, 0.4, WALNUT, [0, 3.5, 0.08], { round: 0.03 })
  s.with((d) => {
    d.box(1.7, 3.1, 0.1, WALNUT, [-0.85, 1.65, 0], { round: 0.02 }).box(1.3, 1.5, 0.12, '#dfeaf0', [-0.85, 2.25, 0], { round: 0.02, glow: 0.12, battery: true }).box(1.3, 0.8, 0.12, '#8d6350', [-0.85, 0.8, 0], { round: 0.02 })
    for (const y of [2.45, 2.2]) d.box(y > 2.3 ? 0.8 : 0.5, 0.08, 0.13, '#51657f', [-0.85, y, 0], { round: 0 })
    d.ball(0.065, '#d9b566', [-1.55, 1.45, 0.09], METAL)
  }, [0.92, 0, 0.28], 1.28)
}
function armchair(s: Shape) {
  s.box(1.5, 0.42, 1.4, GREEN, [0, 0.42, 0], { round: 0.14, smooth: 2, ...GLOSS }).box(1.15, 0.24, 1.15, '#4a8d79', [0, 0.68, 0.08], { round: 0.1, smooth: 2, ...GLOSS })
  s.box(1.5, 1.25, 0.34, GREEN, [0, 1.05, -0.62], { round: 0.16, smooth: 2, ...GLOSS })
  for (const x of [-1, 1]) s.box(0.3, 0.72, 1.4, GREEN, [x * 0.7, 0.66, 0], { round: 0.14, smooth: 2, ...GLOSS })
  for (const x of [-0.36, 0, 0.36]) for (const y of [1.02, 1.36]) s.ball(0.035, '#2f6455', [x, y, -0.445], { fine: 6 })
  for (const x of [-0.6, 0.6]) for (const z of [-0.55, 0.55]) s.tube(0.05, 0.04, 0.2, WALNUT, [x, 0.12, z])
}

function drawRoom(s: Shape) {
  s.with(wall(12.4, 4.7, PAINT), [0, 0, -5.1])
  const X = -6.1
  s.box(0.24, 1.84, 10.2, SLATE, [X, 0.92, 0]).box(0.24, 0.5, 10.2, PAINT.high, [X, 4.4, 0]).box(0.46, 0.2, 10.4, PAINT.cap, [X, 4.75, 0], { round: 0.08, smooth: 2, ...GLOSS })
  for (const [z, w] of [[-4.7, 0.9], [-0.8, 1.0], [3.6, 3.0]] as const) s.box(0.24, 2.4, w, PAINT.high, [X, 3.0, z])
  for (let z = -4.7; z < 5; z += 0.62) s.box(0.03, 1.5, 0.035, PAINT.groove, [X + 0.13, 0.88, z], { round: 0 })
  for (const z of [-2.75, 0.75]) s.with(blinds, [X, 0, z])
  s.with(cabinets, [0, 0, BACK]).with(evidence, [-0.55, 3.35, -4.95]).with(door, [4.95, 0, -5.02])
  // on top of the cabinets
  for (const [x, h, c] of [[-3.6, 0.42, MUSTARD], [-3.45, 0.38, '#7fb3c9'], [-3.3, 0.44, RED], [1.6, 0.4, GREEN], [1.75, 0.44, MUSTARD]] as const) s.box(0.13, h, 0.4, c, [x, 2.09 + h / 2, BACK], { round: 0.02 })
  s.box(0.72, 0.42, 0.62, '#cfae84', [2.55, 2.3, BACK], { round: 0.02 }).box(0.76, 0.1, 0.66, '#b99468', [2.55, 2.5, BACK], { round: 0.02 }).box(0.3, 0.14, 0.02, PAPER, [2.55, 2.3, BACK + 0.32], { round: 0 })
  s.with(plant('#7fb3c9'), [-2.85, 2.09, BACK + 0.05], 0, 0.9)
  // a clock over the door side of the board
  s.tube(0.42, 0.42, 0.12, PAPER, [2.85, 3.9, -4.93], { turn: [Math.PI / 2, 0, 0], sides: 28 }).ring(0.42, 0.05, NIGHT, [2.85, 3.9, -4.88]).box(0.03, 0.26, 0.02, NIGHT, [2.85, 4.0, -4.85], { round: 0 }).box(0.2, 0.03, 0.02, NIGHT, [2.93, 3.9, -4.85], { round: 0 })
  // desks and the tasting table
  const [a, b, c] = DESKS
  s.with(desk, [a[0], 0.05, a[1] + 1.45]).with(tastingTable, [b[0], 0.05, b[1] + 1.45]).with(desk, [c[0], 0.05, c[1] + 1.45])
  s.with(lamp(-0.92, -0.42), [a[0], 0.05, a[1] + 1.45]).with(lamp(-0.92, -0.42), [c[0], 0.05, c[1] + 1.45])
  // the chef's armchair, with a rug, and a box of old cases
  s.with(armchair, [-5.0, 0.05, 3.3], 0.75)
  s.box(0.9, 0.5, 0.65, '#cfae84', [-5.35, 0.33, 0.9], { round: 0.02, turn: [0, 0.15, 0] }).box(0.94, 0.12, 0.69, '#b99468', [-5.35, 0.6, 0.9], { round: 0.02, turn: [0, 0.15, 0] }).box(0.86, 0.46, 0.62, '#d8b98f', [-5.35, 0.9, 0.88], { round: 0.02, turn: [0, -0.12, 0] }).box(0.9, 0.12, 0.66, '#b99468', [-5.35, 1.16, 0.88], { round: 0.02, turn: [0, -0.12, 0] })
  // an umbrella stand by the open side, still wet
  s.tube(0.24, 0.2, 0.6, SLATE, [5.6, 0.35, 0.3], { open: false }).cone(0.13, 0.95, RED, [5.55, 0.95, 0.3], { turn: [0.08, 0, 0.1], sides: 8 }).cone(0.12, 0.9, MUSTARD, [5.67, 0.92, 0.36], { turn: [-0.08, 0, -0.12], sides: 8 })
  // long office lamps
  for (const [x, z] of DESKS) { s.box(1.9, 0.12, 0.34, '#eef2f5', [x, 4.42, z + 1.3], { round: 0.04 }).box(1.76, 0.05, 0.22, '#fff6e0', [x, 4.35, z + 1.3], { round: 0, glow: 1.5 }); for (const o of [-0.7, 0.7]) s.tube(0.012, 0.012, 1.5, NIGHT, [x + o, 5.2, z + 1.3], { sides: 5 }) }
}
function drawFloor(s: Shape) {
  s.box(13.4, 0.6, 10.4, '#55657a', [0, -0.31, 0], { round: 0.18, smooth: 3 })
  // worn stone tiles
  const greys = ['#b9a58f', '#ad9883', '#c4b19a', '#a5917d']
  for (let row = 0; row < 11; row++) for (let i = 0; i < 9; i++) s.box(1.31, 0.08, 0.88, greys[(row * 3 + i * 5 + ((row * i) % 3)) % 4]!, [-5.36 + i * 1.34, 0.02, -4.5 + row * 0.91], { round: 0, rough: 0.5 })
  s.box(9.8, 0.03, 3.4, '#46597a', [0.1, 0.07, 0.75], { round: 0, rough: 1 }).box(9.4, 0.032, 3.0, '#5a7093', [0.1, 0.073, 0.75], { round: 0, rough: 1 }).box(9.2, 0.034, 2.8, '#4d6286', [0.1, 0.076, 0.75], { round: 0, rough: 1 })
}
const plate = (pen: CanvasRenderingContext2D) => {
  pen.clearRect(0, 0, 512, 110)
  pen.fillStyle = '#33415a'; pen.beginPath(); pen.roundRect(4, 4, 504, 102, 14); pen.fill()
  pen.strokeStyle = '#d9b566'; pen.lineWidth = 5; pen.beginPath(); pen.roundRect(14, 14, 484, 82, 9); pen.stroke()
  pen.fillStyle = '#f6e6bd'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = '52px "Lilita One", system-ui, sans-serif'; pen.fillText('Back office', 256, 58)
}

function build(kit: Kit) {
  const set = new StageSet(kit, '#a9b8c6', false)
  set.solid(drawRoom)
  set.flat(drawFloor)
  set.picture([2.3, 0.5], [512, 110], plate, [4.95, 4.0, -4.94], { font: '52px "Lilita One"' })
  const panes = [-2.75, 0.75].map((z) => set.pane([2.5, 2.1], [-6.12, 3, z], Math.PI / 2, '#eef7ff'))
  const day = set.shaft([-2.75, 0.75].map((z) => [[-5.9, 2.7, z - 1.2], [-5.9, 2.7, z + 1.2], [-5.9, 1.95, z + 1.2], [-5.9, 1.95, z - 1.2]] as const), [1.25, 0.2], '#cfe4ff')
  const hall = set.lamp('#ffd9a0', 6, [4.95, 2.2, -4.0])
  const board = set.lamp('#ffe9c4', 6, [-0.55, 4.5, -3.6])
  const { glow, shade } = set
  const DARK = '#1c2436'

  kit.define('file-drawer', (s) => {
    drawerFront(s, 0, 0, 0)
    s.box(0.62, 0.03, 0.8, '#5a6875', [0, -0.18, -0.42], { round: 0 })
    for (const x of [-0.31, 0.31]) s.box(0.02, 0.3, 0.8, '#5a6875', [x, -0.05, -0.42], { round: 0 })
    for (let i = 0; i < 7; i++) s.box(0.56, 0.34, 0.02, i % 3 === 1 ? '#fff1cf' : MUSTARD, [0, 0.01 + (i % 2) * 0.03, -0.12 - i * 0.095], { round: 0, turn: [-0.12, 0, 0] })
  }, 3)

  return {
    root: set.root,
    update(kit: Kit, { scene, t, lit, dark, calm }: Frame) {
      const night = 1 - lit
      hall.intensity = 14 * lit
      board.intensity = 16 * lit
      const rise = dark === null ? 0 : ease((dark - 200) / 1200)
      day.opacity = 0.09 + 0.11 * rise * night
      for (const pane of panes) pane.opacity = 0.62 - 0.12 * night
      CABINETS.forEach((x, i) => {
        const { open, jam } = openAt(scene.stations[i]!, t, calm)
        kit.put('file-drawer', [x + jam, 1.31, BACK + 0.51 + open * 0.66])
      })
      glow.begin()
      glow.put([-9.6, -0.6, -1], 9, 13, '#e6f1fb', 0.5)
      glow.put([2, -0.6, 8.4], 18, 8, '#dbe7f2', 0.35)
      glow.put([4.9, -0.6, -8], 7, 6, '#ffe2b0', 0.4 * lit)
      glow.end()
      shade.begin()
      for (const [x, z] of DESKS) shade.put([x, 0.1, z + 1.45], 3.3, 2.5, DARK)
      shade.put([-0.55, 0.07, -4.1], 8.4, 2.2, DARK)
      shade.put([-5.0, 0.072, 3.3], 2.7, 2.6, DARK)
      shade.put([-5.35, 0.072, 0.9], 1.7, 1.4, DARK)
      set.feet(DARK)
      shade.end()
    },
    dispose() { set.dispose() },
  }
}

export const office: Place = {
  name: 'The back office',
  layout,
  mood: {
    background: '#a9b7c4', backgroundDark: '#39465c', sky: '#eef5ff', ground: '#76808f', lamp: '#fff0d2',
    moon: { color: '#dbe9ff', from: [-9, 12, 7], lit: 1.15, dark: 0.55 },
    skyLit: 1.25, skyDark: 0.24, lampLit: 16, beam: 0.22, thunder: false,
    shine: { color: '#6b7a8c', lit: 0.45, dark: 0.1 }, rim: { color: [0.12, 0.17, 0.27], lit: 0.2, dark: 0.9 },
  },
  lamps: DESKS.map(([x, z]) => ({ at: [x, 4.3, z + 1.3] as Vec, aim: [x, 0, z + 1.2] as Vec })),
  view: {
    azimuth: 0.42, polar: 1.02, fov: 24, target: [0, 1.4, -0.6],
    frame: [[-6.4, -0.5, 4.6], [5.8, -0.4, 4.4], [6.6, -0.4, -5.2], [-6.3, 4.9, 4.4], [-6.4, 4.95, -5.2], [6.4, 4.95, -5.2]],
    core: [[4.5, 0.4, 2.2], [-5.7, 0.6, 3.6], [0.1, 0.4, 2.8], [4.4, 3.1, 0.2], [-4.6, 3.1, 0.2], [4.4, 2.9, -4.4], [-4.4, 2.9, -4.4]],
    sign: [[-5.8, 4.9, -5.1], [6.2, 4.9, -5.1]],
  },
  air: () => new Rain({ x: 6.95, z: 5.45 }, '#ffffff', 260, 36),
  build,
}
