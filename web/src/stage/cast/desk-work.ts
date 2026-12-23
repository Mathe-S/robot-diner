/** Work with paper, phones and spoons: how the robots move, and what lies on the table. For the dining room, the office and the town. */
import { arch, clamp, ease, mix, mixVec, pop, type Vec } from '../kit/math.ts'
import type { Kit } from '../kit/kit.ts'
import { GLOSS, METAL, type Shape } from '../kit/shape.ts'
import { from, left, right, type Drawing, type Moving, type Part } from './body.ts'
import { steam } from './effects.ts'
import { foodFor } from './food.ts'

const PAPER = '#fffaf0', INK = '#b9a7c9', WOODEN = '#8a5a48', RED = '#d2485f', GOLD = '#e9bb4f', DARK = '#2a2446'
const lines = (s: Shape, w: number, from: number, count: number, z: number) => { for (let i = 0; i < count; i++) s.box(i % 3 === 2 ? w * 0.6 : w, 0.022, 0.006, INK, [i % 3 === 2 ? -w * 0.2 : 0, from - i * 0.075, z], { round: 0 }) }

export const DESK_SHAPES: [string, (s: Shape) => void, number?][] = [
  ['note-pad', (s) => { s.box(0.56, 0.05, 0.72, '#3f6f9a', [0, 0.025, 0], { round: 0.015 }).box(0.5, 0.03, 0.62, PAPER, [0, 0.06, 0.03]); for (let i = 0; i < 6; i++) s.ring(0.03, 0.009, '#c9cde0', [-0.2 + i * 0.08, 0.08, -0.31], { turn: [0, Math.PI / 2, 0], ...METAL }) }],
  ['pencil', (s) => { s.tube(0.028, 0.028, 0.36, '#ffc561', [0, 0.25, 0], { sides: 6 }).cone(0.028, 0.08, '#f3dcb4', [0, 0.03, 0], { turn: [Math.PI, 0, 0], sides: 6 }).tube(0.03, 0.03, 0.05, RED, [0, 0.45, 0], { sides: 6 }) }],
  ['recipe-card', (s) => { s.box(0.62, 0.44, 0.02, PAPER, [0, 0, 0], { round: 0 }); for (const z of [-0.012, 0.012]) { s.box(0.62, 0.09, 0.006, RED, [0, 0.175, z], { round: 0 }); lines(s, 0.46, 0.07, 4, z) } }, 10],
  ['folder', (s) => { s.box(0.7, 0.5, 0.03, '#e3a93f', [0, 0, -0.03], { round: 0 }).box(0.24, 0.08, 0.03, '#e3a93f', [-0.2, 0.28, -0.03], { round: 0 }).box(0.62, 0.46, 0.03, PAPER, [0, 0.03, 0], { round: 0 }).box(0.7, 0.46, 0.02, '#f0bd59', [0, -0.02, 0.03], { round: 0 }).box(0.3, 0.12, 0.01, PAPER, [0, 0.04, 0.045], { round: 0 }) }, 10],
  ['phone', (s) => {
    s.box(0.52, 0.12, 0.44, DARK, [0, 0.08, 0], { round: 0.05, smooth: 2, ...GLOSS }).box(0.4, 0.14, 0.26, DARK, [0, 0.18, -0.05], { round: 0.05, smooth: 2, ...GLOSS }).tube(0.14, 0.15, 0.03, GOLD, [0, 0.2, 0.12], { turn: [0.5, 0, 0], ...METAL }).tube(0.07, 0.07, 0.04, PAPER, [0, 0.21, 0.12], { turn: [0.5, 0, 0] })
    for (const x of [-0.17, 0.17]) s.box(0.05, 0.1, 0.12, DARK, [x, 0.28, -0.05], { round: 0.02 })
  }],
  ['handset', (s) => { s.pill(0.045, 0.36, DARK, [0, 0, 0], GLOSS); for (const y of [-0.22, 0.22]) s.tube(0.09, 0.07, 0.09, DARK, [0, y, 0.05], { turn: [Math.PI / 2, 0, 0], ...GLOSS }) }],
  ['spoon', (s) => { s.pill(0.018, 0.34, '#c9cde0', [0, 0.2, 0], METAL).ball(0.075, '#c9cde0', [0, -0.03, 0], { scale: [1, 1.3, 0.4], ...METAL }) }],
  ['cloche', (s) => { s.dome(0.44, 0.5, '#dfe3ee', [0, 0, 0], { scale: [1, 0.8, 1], ...METAL }).ring(0.44, 0.02, GOLD, [0, 0.01, 0], { turn: [Math.PI / 2, 0, 0], ...METAL }).ball(0.055, GOLD, [0, 0.39, 0], METAL) }],
  ['score-sign', (s) => { s.tube(0.34, 0.34, 0.05, PAPER, [0, 0.62, 0], { turn: [Math.PI / 2, 0, 0], sides: 26 }).ring(0.34, 0.03, '#3f6f9a', [0, 0.62, 0]).tube(0.028, 0.028, 0.5, WOODEN, [0, 0.08, 0]) }],
  ['form', (s) => { s.box(0.6, 0.02, 0.8, PAPER, [0, 0.01, 0]).box(0.6, 0.008, 0.1, '#3f6f9a', [0, 0.024, -0.33], { round: 0 }); for (let i = 0; i < 5; i++) s.box(i % 3 === 2 ? 0.28 : 0.46, 0.006, 0.025, INK, [i % 3 === 2 ? -0.09 : 0, 0.023, -0.2 + i * 0.08], { round: 0 }) }],
  ['rubber-stamp', (s) => { s.box(0.3, 0.07, 0.2, RED, [0, 0.035, 0], { round: 0.02 }).tube(0.05, 0.08, 0.16, WOODEN, [0, 0.14, 0]).ball(0.085, WOODEN, [0, 0.26, 0], GLOSS) }],
  ['salt-sack', (s) => { s.ball(0.25, '#e8d9bb', [0, 0.22, 0], { scale: [1, 1, 0.8], rough: 1 }).tube(0.15, 0.09, 0.14, '#f3e8d0', [0, 0.49, 0], { rough: 1 }).ring(0.1, 0.025, '#3f6f9a', [0, 0.43, 0], { turn: [Math.PI / 2, 0, 0] }).box(0.2, 0.16, 0.02, PAPER, [0, 0.22, 0.2]).box(0.1, 0.03, 0.03, '#3f6f9a', [0, 0.23, 0.2]) }],
  ['oven', (s) => { s.box(0.88, 0.62, 0.56, '#c96a4b', [0, 0.33, 0], { round: 0.1, smooth: 2, ...GLOSS }).box(0.52, 0.34, 0.04, DARK, [-0.1, 0.34, 0.28], { round: 0.03 }).box(0.44, 0.26, 0.03, '#ff9a4d', [-0.1, 0.34, 0.295], { round: 0.02, glow: 1.1 }).tube(0.09, 0.11, 0.2, '#c96a4b', [0.24, 0.7, -0.1], GLOSS); for (const y of [0.24, 0.42]) s.tube(0.045, 0.045, 0.04, PAPER, [0.31, y, 0.29], { turn: [Math.PI / 2, 0, 0] }) }],
  ['loaf', (s) => { s.ball(0.2, '#c98142', [0, 0.1, 0], { scale: [1.35, 0.75, 0.85] }); for (const x of [-0.12, 0, 0.12]) s.box(0.03, 0.03, 0.2, '#f0cf94', [x, 0.235 - Math.abs(x) * 0.15, 0], { turn: [0, 0.4, 0] }) }],
  ['parcel', (s) => { s.box(0.56, 0.38, 0.44, '#d9a86c', [0, 0.19, 0], { round: 0.03 }).box(0.1, 0.4, 0.46, RED, [0, 0.19, 0], { round: 0 }).box(0.58, 0.4, 0.1, RED, [0, 0.19, 0], { round: 0 }); for (const x of [-1, 1]) s.ring(0.085, 0.028, RED, [x * 0.09, 0.45, 0], { turn: [0, 0.5, 0], scale: [1, 0.7, 1] }) }],
  ['cool-box', (s) => { s.box(0.78, 0.42, 0.5, '#4a9fc4', [0, 0.22, 0], { round: 0.06, smooth: 2, ...GLOSS }).box(0.68, 0.03, 0.4, '#eaf7ff', [0, 0.43, 0]).box(0.8, 0.07, 0.52, PAPER, [0, 0.32, 0], { round: 0.02 }) }],
  ['cool-lid', (s) => { s.box(0.82, 0.1, 0.54, PAPER, [0, 0.05, 0.27], { round: 0.04, smooth: 2 }) }],
  ['sandwich', (s) => { for (const y of [0.03, 0.17]) s.box(0.34, 0.06, 0.3, '#e8b265', [0, y, 0], { round: 0.025 }); s.box(0.38, 0.03, 0.33, '#8fce62', [0, 0.08, 0]).box(0.35, 0.04, 0.31, '#ffc03d', [0, 0.115, 0]) }],
  ['drone', (s) => { s.ball(0.2, '#fffaf0', [0, 0, 0], { scale: [1.2, 0.6, 1], ...GLOSS }).ball(0.06, '#7fe0c3', [0, 0, 0.19], { glow: 1.4, battery: true }).box(0.8, 0.035, 0.05, DARK, [0, 0.04, 0], { turn: [0, 0.69, 0] }).box(0.8, 0.035, 0.05, DARK, [0, 0.04, 0], { turn: [0, -0.69, 0] }); for (const x of [-0.31, 0.31]) for (const z of [-0.255, 0.255]) s.tube(0.035, 0.035, 0.1, RED, [x, 0.07, z]); for (const x of [-0.12, 0.12]) s.box(0.02, 0.24, 0.02, DARK, [x, -0.2, 0]) }],
  ['step-ladder', (s) => { for (const x of [-0.42, 0.42]) s.box(0.07, 1.5, 0.07, GOLD, [x, 0.75, 0.12], { turn: [-0.16, 0, 0] }).box(0.06, 1.45, 0.06, WOODEN, [x, 0.72, -0.2], { turn: [0.2, 0, 0] }); for (let i = 0; i < 4; i++) s.box(0.86, 0.05, 0.16, GOLD, [0, 0.3 + i * 0.34, 0.2 - i * 0.055], { round: 0 }) }],
  ['alarm-clock', (s) => { s.tube(0.27, 0.27, 0.16, RED, [0, 0.34, 0], { turn: [Math.PI / 2, 0, 0], sides: 26, ...GLOSS }).tube(0.22, 0.22, 0.17, PAPER, [0, 0.34, 0.005], { turn: [Math.PI / 2, 0, 0], sides: 26 }); for (const x of [-1, 1]) s.dome(0.11, 0.5, GOLD, [x * 0.17, 0.57, 0], { turn: [0, 0, -x * 0.5], ...METAL }).tube(0.03, 0.02, 0.14, DARK, [x * 0.16, 0.08, 0], { turn: [0, 0, x * 0.4] }) }],
]

