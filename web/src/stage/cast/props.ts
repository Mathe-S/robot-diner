/** The things robots work with. Each tool has its own, so you can see from far away what happens. */
import { Color } from 'three'
import type { Frame } from '../kit/frame.ts'
import type { Kit } from '../kit/kit.ts'
import { clamp, ease, mix, mixVec, pop, presence, type Vec } from '../kit/math.ts'
import { GLOSS, METAL, type Shape } from '../kit/shape.ts'
import type { StationLayout } from '../places/layout.ts'
import type { SceneState, Station, Task } from '../timeline.ts'
import type { Drawing } from './body.ts'
import { DESK_PROPS, DESK_SHAPES } from './desk-work.ts'
import { steam } from './effects.ts'
import type { Hands } from './robot.ts'
import { lookOfTool, whereIs } from './tools.ts'

const gear = (r: number, teeth: number, color: string) => (s: Shape) => {
  s.tube(r, r, 0.07, color, [0, 0, 0], { turn: [Math.PI / 2, 0, 0], ...METAL }).tube(r * 0.35, r * 0.35, 0.09, '#3a3560', [0, 0, 0], { turn: [Math.PI / 2, 0, 0] })
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * Math.PI * 2; s.box(0.07, 0.07, 0.07, color, [Math.cos(a) * r, Math.sin(a) * r, 0], { turn: [0, 0, a], round: 0.01, ...METAL }) }
}

