/** Things from the shop: hats for robots, and something nice for the chef. Unknown ids are simply not drawn. */
import type { RobotId } from '../../../../shared/types.ts'
import type { Kit } from '../kit/kit.ts'
import { GLOSS, METAL, type Shape } from '../kit/shape.ts'
import { ROBOTS } from './looks.ts'

export type Wearing = Readonly<Record<string, string>>

type Head = { w: number; h: number; d: number; round: number }
type Hat = {
  /** The hat sits where the antenna is. */
  covers: boolean
  /** Around the middle of the top of the head. */
  draw: (s: Shape, head: Head) => void
}

const RED = '#d2485f', CREAM = '#fffaf0', GOLD = '#ffc93f'
/** Round heads need a hat that sits a little deeper. */
const sink = ({ round }: Head) => (round > 0.35 ? 0.06 : 0.015)

const HATS: Record<string, Hat> = {
  'paper-hat': {
    covers: true,
    draw(s, head) {
      const y = -sink(head)
      for (const side of [-1, 1]) s.box(0.72, 0.3, 0.05, CREAM, [0, y + 0.15, side * 0.15], { turn: [side * -0.28, 0, 0], round: 0.02, rough: 0.95 }).box(0.73, 0.06, 0.055, RED, [0, y + 0.09, side * 0.168], { turn: [side * -0.28, 0, 0], round: 0.01, rough: 0.95 })
      for (const side of [-1, 1]) s.box(0.05, 0.26, 0.3, CREAM, [side * 0.35, y + 0.13, 0], { turn: [0, 0, side * 0.12], round: 0.02, rough: 0.95 })
      s.box(0.7, 0.03, 0.2, '#e8dcc4', [0, y + 0.22, 0], { rough: 0.95 })
    },
  },
  propeller: {
    covers: true,
    draw(s, head) {
      const y = -sink(head) - 0.02
      s.dome(0.36, 0.5, '#4f86d9', [0, y, 0], { scale: [1, 0.72, 1], rough: 0.9 })
      const colors = [RED, '#ffc561', '#5fb56a', '#fffaf0']
      for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; s.ball(0.2, colors[i]!, [Math.cos(a) * 0.17, y + 0.045, Math.sin(a) * 0.17], { scale: [0.98, 0.98, 0.98], rough: 0.9 }) }
      s.box(0.42, 0.035, 0.24, RED, [0, y + 0.03, 0.4], { round: 0.016, turn: [0.12, 0, 0] }).tube(0.02, 0.02, 0.16, '#c9cde0', [0, y + 0.32, 0], METAL)
    },
  },
  'party-hat': {
    covers: true,
    draw(s, head) {
      const y = -sink(head)
      s.cone(0.24, 0.56, '#ff7da8', [0, y + 0.28, 0], { sides: 22, rough: 0.8 })
      for (const [r, h] of [[0.205, 0.09], [0.125, 0.28], [0.05, 0.45]] as const) s.ring(r, 0.02, '#ffe49a', [0, y + h, 0], { turn: [Math.PI / 2, 0, 0] })
      for (let i = 0; i < 9; i++) { const k = 0.14 + (i % 3) * 0.13, r = 0.235 * (1 - k / 0.56); s.ball(0.026, i % 2 ? '#7fe0c3' : CREAM, [Math.cos(i * 2.1) * r, y + k, Math.sin(i * 2.1) * r]) }
      s.ball(0.085, CREAM, [0, y + 0.58, 0], { fine: 9, rough: 1 })
    },
  },
  flowers: {
    covers: false,
    draw(s, { w, h, d, round }) {
      const colors = [CREAM, '#ff9fb6', '#ffe49a', '#c9a2f2', '#ff8d7a']
      const wide = w / 2 - round * 0.42 + 0.03, deep = d / 2 - round * 0.42 + 0.03, power = round > 0.35 ? 1 : 0.55
      const y = -round * 0.28 * Math.min(1, h)
      const bend = (v: number) => Math.sign(v) * Math.abs(v) ** power
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, x = bend(Math.cos(a)) * wide, z = bend(Math.sin(a)) * deep
        s.ball(0.075, '#5fa554', [x * 0.98, y + 0.01, z * 0.98], { scale: [1, 0.6, 1], fine: 6 })
        if (i % 2) { s.ball(0.06, '#7cc26a', [x, y + 0.05, z], { scale: [1.2, 0.5, 0.7], turn: [0, a, 0.4], fine: 6 }); continue }
        for (let p = 0; p < 5; p++) s.ball(0.042, colors[(i / 2) % 5]!, [x + Math.cos(p * 1.257) * 0.055, y + 0.075, z + Math.sin(p * 1.257) * 0.055], { scale: [1, 0.7, 1], fine: 6 })
        s.ball(0.034, '#ffb92e', [x, y + 0.1, z], { fine: 6 })
      }
    },
  },
  headphones: {
    covers: false,
    draw(s, { w, h }) {
      // From ear to ear, just clear of the head.
      const side = w / 2 + 0.09, top = 0.07, middle = -h / 2
      let before: readonly [number, number] | null = null
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI
        const at = [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.55 * side, middle + Math.sin(a) ** 0.55 * (top - middle)] as const
        if (before) { const dx = at[0] - before[0], dy = at[1] - before[1]; s.box(Math.hypot(dx, dy) + 0.03, 0.05, 0.13, '#2a2446', [(at[0] + before[0]) / 2, (at[1] + before[1]) / 2, 0], { turn: [0, 0, Math.atan2(dy, dx)], round: 0.02 }) }
        before = at
      }
      s.box(0.42, 0.045, 0.15, RED, [0, top + 0.005, 0], { round: 0.02 })
      for (const x of [-side, side]) s.tube(0.2, 0.2, 0.13, RED, [x + Math.sign(x) * 0.04, middle, 0], { turn: [0, 0, Math.PI / 2], ...GLOSS }).tube(0.215, 0.215, 0.06, '#2a2446', [x - Math.sign(x) * 0.03, middle, 0], { turn: [0, 0, Math.PI / 2] }).tube(0.1, 0.1, 0.14, GOLD, [x + Math.sign(x) * 0.045, middle, 0], { turn: [0, 0, Math.PI / 2], ...METAL })
    },
  },
  'top-hat': {
    covers: true,
    draw(s, head) {
      const y = -sink(head)
      s.tube(0.46, 0.46, 0.045, '#2b2540', [0, y + 0.02, 0], { sides: 30, rough: 0.5 }).ring(0.455, 0.028, '#2b2540', [0, y + 0.028, 0], { turn: [Math.PI / 2, 0, 0], rough: 0.5 })
      s.tube(0.33, 0.28, 0.5, '#2b2540', [0, y + 0.28, 0], { sides: 30, rough: 0.5 }).tube(0.292, 0.287, 0.1, RED, [0, y + 0.1, 0], { sides: 30, ...GLOSS }).ring(0.32, 0.018, '#443a63', [0, y + 0.53, 0], { turn: [Math.PI / 2, 0, 0] })
      s.box(0.12, 0.09, 0.03, GOLD, [0, y + 0.1, 0.295], METAL)
    },
  },
}