/** The pencil goes along a line, and quickly back for the next one. */
const writing = (w: number) => { const k = (w * 0.9) % 1; return k < 0.8 ? k / 0.8 : 1 - ease((k - 0.8) / 0.2) }
const beat = (w: number, speed: number) => Math.abs(Math.sin(w * speed))

export const DESK_POSES: Record<string, (m: Moving) => Part> = {
  note({ at, w, k }) {
    const [x, y, z] = from(at.home, at.board)
    return { lean: 0.14, headPitch: 0.36, headYaw: -0.05, ...right([x - 0.16 + writing(w) * 0.3, y + 0.32 + beat(w, 19) * 0.02, z - 0.1 + k * 0.22]), ...left([x + 0.4, y + 0.14, z - 0.1]) }
  },
  card: ({ w, k }) => ({ headPitch: 0.24, headYaw: Math.sin(w * 4) * 0.12, lean: 0.03, ...left([0.3, 1.72, 0.66 - arch(k) * 0.06]), ...right([-0.3, 1.72, 0.66 - arch(k) * 0.06]) }),
  phone: ({ w, calm }) => ({ headRoll: 0.16, headYaw: 0.1 + Math.sin(w * 2.2) * 0.12, headPitch: -0.02, lift: calm ? 0 : beat(w, 5) * 0.02, ...left([0.56, 2.02, 0.2]), ...right([-0.46 + Math.sin(w * 5) * 0.06, 1.72 + Math.sin(w * 6.3) * 0.08, 0.58]) }),
  taste({ at, k, w }) {
    const [x, y, z] = from(at.home, at.board)
    const up = ease((k - 0.42) / 0.14) * (1 - ease((k - 0.72) / 0.14))
    return { lean: 0.12 * (1 - up), headPitch: mix(0.32, -0.02, up), headRoll: ease((k - 0.7) / 0.2) * 0.14 + Math.sin(w * 7) * 0.03 * up, ...right([mix(x, -0.12, up), mix(y + 0.38, 1.98, up), mix(z - 0.08, 0.56, up)]), ...left([x + 0.42, y + 0.12, z - 0.12]) }
  },
  score: ({ k }) => ({ headPitch: 0.06, headYaw: -0.12, lift: arch(k / 0.4) * 0.05, ...right([-0.78, mix(1.4, 2.0, ease(k / 0.3)), 0.42]), ...left([0.42, 1.44, 0.6]) }),
  sign({ at, k }) {
    const [x, y, z] = from(at.home, at.board)
    const down = arch((k - 0.38) / 0.26)
    return { lean: 0.08 + down * 0.1, headPitch: 0.3, ...right([x, y + 0.86 - down * 0.52, z - 0.02]), ...left([x + 0.42, y + 0.12, z - 0.1]) }
  },
  season({ at, w }) {
    const [x, y, z] = from(at.home, at.board)
    return { lean: 0.08, headPitch: 0.3, headRoll: 0.06, ...right([x + 0.02, y + 0.92 + Math.sin(w * 22) * 0.06, z - 0.02]), ...left([x + 0.44, y + 0.16, z - 0.12]) }
  },
  bake({ at, k, w, calm }) {
    const [x, y, z] = from(at.home, at.side)
    const out = ease((k - 0.76) / 0.12)
    return { headYaw: 0.45, headPitch: 0.26 - out * 0.2, lift: calm ? 0 : beat(w, 4) * 0.02 + out * 0.05, ...left([x + 0.3, y + mix(0.5, 1.0, out), z - 0.2]), ...right([x - 0.5, y + mix(0.42, 0.9, out), z - 0.1]) }
  },
  deliver({ k }) {
    const out = ease((k - 0.35) / 0.4)
    return { lean: 0.04 + out * 0.16, headPitch: 0.1, ...left([0.38, 1.66, 0.64 + out * 0.6]), ...right([-0.38, 1.66, 0.64 + out * 0.6]) }
  },
  greet: ({ w, k }) => ({ headRoll: 0.12, headPitch: -0.06, lean: 0.05, ...right([-0.78 + Math.sin(w * 15) * 0.16, 2.1, 0.32]), ...left([0.42, 1.42, 0.6]), lift: arch(k) * 0.06 }),
  'cool-box'({ at, k }) {
    const [x, y, z] = from(at.home, at.board)
    const up = ease((k - 0.5) / 0.25)
    return { lean: 0.16 * (1 - up), headPitch: 0.3 - 0.2 * up, ...right([x - 0.1, y + mix(0.45, 0.95, up), z - 0.05]), ...left([x + 0.45, y + 0.4, z - 0.15]) }
  },
  drone({ at, k }) {
    const [x, y, z] = from(at.home, at.board), up = ease(k / 0.35), bye = ease((k - 0.5) / 0.2)
    return { headPitch: mix(0.2, -0.35, up), headYaw: -0.1 + bye * 0.2, ...right([x - 0.42, y + mix(0.35, 1.1, up), z - 0.1]), ...left([x + 0.42, y + mix(0.35, 1.1, up) + bye * 0.12, z - 0.1]) }
  },
  ladder({ k, w, calm }) {
    const up = ease(k / 0.3) * (1 - ease((k - 0.86) / 0.14))
    return { lift: up * 0.62, headPitch: -0.3 * up, roll: calm ? 0 : Math.sin(w * 6) * 0.025 * up, ...right([-0.3, mix(1.3, 2.25, up), 0.62]), ...left([0.3, mix(1.3, 2.25, up), 0.62]) }
  },
  clock({ at, w }) {
    const [x, y, z] = from(at.home, at.board)
    return { headPitch: 0.28, headRoll: 0.08, ...left([x + 0.32, y + 0.4, z - 0.12]), ...right([x - 0.36, y + 0.46 + beat(w, 6) * 0.05, z - 0.12]) }
  },
}