const SHAPES: [string, (s: Shape) => void, number?][] = [
  ['cutting-board', (s) => { s.box(0.86, 0.06, 0.52, '#e0b27c', [0, 0.03, 0], { round: 0.03, smooth: 2 }).box(0.8, 0.02, 0.05, '#c9965e', [0, 0.056, 0.2]).box(0.8, 0.02, 0.05, '#c9965e', [0, 0.056, -0.2]) }],
  ['carrot', (s) => { s.tube(0.075, 0.025, 0.46, '#f08a3c', [0, 0, 0], { turn: [0, 0, Math.PI / 2] }); for (const a of [-0.5, 0, 0.5]) s.pill(0.022, 0.13, '#68b35b', [-0.3, 0.02, a * 0.1], { turn: [a * 0.6, 0, Math.PI / 2] }) }],
  ['knife', (s) => { s.box(0.05, 0.07, 0.2, '#3a2536', [0, 0, -0.03], { round: 0.02 }).box(0.018, 0.13, 0.42, '#eef4fb', [0, -0.02, 0.26], { round: 0.006, ...METAL }) }],
  ['pan', (s) => { s.tube(0.27, 0.22, 0.1, '#46406e', [0, 0.05, 0], { metal: 0.35, rough: 0.4 }).tube(0.235, 0.235, 0.02, '#2a2446', [0, 0.095, 0]).box(0.07, 0.045, 0.46, '#2a2446', [0, 0.085, 0.46], { round: 0.02 }) }, 14],
  ['flame', (s) => { s.ring(0.17, 0.03, '#4aa3ff', [0, 0, 0], { turn: [Math.PI / 2, 0, 0], glow: 2.4, battery: true }); for (let i = 0; i < 8; i++) s.cone(0.028, 0.1, '#8fd0ff', [Math.cos(i * 0.785) * 0.18, 0.04, Math.sin(i * 0.785) * 0.18], { sides: 5, glow: 2, battery: true }) }, 14],
  ['fried.0', (s) => { s.ball(0.17, '#fffaf0', [0, 0, 0], { scale: [1.05, 0.2, 0.95], ...GLOSS }).ball(0.07, '#ffb92e', [0.02, 0.03, 0], { scale: [1, 0.7, 1], ...GLOSS }) }, 8],
  ['fried.1', (s) => { s.tube(0.18, 0.18, 0.055, '#e2a252', [0, 0, 0]).tube(0.14, 0.14, 0.06, '#c97f38', [0, 0, 0]) }, 8],
  ['fried.2', (s) => { for (const [x, z] of [[-0.08, 0], [0.07, 0.06], [0.04, -0.09]] as const) s.ball(0.085, '#d8924a', [x, 0, z], { scale: [1, 0.55, 1], fine: 7 }) }, 8],
  ['spatula', (s) => { s.pill(0.022, 0.42, '#d2485f', [0, 0, 0.12], { turn: [Math.PI / 2, 0, 0] }).box(0.13, 0.015, 0.17, '#c9cde0', [0, -0.02, 0.42], { turn: [0.25, 0, 0], ...METAL }) }],
  ['crate', (s) => { s.box(0.56, 0.24, 0.36, '#c9965e', [0, 0.12, 0], { round: 0.02 }).box(0.5, 0.05, 0.3, '#7a4f38', [0, 0.225, 0]); for (const y of [0.07, 0.17]) s.box(0.58, 0.06, 0.38, '#e0b27c', [0, y, 0], { round: 0.02 }); s.ball(0.11, '#d2485f', [-0.15, 0.3, 0.03], GLOSS).ball(0.13, '#8fce62', [0.03, 0.31, -0.03], { fine: 8 }).tube(0.05, 0.02, 0.3, '#f08a3c', [0.2, 0.33, 0.03], { turn: [0, 0, 0.35] }) }],
  ['toaster', (s) => { s.box(0.56, 0.34, 0.34, '#c9cde0', [0, 0.2, 0], { round: 0.11, smooth: 3, ...METAL }).box(0.58, 0.07, 0.36, '#d2485f', [0, 0.05, 0], { round: 0.03 }); for (const z of [-0.07, 0.07]) s.box(0.38, 0.02, 0.06, '#2a2446', [0, 0.37, z]); s.box(0.05, 0.05, 0.08, '#2a2446', [0.3, 0.24, 0]).ball(0.03, '#d2485f', [0.2, 0.14, 0.17]) }],
  ['slice', (s) => { s.box(0.26, 0.28, 0.05, '#c98142', [0, 0, 0], { round: 0.05 }).box(0.2, 0.22, 0.055, '#f0cf94', [0, 0, 0], { round: 0.03 }) }, 8],
  ['tray', (s) => { s.box(0.96, 0.04, 0.42, '#c9cde0', [0, 0.02, 0], { round: 0.018, ...METAL }).box(0.98, 0.05, 0.03, '#aab0cc', [0, 0.04, 0.2], METAL).box(0.98, 0.05, 0.03, '#aab0cc', [0, 0.04, -0.2], METAL) }],
  ['glass', (s) => { s.tube(0.075, 0.055, 0.03, '#eaf4ff', [0, 0.015, 0], GLOSS).ring(0.073, 0.009, '#eaf4ff', [0, 0.27, 0], { turn: [Math.PI / 2, 0, 0], ...GLOSS }); for (let i = 0; i < 6; i++) s.box(0.008, 0.25, 0.008, '#dcecf5', [Math.cos(i * 1.047) * 0.067, 0.14, Math.sin(i * 1.047) * 0.067]) }, 16],
  ['juice', (s) => { s.tube(0.066, 0.052, 1, '#ffffff', [0, 0.5, 0], GLOSS) }, 16],
  ['pitcher', (s) => { s.tube(0.13, 0.16, 0.36, '#7fd6cf', [0, 0, 0], GLOSS).ring(0.1, 0.025, '#7fd6cf', [0.17, 0.02, 0], GLOSS).tube(0.135, 0.13, 0.04, '#fffaf0', [0, 0.19, 0]).cone(0.05, 0.12, '#fffaf0', [-0.14, 0.17, 0], { turn: [0, 0, 0.9], sides: 8 }) }],
  ['mixing-bowl', (s) => { s.tube(0.34, 0.17, 0.27, '#fff3dc', [0, 0.135, 0], { sides: 24, ...GLOSS }).ring(0.335, 0.025, '#d2485f', [0, 0.27, 0], { turn: [Math.PI / 2, 0, 0] }).tube(0.3, 0.3, 0.02, '#ffd98a', [0, 0.25, 0], GLOSS) }],
  ['whisk', (s) => { s.pill(0.025, 0.2, '#8a5a48', [0, 0.08, 0]); for (const a of [0, 1.05, 2.1]) s.ring(0.075, 0.009, '#c9cde0', [0, -0.14, 0], { turn: [0, a, 0], scale: [0.8, 1.5, 1], ...METAL }) }],
  ['book', (s) => { s.box(1.02, 0.04, 0.64, '#7a2f4c', [0, 0.02, 0], { round: 0.015 }); for (const x of [-1, 1]) s.box(0.47, 0.07, 0.58, '#fff8ea', [x * 0.245, 0.06, 0], { turn: [0, 0, x * 0.07], round: 0.02 }); for (const x of [-1, 1]) for (let i = 0; i < 4; i++) s.box(i % 3 ? 0.3 : 0.2, 0.006, 0.025, '#b9a7c9', [x * 0.245, 0.098 + 0.004, -0.17 + i * 0.11], { turn: [0, 0, x * 0.07] }); s.box(0.05, 0.02, 0.3, '#ffc561', [0.02, 0.09, 0.3]) }],
  ['page', (s) => { s.box(0.44, 0.012, 0.55, '#fffaf0', [0.22, 0, 0], { round: 0.004 }) }],
  ['allergy-sheet', (s) => { s.box(0.62, 0.04, 0.78, '#3f8068', [0, 0.02, 0], { round: 0.02 }).box(0.54, 0.02, 0.66, '#fff8ea', [0, 0.045, 0.02]).box(0.24, 0.05, 0.07, '#c9cde0', [0, 0.06, -0.35], METAL); ['#d8904a', '#fffaf0', '#ffc03d', '#ff8f9f'].forEach((c, i) => s.ball(0.055, c, [-0.17, 0.06, -0.2 + i * 0.14], { scale: [1, 0.4, 1] }).box(0.24, 0.008, 0.03, '#b9a7c9', [0.07, 0.058, -0.2 + i * 0.14])) }],
  ['magnifier', (s) => { s.ring(0.14, 0.028, '#e9bb4f', [0, 0, 0.3], { turn: [Math.PI / 2, 0, 0], ...METAL }).tube(0.13, 0.13, 0.012, '#cfe9ff', [0, 0, 0.3], { rough: 0.05, metal: 0.2 }).pill(0.03, 0.2, '#8a5a48', [0, 0, 0.04], { turn: [Math.PI / 2, 0, 0] }) }],
  ['till', (s) => { s.box(0.72, 0.26, 0.5, '#d2485f', [0, 0.13, 0], { round: 0.05, smooth: 2, ...GLOSS }).box(0.62, 0.05, 0.2, '#2a2446', [0, 0.28, -0.1], { turn: [-0.3, 0, 0] }); for (let i = 0; i < 8; i++) s.box(0.055, 0.04, 0.045, i % 3 ? '#fff3dc' : '#ffc561', [-0.21 + (i % 4) * 0.14, 0.31 + Math.floor(i / 4) * -0.022, -0.14 + Math.floor(i / 4) * 0.08]); s.box(0.5, 0.3, 0.1, '#b83a53', [0, 0.42, 0.14], { round: 0.04 }).box(0.38, 0.15, 0.03, '#8dffce', [0, 0.45, 0.2], { glow: 0.5, battery: true }) }],
  ['paper', (s) => { s.box(0.24, 1, 0.014, '#fffaf0', [0, 0.5, 0], { round: 0.004 }) }],
  ['gadget', (s) => { s.box(0.66, 0.36, 0.42, '#6a4a9a', [0, 0.2, 0], { round: 0.08, smooth: 2, ...GLOSS }).box(0.44, 0.2, 0.04, '#26213f', [0, 0.22, 0.21]).tube(0.05, 0.05, 0.2, '#c9cde0', [-0.38, 0.22, 0], { turn: [0, 0, Math.PI / 2], ...METAL }); ['#ffc561', '#7fe0c3', '#ff7d92'].forEach((c, i) => s.ball(0.035, c, [-0.13 + i * 0.13, 0.22, 0.24], { glow: 0.8 })) }],
  ['gear.big', gear(0.2, 9, '#e9bb4f')],
  ['gear.small', gear(0.13, 7, '#7fd6cf')],
  ['stamp', (s) => { s.ring(0.25, 0.035, '#3fbf7f', [0, 0, 0], { glow: 0.35 }).tube(0.24, 0.24, 0.03, '#eafff2', [0, 0, -0.01], { turn: [Math.PI / 2, 0, 0], glow: 0.15 }).box(0.06, 0.15, 0.05, '#3fbf7f', [-0.07, -0.025, 0.02], { turn: [0, 0, 0.75] }).box(0.06, 0.27, 0.05, '#3fbf7f', [0.05, 0.02, 0.02], { turn: [0, 0, -0.6] }) }],
  ['coin', (s) => { s.tube(0.17, 0.17, 0.045, '#ffc93f', [0, 0, 0], { turn: [Math.PI / 2, 0, 0], glow: 0.35, ...METAL }).ring(0.15, 0.02, '#fff0a8', [0, 0, 0.022], { glow: 0.3 }).box(0.04, 0.16, 0.06, '#fff0a8', [0, 0, 0], { glow: 0.3 }) }],
  ['heart', (s) => { for (const side of [-1, 1]) s.ball(0.1, '#ff5f8f', [side * 0.07, 0.05, 0], { glow: 0.35, scale: [1, 1, 0.7] }); s.cone(0.155, 0.22, '#ff5f8f', [0, -0.09, 0], { turn: [Math.PI, 0, 0], glow: 0.35, scale: [1, 1, 0.55] }) }, 12],
  ['bulb', (s) => { s.ball(0.15, '#ffe27a', [0, 0.1, 0], { glow: 1.6, battery: true }).tube(0.08, 0.06, 0.1, '#c9cde0', [0, -0.07, 0], METAL) }],
]

