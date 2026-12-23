import * as THREE from 'three'
import type { Frame } from '../kit/frame.ts'
import type { Kit } from '../kit/kit.ts'
import { arch, clamp, ease, mix, mixAngle, mixVec, type Vec } from '../kit/math.ts'
import { GLOSS, type Shape } from '../kit/shape.ts'
import type { Layout } from '../places/layout.ts'
import type { Guest, Station } from '../timeline.ts'
import { drawCart, loadOf } from './cart.ts'
import { GUEST_LOOKS, type GuestLook } from './looks.ts'
import { eaten } from './plates.ts'

const STANDING = 0.62
const SPEED = 0.0062
const HOP_MS = 300
const QUEUE_MS = 240
const TOGETHER_MS = 60
const FEELS_MS = 1700

const lookOf = (guest: Guest) => ((guest.look % GUEST_LOOKS.length) + GUEST_LOOKS.length) % GUEST_LOOKS.length

function torso(cut: number) {
  return (s: Shape) => {
    s.pill(0.35, 0.4, '#ffffff', [0, 0.52, 0], { scale: [1, 1, 0.86] })
    s.ring(0.2, 0.055, '#d9d5e2', [0, 0.95, 0.01], { turn: [Math.PI / 2, 0, 0] })
    if (cut === 0) for (const y of [0.42, 0.6, 0.78]) s.ball(0.03, '#fff3dc', [0, y, 0.31 - Math.abs(y - 0.55) * 0.08])
    if (cut === 1) s.tube(0.33, 0.48, 0.34, '#ffffff', [0, 0.2, 0.02], { scale: [1, 1, 0.9] }).box(0.72, 0.06, 0.62, '#c9c3d6', [0, 0.38, 0], { round: 0.03 })
    if (cut === 2) { s.box(0.46, 0.4, 0.1, '#b9b4cc', [0, 0.45, 0.27], { round: 0.04 }); for (const x of [-0.17, 0.17]) s.box(0.07, 0.4, 0.62, '#b9b4cc', [x, 0.72, 0], { round: 0.03 }) }
  }
}

