/** The head chef. Sleeps on the counter, and wakes up for tickets and for the dark. */
import * as THREE from 'three'
import type { Frame } from '../kit/frame.ts'
import type { Kit } from '../kit/kit.ts'
import { clamp, ease, mix, mixVec, pop, type Vec } from '../kit/math.ts'
import type { Layout } from '../places/layout.ts'

const FUR = '#f2a950', CREAM = '#fff0d6', STRIPE = '#d98a38'
const ANSWER_MS = 1500
const AWAKE_MS = 2600

export function defineCat(kit: Kit) {
  kit.define('cat.body', (s) => {
    s.ball(0.35, FUR, [0, 0.32, 0], { scale: [1, 1.08, 0.95] }).ball(0.22, CREAM, [0, 0.27, 0.17], { scale: [1, 1.15, 0.9] })
    for (const [y, r] of [[0.42, 0.31], [0.54, 0.24]] as const) s.ring(r, 0.035, STRIPE, [0, y, -0.03], { arc: Math.PI * 0.8, turn: [Math.PI / 2, 0, Math.PI * 1.1] })
    for (const side of [-1, 1]) s.ball(0.1, FUR, [side * 0.15, 0.07, 0.29], { scale: [0.9, 0.7, 1.3] }).ball(0.13, FUR, [side * 0.24, 0.13, 0.06], { scale: [0.8, 1, 1.3] })
  }, 1)
  kit.define('cat.head', (s) => {
    s.ball(0.3, FUR, [0, 0, 0], { scale: [1.12, 0.92, 0.95] })
    for (const side of [-1, 1]) {
      s.cone(0.12, 0.22, FUR, [side * 0.21, 0.24, 0], { turn: [0, 0, -side * 0.3], sides: 6 }).cone(0.07, 0.14, '#ff9fb6', [side * 0.2, 0.23, 0.05], { turn: [0.1, 0, -side * 0.3], sides: 6 })
      s.ball(0.085, CREAM, [side * 0.055, -0.08, 0.23]).ball(0.05, '#ff9d7a', [side * 0.21, -0.05, 0.19], { scale: [1, 0.7, 0.5] })
      for (const y of [-0.05, -0.1]) s.box(0.2, 0.008, 0.008, '#fffaf0', [side * 0.27, y, 0.24], { turn: [0, side * -0.5, side * (y + 0.07) * -3] })
    }
    s.ball(0.032, '#d2485f', [0, -0.025, 0.315])
    for (const x of [-0.07, 0, 0.07]) s.box(0.028, 0.1, 0.03, STRIPE, [x, 0.17, 0.215], { turn: [-0.6, 0, 0] })
  }, 1)
  kit.define('cat.toque', (s) => {
    s.tube(0.19, 0.17, 0.2, '#fffaf0', [0, 0.35, -0.03], { rough: 0.95 })
    for (const [x, z] of [[0, 0.06], [0.14, 0.02], [-0.14, 0.02], [0.08, -0.13], [-0.08, -0.13], [0, -0.02]] as const) s.ball(0.15, '#fffaf0', [x, 0.52, z - 0.03], { rough: 0.95 })
  }, 1)
  kit.define('cat.collar', (s) => { s.ring(0.19, 0.04, '#d2485f', [0, 0.62, 0.06], { turn: [Math.PI / 2 + 0.15, 0, 0] }) }, 1)
  const eyes = { battery: true }
  kit.define('cat.awake', (s) => { for (const side of [-1, 1]) s.ball(0.052, '#3a2536', [side * 0.115, 0.045, 0.262], { rough: 0.1 }).ball(0.016, '#ffffff', [side * 0.1, 0.065, 0.308], { glow: 0.5, ...eyes }) }, 1)
  kit.define('cat.asleep', (s) => { for (const side of [-1, 1]) s.ring(0.05, 0.012, '#3a2536', [side * 0.115, 0.05, 0.28], { arc: Math.PI, turn: [0, 0, Math.PI] }) }, 1)
  kit.define('cat.glowing', (s) => { for (const side of [-1, 1]) s.ball(0.056, '#d8ff8a', [side * 0.115, 0.045, 0.262], { glow: 1.5, ...eyes }).ball(0.02, '#1b2a14', [side * 0.115, 0.045, 0.305], { scale: [0.6, 2, 1] }) }, 1)
  kit.define('ticket', (s) => { s.box(0.3, 0.42, 0.02, '#fffaf0', [0, 0.21, 0], { round: 0.008 }); for (const y of [0.32, 0.25, 0.18]) s.box(y > 0.3 ? 0.14 : 0.2, 0.022, 0.024, y > 0.3 ? '#d2485f' : '#b9a7c9', [y > 0.3 ? -0.03 : 0, y, 0.001], { round: 0.002 }) }, 12)
  kit.define('tick', (s) => { s.box(0.07, 0.16, 0.04, '#3fbf7f', [-0.06, 0.03, 0], { turn: [0, 0, 0.75] }).box(0.07, 0.3, 0.04, '#3fbf7f', [0.07, 0.08, 0], { turn: [0, 0, -0.6] }) }, 4)
  kit.define('cross', (s) => { for (const a of [0.78, -0.78]) s.box(0.07, 0.3, 0.04, '#ff5f7a', [0, 0.06, 0], { turn: [0, 0, a] }) }, 4)
}

const root = new THREE.Matrix4()
const part = new THREE.Matrix4()
const skull = new THREE.Matrix4()
const turn = new THREE.Euler(0, 0, 0, 'YXZ')
const scale = new THREE.Vector3()
const point = new THREE.Vector3()
const spin = new THREE.Quaternion()
const where = new THREE.Vector3()