export function defineProps(kit: Kit) { for (const [name, draw, room = 4] of [...SHAPES, ...DESK_SHAPES]) kit.define(name, draw, room) }

const BURNT = new Color('#33272a'), RAW = new Color('#ffb3b8'), shade = new Color()

const DRAW: Record<string, (s: Drawing) => void> = {
  chop({ kit, at: { board: [x, y, z] }, hands, size, k, w, task }) {
    kit.put('cutting-board', [x, y, z], { scale: size })
    const left = 1 - k * 0.8
    kit.put('carrot', [x + 0.2 * k, y + 0.13, z], { scale: [size * left, size, size], turn: [0, Math.PI, 0] })
    for (let i = 0; i < Math.floor(k * 9); i++) kit.put('ball', [x - 0.14 - (i % 4) * 0.075, y + 0.09 + (i % 2) * 0.02, z - 0.14 + Math.floor(i / 4) * 0.13], { scale: [0.055 * size, 0.022 * size, 0.055 * size], color: i % 3 ? '#f59a4c' : '#8fce62' })
    if (task.end) return
    const [hx, hy, hz] = hands.right
    kit.put('knife', [hx, hy, hz], { turn: [0.2 + Math.abs(Math.sin(w * 10)) * -0.5, 0.1, 0] })
    const hop = (w * 3.2) % 1
    if (k > 0.05) kit.put('ball', [x - 0.15 - hop * 0.3, y + 0.12 + Math.sin(hop * Math.PI) * 0.3, z + 0.1 * Math.sin(w * 9)], { scale: [0.045, 0.02, 0.045], turn: [w * 9, 0, 0], color: '#f59a4c' })
  },
  fry({ kit, at, hands, task, t, size, k, w, dark, frame }) {
    const [x, y, z] = at.burner(task.slot)
    const attended = hands.act.task === task && !task.end
    const toss = attended && !frame.calm ? Math.max(0, Math.sin(w * 7)) * 0.12 : 0
    const facing = Math.atan2(at.stove.x - x, at.stove.z - z)
    kit.put('pan', [x, y + toss * 0.8, z], { scale: size, turn: [-toss * 1.4, facing, 0] })
    const fuse = task.show.problem === 'fuse'
    if (!dark && !task.end && !fuse) kit.put('flame', [x, y - 0.03, z], { scale: size * (0.92 + Math.sin(t / 60 + task.id) * 0.07) })
    const flip = Math.max(0, Math.sin(w * 7 - 0.5))
    // Some days tell how it comes out. Burnt food goes dark towards the end, with smoke to match.
    const burnt = task.show.state === 'burnt' ? ease((k - 0.45) / 0.4) : 0
    const tone = shade.set('#ffffff').lerp(burnt ? BURNT : RAW, burnt || (task.show.state === 'raw' ? 0.75 : 0))
    kit.put(`fried.${task.id % 3}`, [x, y + 0.13 + toss + flip * (attended ? 0.34 : 0), z], { scale: size * mix(0.85, 1, k), color: tone, turn: [flip * (attended ? Math.PI * 2 : 0), task.id, 0] })
    if (!fuse) steam(kit, [x, y + 0.2, z], t + task.id * 400, (task.end ? 0.45 * size : 0.75 + k * 0.5) * (1 + burnt * 0.7), burnt > 0.3 ? '#5a5264' : '#fff6ea', dark ? 2 : 4)
    if (attended) kit.put('spatula', hands.right, { turn: [0.75, facing + Math.PI, 0] })
  },
  fetch({ kit, task, hands, k, size }) {
    if (task.show.problem) return
    const got = pop((k - 0.48) / 0.12)
    if (k < 0.48) return
    const [x, y, z] = mixVec(hands.left, hands.right, 0.5)
    kit.put('crate', [x, y - 0.12, z], { scale: size * got, turn: [0, hands.pose.yaw, 0] })
  },
  toast({ kit, at: { side: [x, y, z] }, size, k, w, t, dark, task }) {
    const done = k > 0.7
    const shake = done || dark ? 0 : Math.sin(w * 60) * 0.008
    kit.put('toaster', [x + shake, y, z], { scale: size })
    for (const dz of [-0.07, 0.07]) {
      const up = done ? Math.sin(clamp((k - 0.7) / 0.22) * Math.PI) * 0.55 + 0.17 : 0
      kit.put('slice', [x, y + (0.28 + up) * size, z + dz], { scale: size, turn: [done ? clamp((k - 0.7) / 0.22) * Math.PI * 2 : 0, 0, 0] })
    }
    if (!done && !dark && !task.end) for (const dx of [-0.12, 0, 0.12]) kit.spark([x + dx, y + 0.36 * size, z], 0.035, '#ff8a3d', 1.4 + Math.sin(t / 90 + dx * 20) * 0.4)
    if (done) steam(kit, [x, y + 0.4, z], t, 0.6, '#fff6ea', 3)
  },
  drinks({ kit, at: { side: [x, y, z] }, hands, size, k, task, w }) {
    kit.put('tray', [x, y, z], { scale: size })
    const colors = ['#ff7aa8', '#ffc95c', '#7fe0c3', '#9db4ff']
    colors.forEach((color, i) => {
      const gx = x - 0.34 + i * 0.22
      kit.put('glass', [gx, y + 0.04, z], { scale: size })
      const fill = clamp(k * 4 - i)
      if (fill > 0.02) kit.put('juice', [gx, y + 0.06, z], { scale: [size, size * fill * 0.21, size], color })
    })
    const now = Math.min(3, Math.floor(k * 4))
    if (task.end || hands.act.task !== task) return
    const [hx, hy, hz] = hands.right
    kit.put('pitcher', [hx, hy, hz], { turn: [0, Math.PI, 0.85] })
    const gx = x - 0.34 + now * 0.22
    kit.limb([gx, hy - 0.02, z], [gx, y + 0.1, z], 0.016 + Math.sin(w * 30) * 0.003, colors[now]!)
  },
  invent({ kit, at: { board: [x, y, z] }, hands, size, k, w, t, task }) {
    kit.put('mixing-bowl', [x, y, z], { scale: size })
    if (!task.end) kit.put('whisk', [hands.right[0], hands.right[1] - 0.1, hands.right[2]], { turn: [0.15, 0, 0.12] })
    // Ideas fly around and fall into the bowl one by one.
    ;['#d2485f', '#8fce62', '#ffc561', '#9db4ff', '#ff9fb6', '#f08a3c'].forEach((color, i) => {
      const fall = ease((k - 0.25 - i * 0.09) / 0.14)
      const a = w * 2.6 + (i * Math.PI) / 3
      const r = 0.52 * (1 - fall * 0.85)
      if (fall < 1) kit.put('ball', [x + Math.cos(a) * r, y + 0.72 + Math.sin(w * 5 + i) * 0.06 - fall * 0.5, z + Math.sin(a) * r * 0.7], { scale: 0.065 * size, color })
    })
    const idea = pop((k - 0.76) / 0.1) * size
    if (k > 0.76) kit.put('bulb', [hands.head[0], hands.head[1] + 1.05 + Math.sin(t / 140) * 0.03, hands.head[2]], { scale: idea * 1.15 })
  },
  think({ kit, hands: { head: [x, y, z] }, size, t }) {
    for (let i = 0; i < 3; i++) {
      const on = Math.max(0, Math.sin(t / 170 - i * 0.9))
      kit.spark([x + 0.28 + i * 0.19, y + 0.92 + i * 0.12 + on * 0.06, z + 0.1], (0.045 + i * 0.018 + on * 0.02) * size, '#ffe3a8', 0.75 + on * 0.6)
    }
  },
  book({ kit, at: { board: [x, y, z] }, size, w, task }) {
    kit.put('book', [x, y, z], { scale: size, turn: [0, Math.PI, 0] })
    if (task.end) return
    const flip = clamp(((w * 1.6) % 1) / 0.45)
    if (flip > 0 && flip < 1) kit.put('page', [x, y + 0.1, z], { scale: size, turn: [0, 0, ease(flip) * Math.PI] })
  },
  allergens({ kit, at: { board: [x, y, z] }, hands, size, task }) {
    kit.put('allergy-sheet', [x + 0.05, y, z], { scale: size, turn: [0, Math.PI + 0.12, 0] })
    if (!task.end) kit.put('magnifier', [hands.right[0], hands.right[1] - 0.02, hands.right[2]], { turn: [0.3, 0.5, 0] })
  },
  bill({ kit, at: { board: [x, y, z] }, size, k, w }) {
    kit.put('till', [x, y, z], { scale: size, turn: [0, Math.PI, 0] })
    const out = ease((k - 0.55) / 0.4)
    if (out > 0) kit.put('paper', [x, y + 0.5, z - 0.12], { scale: [size, size * out * 0.62, size], turn: [-0.18 - Math.sin(w * 20) * 0.02 * (1 - out), Math.PI, 0] })
  },
  serve() {},
  ...DESK_PROPS,
}