/** Two hands hold it, and it faces the reader. The back is printed too, so the viewer sees what it is. */
const between = ({ hands }: Drawing, up = 0): Vec => { const [x, y, z] = mixVec(hands.left, hands.right, 0.5); return [x, y + up, z] }

/** What hangs above the table afterwards. */
function decoration(kit: Kit, what: string, id: number, [x, y, z]: Vec, size: number, table: Vec) {
  const kind = /balloon/i.test(what) ? 0 : /flower/i.test(what) ? 1 : /candle/i.test(what) ? 2 : /lantern/i.test(what) ? 3 : id % 4
  const colors = [RED, '#7fb3c9', '#ffc561', '#ff9fb6', '#8fce62']
  if (kind === 0) for (let i = 0; i < 3; i++) {
    const at: Vec = [x + (i - 1) * 0.36, y + (i % 2) * 0.22, z]
    kit.put('ball', at, { scale: [0.2 * size, 0.25 * size, 0.2 * size], color: colors[i]! })
    kit.limb([at[0], at[1] - 0.24, z], [table[0] - 0.75, table[1] + 0.05, table[2]], 0.008, PAPER)
  }
  else for (let i = 0; i < 7; i++) {
    const k = i / 6 - 0.5, at: Vec = [x + k * 1.5, y + k * k * 1.1 - 0.1, z]
    if (i < 6) { const next = (i + 1) / 6 - 0.5; kit.limb(at, [x + next * 1.5, y + next * next * 1.1 - 0.1, z], 0.012, '#5f8f55') }
    if (kind === 1) kit.ball([at[0], at[1] - 0.04, at[2]], 0.09 * size, colors[i % 5]!)
    else if (i % 2) { kit.ball([at[0], at[1] - 0.14, at[2]], (kind === 2 ? 0.06 : 0.13) * size, kind === 2 ? PAPER : '#ffb868'); kit.spark([at[0], at[1] - (kind === 2 ? 0.03 : 0.14), at[2] + (kind === 2 ? 0 : 0.12)], 0.045 * size, '#ffd98f', 1.7) }
  }
}