function headOf({ skin, hair, style, accent, extra }: GuestLook) {
  return (s: Shape) => {
    s.ball(0.33, skin, [0, 0.36, 0]).tube(0.1, 0.12, 0.14, skin, [0, 0.04, 0])
    for (const side of [-1, 1]) {
      s.ball(0.042, '#2a2446', [side * 0.12, 0.37, 0.305], GLOSS).ball(0.055, '#e98f84', [side * 0.2, 0.28, 0.25], { scale: [1, 0.7, 0.5] }).ball(0.07, skin, [side * 0.325, 0.35, 0])
      if (extra === 'glasses') s.ring(0.085, 0.017, '#2a2446', [side * 0.125, 0.37, 0.32])
    }
    s.ball(0.045, skin, [0, 0.31, 0.33])
    if (extra === 'glasses') s.box(0.08, 0.02, 0.02, '#2a2446', [0, 0.38, 0.34])
    if (extra === 'beard') s.ball(0.25, hair, [0, 0.22, 0.12], { scale: [1.05, 0.75, 0.85] })
    if (extra === 'moustache') for (const side of [-1, 1]) s.pill(0.035, 0.09, hair, [side * 0.07, 0.25, 0.32], { turn: [0, 0, side * 1.25] })
    const cap = (r = 0.37, tilt = -0.38) => s.dome(r, 0.56, hair, [0, 0.39, -0.035], { turn: [tilt, 0, 0] })
    switch (style) {
      case 'cap': cap().dome(0.385, 0.5, accent, [0, 0.42, -0.02], { turn: [-0.12, 0, 0] }).box(0.5, 0.05, 0.32, accent, [0, 0.47, 0.38], { round: 0.025, turn: [0.1, 0, 0] }).ball(0.045, '#fffaf0', [0, 0.81, -0.02]); break
      case 'bun': cap().ball(0.18, hair, [0, 0.8, -0.14]).ring(0.12, 0.035, accent, [0, 0.71, -0.12], { turn: [1.3, 0, 0] }); break
      case 'long': cap(0.38).box(0.66, 0.74, 0.32, hair, [0, 0.16, -0.2], { round: 0.15, smooth: 3 }); break
      case 'bob': cap(0.38); for (const side of [-1, 1]) s.ball(0.17, hair, [side * 0.27, 0.22, -0.06], { scale: [0.75, 1.35, 1.1] }); s.ball(0.3, hair, [0, 0.27, -0.14]); break
      case 'curls': for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.33 * Math.sqrt((i + 0.5) / 13); s.ball(0.15, hair, [Math.cos(a) * r, 0.68 - r * 0.75, Math.sin(a) * r - 0.09], { fine: 9 }) } break
      case 'bald': for (const side of [-1, 1]) s.ball(0.12, hair, [side * 0.27, 0.3, -0.1], { scale: [0.7, 1.1, 1.3] }); break
      case 'beanie': cap(0.36, -0.2).dome(0.39, 0.46, accent, [0, 0.43, -0.03], { turn: [-0.2, 0, 0], rough: 0.95 }).ring(0.36, 0.06, '#fffaf0', [0, 0.47, -0.02], { turn: [Math.PI / 2 - 0.2, 0, 0], rough: 0.95 }).ball(0.1, '#fffaf0', [0, 0.85, -0.1], { rough: 1 }); break
      case 'scarf': s.dome(0.4, 0.62, accent, [0, 0.38, -0.05], { turn: [-0.5, 0, 0], rough: 0.85 }).ball(0.3, accent, [0, 0.2, -0.14], { scale: [1.12, 0.9, 1] }).ring(0.27, 0.075, accent, [0, 0.12, 0.03], { turn: [1.35, 0, 0] }); break
      case 'tail': cap().ball(0.11, hair, [0, 0.55, -0.38]).pill(0.09, 0.3, hair, [0, 0.32, -0.46], { turn: [0.25, 0, 0] }).ring(0.075, 0.03, accent, [0, 0.52, -0.42], { turn: [0.9, 0, 0] }); break
      case 'sunhat': cap(); s.ball(0.28, hair, [0, 0.2, -0.16]).tube(0.6, 0.62, 0.045, '#f2dca4', [0, 0.53, -0.04], { turn: [-0.14, 0, 0], sides: 28, rough: 0.95 }).dome(0.34, 0.5, '#f2dca4', [0, 0.53, -0.05], { turn: [-0.14, 0, 0], rough: 0.95 }).ring(0.335, 0.04, accent, [0, 0.575, -0.05], { turn: [Math.PI / 2 - 0.14, 0, 0] }); break
      case 'quiff': cap(0.365, -0.5).ball(0.17, hair, [0.03, 0.73, 0.15], { scale: [1.35, 0.8, 1] }); break
      case 'short': cap(0.365, -0.45)
    }
  }
}

export function defineGuests(kit: Kit) {
  for (let cut = 0; cut < 3; cut++) kit.define(`guest.torso.${cut}`, torso(cut), 6)
  GUEST_LOOKS.forEach((look, i) => kit.define(`guest.head.${i}`, headOf(look), 4))
  const line = '#7a2f3c'
  kit.define('mouth.happy', (s) => s.dome(0.085, 0.5, line, [0, 0.215, 0.29], { turn: [Math.PI, 0, 0], scale: [1, 0.9, 0.5] }), 6)
  kit.define('mouth.calm', (s) => s.ring(0.05, 0.012, line, [0, 0.235, 0.315], { arc: Math.PI * 0.7, turn: [0.2, 0, Math.PI * 1.15] }), 6)
  kit.define('mouth.sad', (s) => s.ring(0.055, 0.015, line, [0, 0.175, 0.3], { arc: Math.PI * 0.8, turn: [0.2, 0, Math.PI * 0.1] }), 6)
  kit.define('mouth.wow', (s) => s.ball(0.045, line, [0, 0.2, 0.3], { scale: [1, 1.2, 0.5] }), 6)
}

/** A walk through points at an even pace: where you are after a part of it, and which way you face. */
function along(points: readonly Vec[], k: number): { at: Vec; yaw: number; length: number } {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i]![0], p[2] - points[i]![2]))
  const length = lengths.reduce((a, b) => a + b, 0)
  let rest = clamp(k) * length
  const heading = (i: number) => Math.atan2(points[i + 1]![0] - points[i]![0], points[i + 1]![2] - points[i]![2])
  for (let i = 0; i < lengths.length; i++) {
    const step = lengths[i]!
    if (rest > step && i < lengths.length - 1) { rest -= step; continue }
    const part = step ? rest / step : 1
    const next = i + 1 < lengths.length ? ease((rest - step + 0.35) / 0.7) * 0.5 : 0
    const before = i > 0 ? 0.5 - ease((rest + 0.35) / 0.7) * 0.5 : 0
    let yaw = heading(i)
    if (next) yaw = mixAngle(yaw, heading(i + 1), next)
    if (before > 0 && rest < 0.35) yaw = mixAngle(yaw, heading(i - 1), before)
    return { at: mixVec(points[i]!, points[i + 1]!, part), yaw, length }
  }
  return { at: points.at(-1)!, yaw: 0, length }
}