export function defineWearing(kit: Kit, heads: Record<RobotId, { size: readonly [number, number, number]; round: number }>) {
  for (const robot of ROBOTS) {
    const { size: [w, h, d], round } = heads[robot]
    for (const [id, hat] of Object.entries(HATS)) kit.define(`${robot}.wears.${id}`, (s) => hat.draw(s, { w, h, d, round }), 1)
  }
  kit.define('propeller.blade', (s) => { for (const side of [-1, 1]) s.box(0.34, 0.025, 0.1, side > 0 ? '#ffc561' : RED, [side * 0.17, 0, 0], { round: 0.012, turn: [side * 0.35, 0, 0] }); s.ball(0.045, CREAM) }, 3)
  kit.define('cat.wears.bow-tie', (s) => { for (const side of [-1, 1]) s.cone(0.13, 0.2, RED, [side * 0.12, 0.57, 0.33], { turn: [0, 0, side * Math.PI / 2], sides: 5, ...GLOSS }); s.ball(0.055, '#ff8d7a', [0, 0.57, 0.35]) }, 1)
  kit.define('cat.wears.scarf', (s) => {
    s.ring(0.21, 0.085, '#c8344b', [0, 0.6, 0.05], { turn: [Math.PI / 2 + 0.12, 0, 0], rough: 1 }).box(0.17, 0.4, 0.07, '#c8344b', [0.13, 0.4, 0.3], { turn: [-0.12, 0.2, 0.14], round: 0.03, rough: 1 })
    for (const y of [0.32, 0.42]) s.box(0.175, 0.035, 0.075, CREAM, [0.13 + (0.4 - y) * 0.14, y, 0.302], { turn: [-0.12, 0.2, 0.14], round: 0.01, rough: 1 })
  }, 1)
  kit.define('cat.wears.crown', (s) => {
    s.tube(0.17, 0.155, 0.11, GOLD, [0, 0.31, -0.01], { sides: 20, ...METAL })
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; s.cone(0.055, 0.15, GOLD, [Math.cos(a) * 0.145, 0.42, Math.sin(a) * 0.145 - 0.01], { sides: 5, ...METAL }).ball(0.027, i % 2 ? '#7fe0c3' : '#ff7d92', [Math.cos(a) * 0.145, 0.505, Math.sin(a) * 0.145 - 0.01], { glow: 0.4 }) }
    s.ball(0.035, RED, [0, 0.31, 0.155], { ...GLOSS, glow: 0.3 })
  }, 1)
}

/** What a robot has on its head, if that is something we know. */
export function hatOf(wearing: Wearing, robot: RobotId) {
  const id = wearing[robot]
  return id && Object.hasOwn(HATS, id) ? { shape: `${robot}.wears.${id}`, id, covers: HATS[id]!.covers } : null
}