/** Rests on the table, warms up, and then goes over the roofs. */
export function droneAt([x, y, z]: Vec, k: number, w: number): Vec {
  const up = ease(k / 0.35), away = clamp((k - 0.45) / 0.55) ** 2
  return [x + away * 5, y + 0.34 + up * 0.75 + Math.sin(w * 9) * 0.03 * up + away * 6, z - away * 7]
}

/** Found in a drawer, carried back, and laid on the table where the viewer can see it. */
function lay({ kit, hands, at, task, t, k, size }: Drawing, what: string, count: number) {
  if (task.show.problem || k < 0.48) return
  const middle = mixVec(hands.left, hands.right, 0.5), { yaw } = hands.pose
  const down = task.end ? ease((t - task.end.at - 420) / 420) : 0
  for (let i = 0; i < count; i++) {
    const o = i - (count - 1) / 2
    const held: Vec = [middle[0] + o * 0.2, middle[1] + 0.1 - Math.abs(o) * 0.04, middle[2] + o * 0.03]
    const laid: Vec = [at.side[0] - 0.12 + o * 0.42, at.side[1] + 0.05 + i * 0.012, at.side[2] - 0.25 + Math.abs(o) * 0.1]
    const [x, y, z] = mixVec(held, laid, down)
    kit.put(what, [x, y + arch(down) * 0.2, z], { scale: size * pop((k - 0.48 - i * 0.05) / 0.12), turn: [mix(-0.2, -Math.PI / 2, down), yaw * (1 - down), -o * 0.28] })
  }
}