const wayIn = (layout: Layout, robot: number) => along(layout.stations[robot]!.arrive, 0).length

/** Guests who come at the same moment walk in one after another, the one with the longest way first. */
function queueMs(guest: Guest, robot: number, layout: Layout, stations: readonly Station[]): number {
  const own = wayIn(layout, robot)
  return QUEUE_MS * stations.filter((other, i) => i !== robot && [other.guest, other.last].some((one) => one && Math.abs(one.at - guest.at) < TOGETHER_MS)
    && (wayIn(layout, i) > own || (wayIn(layout, i) === own && i < robot))).length
}

/** From the moment the diner lets a guest in until they are in their place. */
export function arriveMs(layout: Layout, stations: readonly Station[], robot: number): number {
  const guest = stations[robot]?.guest
  return (guest ? queueMs(guest, robot, layout, stations) : 0) + wayIn(layout, robot) / SPEED + HOP_MS
}

type Figure = {
  at: Vec; yaw: number; lean: number
  /** 1 while sitting, 0 on two feet. */
  sit: number
  stride: number; swing: number
  left: Vec; right: Vec
  headYaw: number; headPitch: number; headRoll: number
  mouth: 'happy' | 'calm' | 'sad' | 'wow'
}

function seated(guest: Guest, robot: number, layout: Layout, frame: Frame): Figure {
  const { t, wall, calm, dark } = frame
  const { stool, stoolYaw } = layout.stations[robot]!
  const plates = guest.plates.filter((plate) => t >= plate.lands)
  const figure: Figure = {
    at: stool, yaw: stoolYaw, lean: 0.1 + (calm ? 0 : Math.sin(wall * 1.3 + guest.look) * 0.012), sit: layout.visits === 'sit' ? 1 : 0, stride: 0, swing: 0,
    left: [0.3, 0.6, 0.66], right: [-0.3, 0.6, 0.66],
    headYaw: calm ? 0 : Math.sin(wall * 0.6 + guest.look * 1.7) * 0.3, headPitch: 0.02, headRoll: 0, mouth: 'calm',
  }
  if (dark !== null) return { ...figure, lean: 0, headYaw: Math.sin(dark / 520 + robot * 2) * 0.7, headPitch: -0.16, mouth: 'wow', left: [0.22, 0.95, 0.5], right: [-0.22, 0.95, 0.5] }
  const fresh = plates.at(-1) ? t - plates.at(-1)!.lands : Infinity
  if (plates.length > 1) {
    const shrug = ease(fresh / 250)
    return { ...figure, lean: 0.1 - 0.16 * shrug, headPitch: 0.12, headYaw: Math.sin(t / 260) * 0.24, headRoll: 0.16, mouth: 'wow', left: [0.55, 0.85 + shrug * 0.14, 0.4], right: [-0.55, 0.85 + shrug * 0.14, 0.4] }
  }
  if (plates.length === 1) {
    if (fresh < 450) return { ...figure, lean: 0.02, headPitch: 0.16, mouth: 'happy', left: [0.36, 0.95 + arch(fresh / 450) * 0.3, 0.42], right: [-0.36, 0.95 + arch(fresh / 450) * 0.3, 0.42] }
    if (eaten(guest, t) < 1) {
      const bite = (Math.sin((fresh - 450) / 125 - Math.PI / 2) + 1) / 2
      return { ...figure, lean: 0.16, headPitch: 0.2 - bite * 0.14, headYaw: 0, mouth: bite > 0.6 ? 'wow' : 'happy', right: mixVec([-0.14, 0.6, 0.92], [-0.08, 1.16, 0.42], bite) }
    }
    return { ...figure, lean: -0.02, mouth: 'happy' }
  }
  // Waiting: watch the kitchen, tap on the counter now and then.
  const tap = Math.max(0, Math.sin(t / 95)) * (Math.sin(t / 1500 + guest.look) > 0.35 ? 0.05 : 0)
  return { ...figure, right: [-0.3, 0.6 + tap, 0.66] }
}