export function drawCat(kit: Kit, layout: Layout, { scene, t, wall, calm, dark, lit, wearing }: Frame): Vec {
  const { at, yaw } = layout.chef
  const { queue, answer } = scene.chef
  const spoken = scene.chef.speech ? t - scene.chef.speech.at : Infinity
  const said = answer ? t - answer.at : Infinity
  // Awake while there is something to read, and for a moment after.
  const reading = queue.length ? ease((t - queue[0]!.at) / 350) : 0
  const lingering = Math.min(said, spoken) < AWAKE_MS ? 1 - ease((Math.min(said, spoken) - AWAKE_MS + 600) / 600) : 0
  const inDark = dark === null ? 0 : ease((dark - 250) / 400)
  const afterDark = scene.power.state === 'on' && scene.power.was === 'off' ? 1 - ease((t - scene.power.at - 700) / 700) : 0
  const up = Math.max(reading, lingering, inDark, afterDark)

  const breath = Math.sin(wall * (up > 0.5 ? 2 : 1.2)) * (calm ? 0.005 : 0.014)
  root.makeRotationY(yaw + (1 - up) * 0.35).setPosition(...at)
  part.compose(where.set(0, 0, 0), spin.identity(), scale.set(mix(1.2, 1, up), mix(0.68, 1, up) + breath, mix(1.12, 1, up)))
  part.premultiply(root)
  kit.putAt('cat.body', part)
  const wears = wearing.cat
  if (wears !== 'scarf') kit.putAt('cat.collar', part)
  if (wears === 'scarf' || wears === 'bow-tie') kit.putAt(`cat.wears.${wears}`, part)

  const nod = said < ANSWER_MS && answer ? Math.sin(said / 95) * (1 - said / ANSWER_MS) : 0
  const scan = queue.length ? Math.sin(t / 260) * 0.24 : 0
  const curious = dark !== null ? Math.sin(dark / 800) * 0.5 : calm ? 0 : Math.sin(wall * 0.8) * 0.1
  turn.set(mix(0.28, queue.length ? 0.3 : 0.02, up) + (answer?.yes ? nod * 0.24 : 0), up * (scan + (queue.length ? 0 : curious)) + (answer && !answer.yes ? nod * 0.45 : 0), mix(0.24, Math.sin(wall * 0.9) * (calm ? 0 : 0.06), up))
  part.makeRotationFromEuler(turn).setPosition(mix(0.12, 0, up), mix(0.46, 0.87, up) + breath, mix(0.24, 0.08, up))
  skull.multiplyMatrices(root, part)
  kit.putAt('cat.head', skull)
  kit.putAt(wears === 'crown' ? 'cat.wears.crown' : 'cat.toque', skull)
  kit.putAt(up < 0.45 ? 'cat.asleep' : lit < 0.25 ? 'cat.glowing' : 'cat.awake', skull)
  // The tail curls around the sleeping cat, and stands up when it's awake.
  let before: Vec | null = null
  for (let i = 0; i <= 7; i++) {
    const k = i / 7
    const sway = calm ? 0 : Math.sin(wall * 1.7 - k * 1.8) * 0.14 * k
    const a = 0.5 + k * 2.1
    const at_ = mixVec([Math.sin(Math.PI - a) * 0.47, 0.07, Math.cos(Math.PI - a) * 0.47], [0.2 + Math.sin(k * 3.2) * 0.26 + sway, 0.08 + k * k * 0.62, -0.26 - Math.sin(k * 2.6) * 0.12], up)
    const next = point.set(...at_).applyMatrix4(root).toArray() as unknown as Vec
    if (before) kit.limb(before, next, 0.06, FUR)
    kit.ball(next, i === 7 ? 0.075 : 0.06, i === 7 ? CREAM : FUR)
    before = next
  }

  drawTickets(kit, layout, scene.chef, t)
  return point.set(0, 0.75, 0).applyMatrix4(skull).toArray() as unknown as Vec
}

/** Tickets fly from the robot to the chef, wait in a row, and go back with an answer. */
function drawTickets(kit: Kit, { chef: { at, tickets: { first, step } }, stations }: Layout, { queue, answer }: Frame['scene']['chef'], t: number) {
  const seat = (i: number): Vec => [at[0] + first[0] + i * step[0], at[1] + first[1] + i * step[1], at[2] + first[2] + i * step[2]]
  const home = (robot: number): Vec => [stations[robot]!.home.x, at[1] + 0.15, stations[robot]!.home.z + 0.75]
  const fly = (a: Vec, b: Vec, k: number): Vec => { const [x, y, z] = mixVec(a, b, ease(k)); return [x, y + Math.sin(clamp(k) * Math.PI) * 0.75, z] }
  queue.forEach(({ robot, at: since }, i) => {
    const k = (t - since) / 550
    kit.put('ticket', fly(home(robot), seat(i), k), { turn: [-0.35 + (1 - ease(k)) * 1.2, 0.5 + (1 - ease(k)) * 6, 0], scale: pop((t - since) / 160) })
  })
  if (!answer) return
  const s = t - answer.at
  if (s > ANSWER_MS + 300) return
  const [x, y, z] = fly(seat(0), home(answer.robot), (s - 450) / 600)
  const size = 1 - ease((s - ANSWER_MS) / 300)
  kit.put('ticket', [x, y, z], { turn: [-0.35, 0.5, 0], scale: size })
  kit.put(answer.yes ? 'tick' : 'cross', [x + 0.05, y + 0.2 + (1 - ease(s / 160)) * 0.4, z + 0.09], { turn: [-0.35, 0.5, 0], scale: size * pop(s / 200) })
}