export const DESK_PROPS: Record<string, (s: Drawing) => void> = {
  note({ kit, at: { board: [x, y, z] }, hands, size, k, w, task }) {
    kit.put('note-pad', [x, y, z], { scale: size })
    const row = Math.min(5, Math.floor(k * 6))
    for (let i = 0; i <= row; i++) {
      const long = i < row ? 1 : writing(w)
      kit.put('ball', [x - 0.18 + long * 0.18, y + 0.08, z - 0.16 + i * 0.08], { scale: [0.18 * long * size + 0.003, 0.006, 0.012], color: '#5b4a86' })
    }
    if (!task.end) kit.put('pencil', [hands.right[0], hands.right[1] - 0.2, hands.right[2]], { turn: [0.35, 0, 0.35] })
  },
  card(s) { s.kit.put('recipe-card', between(s, 0.16), { scale: s.size, turn: [-0.3, 0, 0] }) },
  file(s) { lay(s, 'folder', 1) },
  /** What the cellar has on it: one to three cards, like a hand in a card game. */
  cards(s) { lay(s, 'recipe-card', Array.isArray(s.task.show.cards) ? Math.min(3, s.task.show.cards.length) : 1) },
  phone({ kit, at: { side: [x, y, z] }, hands: { left: hand, head }, size, t, task }) {
    const ringing = task.end ? 0 : Math.sin(t / 28) * 0.02
    kit.put('phone', [x + ringing, y, z], { scale: size })
    if (task.end) { kit.put('handset', [x, y + 0.36, z - 0.05], { scale: size, turn: [-Math.PI / 2, 0, Math.PI / 2] }); return }
    kit.put('handset', hand, { scale: size, turn: [0, -Math.PI / 2, 0.15] })
    // A curly wire, and little waves of sound.
    for (let i = 0; i < 9; i++) { const k = i / 8; kit.ball([mix(hand[0], x, k) + Math.sin(i * 2.4) * 0.03, mix(hand[1] - 0.24, y + 0.2, k) - arch(k) * 0.16, mix(hand[2], z, k)], 0.022, DARK) }
    for (let i = 0; i < 3; i++) { const k = (t / 700 + i / 3) % 1; kit.spark([head[0] + 0.75 + k * 0.4, head[1] + 0.35 + k * 0.12, head[2] + 0.1], 0.045 * arch(k) * size, '#ffe3a8', 1.3) }
  },
  taste({ kit, at: { board, stool }, hands, size, k, task, t }) {
    // The dish comes from the cart, and the lid goes up.
    const come = ease(k / 0.26)
    const [x, y, z] = mixVec([stool[0], board[1], stool[2] - 0.4], board, come)
    kit.put('plate', [x, y + arch(come) * 0.3, z], { scale: size })
    if (!task.show.empty) { kit.put(`food.${foodFor(String(task.show.dish ?? ''))}`, [x, y + 0.06 + arch(come) * 0.3, z], { scale: size }); if (come >= 1) steam(kit, [x, y + 0.3, z], t, 0.5 * size, '#fff6ea', 3) }
    const lid = ease((k - 0.2) / 0.16)
    kit.put('cloche', [x + lid * 0.72, y + 0.07 + arch(lid) * 0.5 + arch(come) * 0.3 * (1 - lid), z - lid * 0.1], { scale: size, turn: [0, 0, -arch(lid) * 0.6] })
    if (!task.end && k > 0.28) kit.put('spoon', [hands.right[0], hands.right[1] - 0.1, hands.right[2] + 0.04], { turn: [0.5, 0, 0.3] })
  },
  score({ kit, hands: { right: [x, y, z] }, size, task }) {
    kit.put('score-sign', [x, y, z], { scale: size * 1.15 })
    const { score } = task.show
    const middle = y + 0.62 * 1.15
    if (typeof score !== 'number') { kit.put('ball', [x, middle, z + 0.05], { scale: [0.14 * size, 0.035 * size, 0.03], color: INK }); return }
    // Up to five lights in a ring: the more, the better the dish.
    const full = Math.round(clamp(score) * 5)
    for (let i = 0; i < 5; i++) { const a = Math.PI / 2 - (i / 5) * Math.PI * 2; kit.ball([x + Math.cos(a) * 0.21, middle + Math.sin(a) * 0.21, z + 0.04], 0.07 * size, i < full ? (full > 3 ? '#3fbf7f' : '#ffb92e') : '#ddd5e6') }
  },
  sign({ kit, at: { board: [x, y, z] }, hands, size, k, task }) {
    kit.put('form', [x, y, z], { scale: size })
    if (!task.end) kit.put('rubber-stamp', [hands.right[0], hands.right[1] - 0.32, hands.right[2]], { scale: size })
    const good = task.show.verdict !== 'failed'
    if (k > 0.52) kit.put(good ? 'tick' : 'cross', [x + 0.05, y + 0.05, z + 0.12], { scale: size * 0.9, turn: [-Math.PI / 2, 0, 0] })
  },
  season({ kit, at: { board: [x, y, z] }, hands: { right: [hx, hy, hz] }, size, task, w }) {
    kit.put('mixing-bowl', [x, y, z], { scale: size })
    if (task.end) { kit.put('salt-sack', [x - 0.55, y, z], { scale: size }); return }
    kit.put('salt-sack', [hx, hy + 0.12, hz], { scale: size * 0.9, turn: [0, 0, 2.5] })
    for (let i = 0; i < 9; i++) { const fall = (w * 2.4 + i / 9) % 1; kit.ball([hx - 0.12 + Math.sin(i * 5) * 0.08, mix(hy - 0.32, y + 0.26, fall), hz + Math.cos(i * 7) * 0.06], 0.016, '#ffffff') }
  },
  bake({ kit, at: { side: [x, y, z] }, size, k, t, dark, task }) {
    kit.put('oven', [x, y, z], { scale: size })
    const out = ease((k - 0.76) / 0.12)
    if (!dark && !task.end) steam(kit, [x + 0.24, y + 0.85, z - 0.1], t, 0.6 * size, '#fff6ea', 3)
    if (out > 0) {
      // A roast has a name, bread is just bread.
      const { dish } = task.show
      kit.put(typeof dish === 'string' ? `food.${foodFor(dish)}` : 'loaf', [x - 0.1, y + 0.66 * size + out * 0.12, z], { scale: size * pop((k - 0.76) / 0.1), turn: [0, 0.3, 0] })
      steam(kit, [x - 0.1, y + 1, z], t, 0.5 * size, '#fff6ea', 2)
    }
  },
  deliver(s) {
    const { kit, at: { plate }, k, size } = s
    const out = ease((k - 0.62) / 0.38), [x, y, z] = between(s, -0.2)
    kit.put('parcel', mixVec([x, y, z], [plate[0], plate[1], plate[2] + 0.05], out), { scale: size })
  },
  greet() {},
  ladder({ kit, at: { home, board }, hands, size, k, task, t, frame }) {
    kit.put('step-ladder', [home.x, 0.05, home.z + 0.1], { scale: size })
    // Up in the hands first, and then it stays above the table.
    const up = ease((k - 0.45) / 0.3), sway = frame.calm ? 0 : Math.sin(t / 420) * 0.04
    const [x, y, z] = mixVec(mixVec(hands.left, hands.right, 0.5), [board[0] + 0.05, board[1] + 2.45, board[2] + 0.3], up)
    decoration(kit, String(task.show.what ?? ''), task.id, [x + sway, y, z], size, board)
  },
  drone({ kit, at: { board }, size, k, w, task, t }) {
    if (task.end && k >= 1) return
    const [x, y, z] = droneAt(board, k, w)
    kit.put('drone', [x, y, z], { scale: size, turn: [clamp((k - 0.4) / 0.2) * 0.3, 0.4, 0] })
    kit.put('loaf', [x, y - 0.36 * size, z], { scale: size * 0.9, turn: [0, 0.4, 0] })
    for (const dx of [-0.36, 0.36]) for (const dz of [-0.3, 0.3]) kit.put('ball', [x + dx * 0.92 + dz * 0.39, y + 0.13, z + dz * 0.92 - dx * 0.39], { scale: [0.2 * size, 0.008, 0.035], turn: [0, t / 14 + dx, 0], color: '#dfe3ee' })
  },
  'cool-box'({ kit, at: { board: [x, y, z] }, hands: { right: [hx, hy, hz] }, size, k, t }) {
    kit.put('cool-box', [x, y, z], { scale: size, turn: [0, Math.PI, 0] })
    const open = ease(k / 0.25)
    kit.put('cool-lid', [x, y + 0.42 * size, z + 0.27], { scale: size, turn: [-open * 1.9, Math.PI, 0] })
    if (open > 0.5) steam(kit, [x, y + 0.45, z], t, 0.55 * size, '#dff3ff', 4)
    if (k > 0.5) kit.put('sandwich', [hx, hy - 0.14, hz + 0.05], { scale: size * pop((k - 0.5) / 0.12), turn: [0.2, 0.3, 0] })
  },
  clock({ kit, at: { board: [x, y, z] }, size, k, w, task, frame }) {
    const loud = k > 0.8 && !task.end && !frame.calm ? Math.sin(w * 70) * 0.03 : 0
    kit.put('alarm-clock', [x + loud, y, z], { scale: size, turn: [0, 0, loud * 2] })
    // The hands run through the time that the work takes.
    for (const [turns, long, thick] of [[k * 2, 0.17, 0.014], [k / 6 + 0.1, 0.11, 0.02]] as const) {
      const a = turns * Math.PI * 2, middle: Vec = [x + loud, y + 0.34 * size, z + 0.1]
      kit.limb(middle, [middle[0] + Math.sin(a) * long * size, middle[1] + Math.cos(a) * long * size, middle[2]], thick, DARK)
    }
  },
}