function withFeeling(figure: Figure, guest: Guest, t: number): Figure {
  const { feeling } = guest
  if (!feeling || t - feeling.at > FEELS_MS) return figure
  const s = t - feeling.at
  const k = ease(s / 200) * (1 - ease((s - FEELS_MS + 250) / 250))
  const wave = Math.abs(Math.sin(s / 150)) * 0.15
  const goal: Partial<Figure> = feeling.mood === 'sad' ? { headPitch: 0.4, lean: 0.24, mouth: 'sad' }
    : feeling.mood === 'confused' ? { headRoll: 0.28, headPitch: 0.05, mouth: 'wow', right: [-0.4, 1.4, 0.2] }
    : { headPitch: -0.12, mouth: 'happy', left: [0.55, 1.35 + wave, 0.25], right: [-0.55, 1.35 + wave, 0.25] }
  return {
    ...figure, ...goal,
    left: mixVec(figure.left, goal.left ?? figure.left, k), right: mixVec(figure.right, goal.right ?? figure.right, k),
    lean: mix(figure.lean, goal.lean ?? figure.lean, k), headPitch: mix(figure.headPitch, goal.headPitch ?? figure.headPitch, k), headRoll: mix(figure.headRoll, goal.headRoll ?? figure.headRoll, k),
  }
}

function walking(place: { at: Vec; yaw: number }, walked: number, glad: number): Figure {
  const stride = walked * 4.6
  const bounce = Math.abs(Math.sin(stride)) * (0.05 + glad * 0.05)
  const reach = Math.sin(stride) * 0.3
  return {
    at: [place.at[0], place.at[1] + STANDING + bounce, place.at[2]], yaw: place.yaw, lean: glad < 0 ? 0.2 : 0.07, sit: 0, stride, swing: 1,
    left: [0.44, 0.32, reach + 0.05], right: [-0.44, 0.32, -reach + 0.05],
    headYaw: 0, headPitch: glad < 0 ? 0.38 : 0, headRoll: 0, mouth: glad > 0 ? 'happy' : glad < 0 ? 'sad' : 'calm',
  }
}

function blend(a: Figure, b: Figure, k: number, hop: number): Figure {
  if (k <= 0) return a
  if (k >= 1) return b
  const at = mixVec(a.at, b.at, k)
  return {
    ...(k < 0.5 ? a : b), at: [at[0], at[1] + arch(k) * hop, at[2]], yaw: mixAngle(a.yaw, b.yaw, k), lean: mix(a.lean, b.lean, k), sit: mix(a.sit, b.sit, k), swing: mix(a.swing, b.swing, k),
    left: mixVec(a.left, b.left, k), right: mixVec(a.right, b.right, k), headYaw: mix(a.headYaw, b.headYaw, k), headPitch: mix(a.headPitch, b.headPitch, k), headRoll: mix(a.headRoll, b.headRoll, k),
  }
}

function present(guest: Guest, robot: number, layout: Layout, frame: Frame, t: number): Figure {
  const route = layout.stations[robot]!.arrive
  const total = wayIn(layout, robot) / SPEED
  const s = t - guest.at - queueMs(guest, robot, layout, frame.scene.stations)
  const chair = s > total ? withFeeling(seated(guest, robot, layout, frame), guest, t) : null
  if (chair && s >= total + HOP_MS) return chair
  const spot = along(route, s / total)
  const walk = walking(spot, clamp(s / total) * spot.length, 0)
  return chair ? blend(walk, chair, ease((s - total) / HOP_MS), layout.visits === 'sit' ? 0.28 : 0.04) : walk
}

const CHEER_MS = 480
function figureOf(guest: Guest, robot: number, layout: Layout, frame: Frame): Figure | null {
  const { t } = frame
  if (!guest.left) return present(guest, robot, layout, frame, t)
  const { at, happy } = guest.left
  const s = t - at
  const before = present(guest, robot, layout, { ...frame, t: at, dark: null }, at)
  const wait = happy ? CHEER_MS : 260
  const cheer: Figure = happy
    ? { ...before, lean: -0.04, headPitch: -0.14, headYaw: 0.5, mouth: 'happy', left: [0.5, 1.5 + Math.abs(Math.sin(s / 90)) * 0.12, 0.2], right: [-0.5, 1.5 + Math.abs(Math.sin(s / 90)) * 0.12, 0.2] }
    : { ...before, headPitch: 0.42, mouth: 'sad', lean: 0.2 }
  if (s < wait) return blend(before, cheer, ease(s / 160), 0)
  const route = layout.stations[robot]!.leave
  const pace = happy ? 1 : 0.8
  const total = along(route, 0).length / (SPEED * pace)
  const k = (s - wait - HOP_MS) / total
  if (k >= 1) return null
  const spot = along(route, Math.max(0, k))
  const walk = walking(spot, Math.max(0, k) * spot.length, happy ? 1 : -1)
  return blend(cheer, walk, ease((s - wait) / HOP_MS), layout.visits === 'sit' ? 0.2 : 0.04)
}