function generic({ kit, at: { board: [x, y, z] }, hands, size, w, t, task }: Drawing) {
  const spin = (task.end ? 0 : 1) * w * 3
  kit.put('gadget', [x + 0.06, y, z], { scale: size, turn: [0, Math.PI, 0] })
  kit.put('gear.big', [x - 0.02, y + 0.6 * size, z], { scale: size, turn: [0, 0, spin] })
  kit.put('gear.small', [x + 0.3, y + 0.72 * size, z], { scale: size, turn: [0, 0, -spin * 1.5 + 0.2] })
  if (!task.end) kit.limb([x - 0.32, y + 0.22, z], hands.right, 0.028, '#c9cde0')
  if (!task.end) steam(kit, [x + 0.25, y + 0.9, z], t, 0.5, '#e6dcff', 2)
}

const KEEP = 400
/** Work that the dark cut short stays where it was until the lights are back. */
function keptUntil(task: Task, blackouts: SceneState['blackouts']) {
  if (!task.end) return null
  if (task.end.how === 'done' && whereIs(task.tool) === 'pantry') return task.end.at + (lookOfTool(task.tool) === 'fetch' ? 160 : 1900)
  if (task.end.how === 'done' && lookOfTool(task.tool) === 'ladder') return task.end.at + 6000
  if (task.end.how !== 'cut') return task.end.at + 60
  const outage = blackouts.find((b) => Math.abs(b.from - task.end!.at) < 60)
  return outage ? (outage.to === null ? null : outage.to + 100) : task.end.at + 60
}

export function drawTasks(kit: Kit, at: StationLayout, station: Station, hands: Hands, frame: Frame) {
  const { t, dark, scene } = frame
  for (let i = station.tasks.length - 1; i >= 0; i--) {
    const task = station.tasks[i]!
    const until = keptUntil(task, scene.blackouts)
    if (until !== null && t > until + KEEP) continue
    const size = presence(t, task.at, until)
    if (size <= 0.01) continue
    const s = Math.min(t, task.end?.at ?? Infinity) - task.at
    const draw = DRAW[lookOfTool(task.tool)] ?? generic
    draw({ kit, at, hands, task, t, frame, size, k: clamp(s / Math.max(1, task.ms)), w: s / 1000, dark: dark !== null })
  }
}