const root = new THREE.Matrix4()
const trunk = new THREE.Matrix4()
const skull = new THREE.Matrix4()
const step = new THREE.Matrix4()
const turn = new THREE.Euler(0, 0, 0, 'YXZ')
const point = new THREE.Vector3()
const on = (matrix: THREE.Matrix4, x: number, y: number, z: number): Vec => { point.set(x, y, z).applyMatrix4(matrix); return [point.x, point.y, point.z] }

/** Draws one guest and tells where the head is, or null when the guest is gone. */
export function drawGuest(kit: Kit, guest: Guest, station: Station, robot: number, layout: Layout, frame: Frame): { head: Vec; at: Vec } | null {
  if (frame.t < guest.at + queueMs(guest, robot, layout, frame.scene.stations)) return null
  const figure = figureOf(guest, robot, layout, frame)
  if (!figure) return null
  const load = layout.visits === 'carts' ? loadOf(guest) : null
  if (load) {
    const { at: [x, y, z], yaw, lean, stride, swing } = figure
    return { at: figure.at, head: drawCart(kit, guest, load, station, [x, y - STANDING, z], yaw, lean * swing, stride, frame.t) }
  }
  const n = lookOf(guest)
  const look = GUEST_LOOKS[n]!
  const { at, yaw, sit, stride, swing } = figure
  root.makeRotationY(yaw).setPosition(...at)
  trunk.multiplyMatrices(root, step.makeRotationX(figure.lean))
  if (sit < 0.5) kit.feet.push([at[0], at[2], 1.1])
  kit.putAt(`guest.torso.${n % 3}`, trunk, look.coat)
  turn.set(figure.headPitch - figure.lean * 0.7, figure.headYaw, figure.headRoll)
  skull.multiplyMatrices(trunk, step.makeRotationFromEuler(turn).setPosition(0, 1, 0))
  kit.putAt(`guest.head.${n}`, skull)
  kit.putAt(`mouth.${figure.mouth}`, skull)
  for (const side of [1, -1]) {
    const hand = side > 0 ? figure.left : figure.right
    const shoulder = on(trunk, side * 0.33, 0.8, 0.02)
    const to = on(root, ...hand)
    const elbow: Vec = [(shoulder[0] + to[0]) / 2, (shoulder[1] + to[1]) / 2 - 0.1, (shoulder[2] + to[2]) / 2]
    kit.ball(shoulder, 0.13, look.coat)
    kit.limb(shoulder, elbow, 0.095, look.coat)
    kit.ball(elbow, 0.095, look.coat)
    kit.limb(elbow, to, 0.085, look.coat)
    kit.ball(to, 0.095, look.skin)
    // Legs: knees forward on the stool, or walking.
    const phase = Math.sin(stride + (side > 0 ? 0 : Math.PI)) * swing
    const lifted = Math.max(0, Math.cos(stride + (side > 0 ? 0 : Math.PI))) * swing * 0.16
    const hip = on(root, side * 0.16, 0.08, 0)
    const knee = on(root, side * mix(0.17, 0.19, sit), mix(-0.2 + lifted * 0.6, 0.06, sit), mix(phase * 0.22 + 0.04, 0.5, sit))
    const foot = on(root, side * 0.17, mix(-0.5 + lifted, -0.44, sit), mix(phase * 0.34, 0.5, sit))
    kit.limb(hip, knee, 0.12, look.legs)
    kit.ball(knee, 0.12, look.legs)
    kit.limb(knee, foot, 0.1, look.legs)
    kit.put('ball', [foot[0] + Math.sin(yaw) * 0.06, foot[1] - 0.02, foot[2] + Math.cos(yaw) * 0.06], { scale: [0.12, 0.09, 0.18], turn: [0, yaw, 0], color: look.shoes })
  }
  return { head: on(skull, 0, 0.75, 0), at }
}
