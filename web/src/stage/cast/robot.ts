import * as THREE from 'three'
import type { RobotId } from '../../../../shared/types.ts'
import type { Frame } from '../kit/frame.ts'
import type { Kit } from '../kit/kit.ts'
import { clamp, ease, mix, random, type Vec } from '../kit/math.ts'
import { GLOSS, type Shape } from '../kit/shape.ts'
import type { Layout } from '../places/layout.ts'
import { ROBOT_LOOKS, ROBOTS } from './looks.ts'
import { defineWearing, hatOf } from './wearing.ts'
import type { Pose } from './body.ts'
import { poseAt } from './pose.ts'
import type { Act } from './acts.ts'
import type { Station } from '../timeline.ts'

const DARK_METAL = '#3a3560'
const NECK = 1.47
const HEAD: Record<RobotId, { size: Vec; round: number }> = {
  bolt: { size: [1, 0.8, 0.82], round: 0.11 },
  pip: { size: [0.96, 0.88, 0.88], round: 0.4 },
  mona: { size: [1.2, 0.78, 0.82], round: 0.26 },
}
export type Face = 'open' | 'blink' | 'happy' | 'sad' | 'confused' | 'wow' | 'off'
const FACES: Face[] = ['open', 'blink', 'happy', 'sad', 'confused', 'wow', 'off']

function base(s: Shape) {
  s.box(0.78, 0.22, 0.72, DARK_METAL, [0, 0.19, 0], { round: 0.11, smooth: 2 })
  for (const side of [-1, 1]) for (const z of [-0.2, 0.2]) {
    s.tube(0.14, 0.14, 0.14, '#241f42', [side * 0.36, 0.14, z], { turn: [0, 0, Math.PI / 2] })
    s.tube(0.06, 0.06, 0.15, '#8f91ac', [side * 0.365, 0.14, z], { turn: [0, 0, Math.PI / 2], sides: 10 })
  }
}

function body(kind: RobotId) {
  const c = ROBOT_LOOKS[kind]
  return (s: Shape) => {
    const width = { bolt: 0.94, pip: 0.94, mona: 1.08 }[kind]
    const round = { bolt: 0.13, pip: 0.36, mona: 0.3 }[kind]
    s.box(width, 1.06, 0.76, c.mid, [0, 0.86, 0], { round, smooth: 4, ...GLOSS })
    s.tube(0.15, 0.19, 0.18, DARK_METAL, [0, 1.43, 0])
    s.ring(0.17, 0.025, '#8f91ac', [0, 1.42, 0], { turn: [Math.PI / 2, 0, 0], metal: 0.6 })
    // the apron, with a pocket and a small light that shows the robot is on
    const bib = kind === 'pip' ? 0.46 : 0.64
    s.box(bib, 0.68, 0.07, c.apron, [0, 0.78, 0.37], { round: 0.03, smooth: 2, rough: 0.9 })
    s.box(bib * 0.62, 0.22, 0.06, c.apron, [0, 1.15, 0.36], { round: 0.03, smooth: 2, rough: 0.9 })
    s.box(width + 0.03, 0.07, 0.79, '#eadbbd', [0, 0.98, 0], { round: 0.03, rough: 0.9 })
    s.box(0.3, 0.17, 0.04, '#e6d2ac', [0, 0.72, 0.415], { round: 0.02, rough: 0.9 })
    if (kind === 'bolt') {
      for (const x of [-0.36, 0.36]) for (const y of [0.45, 1.25]) s.tube(0.045, 0.045, 0.05, c.dark, [x, y, 0.385], { turn: [Math.PI / 2, 0, 0], sides: 6, metal: 0.4 })
      for (const y of [0.7, 0.82, 0.94]) s.box(0.5, 0.045, 0.04, c.dark, [0, y, -0.385])
    }
    if (kind === 'pip') s.ring(0.2, 0.035, c.dark, [0, 0.85, -0.38], { metal: 0.3 }).ball(0.16, c.light, [0, 0.85, -0.34], { scale: [1, 1, 0.4], ...GLOSS })
    if (kind === 'mona') {
      for (const side of [-1, 1]) s.cone(0.13, 0.2, '#d2485f', [side * 0.12, 1.31, 0.4], { turn: [0, 0, side * Math.PI / 2], sides: 4 })
      s.ball(0.065, '#ff8d7a', [0, 1.31, 0.42])
      s.box(0.5, 0.3, 0.05, c.dark, [0, 0.85, -0.375], { round: 0.02 })
    }
  }
}

function head(kind: RobotId) {
  const c = ROBOT_LOOKS[kind]
  const { size: [w, h, d], round } = HEAD[kind]
  const y = 0.05 + h / 2
  return (s: Shape) => {
    s.box(w, h, d, c.mid, [0, y, 0], { round, smooth: 4, ...GLOSS })
    // A round head gets a round window, so nothing sticks out at the sides.
    if (kind === 'pip') s.ball(1, c.dark, [0, y, d / 2 - 0.13], { scale: [0.42, 0.355, 0.15], fine: 26 }).ball(1, '#1d1933', [0, y, d / 2 - 0.115], { scale: [0.385, 0.32, 0.155], fine: 26, rough: 0.16 })
    else s.box(w - 0.16, h - 0.2, 0.1, c.dark, [0, y, d / 2 - 0.035], { round: Math.min(round, 0.2), smooth: 3 }).box(w - 0.22, h - 0.26, 0.1, '#1d1933', [0, y, d / 2 - 0.012], { round: Math.min(round, 0.19), smooth: 3, rough: 0.16 })
    for (const side of [-1, 1]) {
      s.tube(0.15, 0.15, 0.1, c.dark, [side * (w / 2 + 0.02), y, 0], { turn: [0, 0, Math.PI / 2] })
      s.tube(0.09, 0.09, 0.06, c.light, [side * (w / 2 + 0.07), y, 0], { turn: [0, 0, Math.PI / 2] })
    }
  }
}
function antenna(kind: RobotId) {
  const c = ROBOT_LOOKS[kind]
  const top = 0.05 + HEAD[kind].size[1]
  return (s: Shape) => {
    if (kind === 'mona') for (const side of [-1, 1]) s.tube(0.028, 0.028, 0.3, c.dark, [side * 0.33, top + 0.1, 0], { turn: [0, 0, -side * 0.4], sides: 8 })
    else s.tube(0.03, 0.03, 0.24, c.dark, [0, top + 0.1, 0], { sides: 8 }).tube(0.1, 0.13, 0.05, c.dark, [0, top, 0])
  }
}

/** Where the little lights on the antennas are, seen from the neck. */
const BULBS: Record<RobotId, { at: Vec[]; r: number; color: string }> = {
  bolt: { at: [[0, 1.11, 0]], r: 0.1, color: '#ffd45e' },
  pip: { at: [[0, 1.19, 0]], r: 0.11, color: '#ff7d92' },
  mona: { at: [[-0.4, 1.08, 0], [0.4, 1.08, 0]], r: 0.08, color: '#ffe49a' },
}

/** Eyes and mouth are drawn in white and tinted when placed. */
function face(kind: RobotId, look: Face) {
  const { size: [, h, d] } = HEAD[kind]
  const y = 0.08 + h / 2, z = d / 2 + (kind === 'pip' ? 0.025 : 0.04), gap = { bolt: 0.2, pip: 0.17, mona: 0.23 }[kind]
  const glow = { glow: 1.25, battery: true }
  return (s: Shape) => {
    const mouth = (r: number, thick: number, at: number, down: boolean) => s.ring(r, thick, '#ffffff', [0, at, z], { arc: Math.PI * 0.8, turn: [0, 0, down ? Math.PI * 0.1 : Math.PI * 1.1], ...glow })
    for (const side of [-1, 1]) {
      const at: Vec = [side * gap, y, z]
      switch (look) {
        case 'open':
          if (kind === 'bolt') s.box(0.13, 0.23, 0.05, '#ffffff', at, { round: 0.045, smooth: 2, ...glow })
          else if (kind === 'pip') s.ball(0.115, '#ffffff', at, { scale: [1, 1, 0.35], ...glow })
          else s.box(0.23, 0.14, 0.05, '#ffffff', at, { round: 0.065, smooth: 2, ...glow })
          break
        case 'wow': s.ball(0.135, '#ffffff', at, { scale: [1, 1.1, 0.3], ...glow }); break
        case 'blink': s.box(0.17, 0.035, 0.04, '#ffffff', at, { round: 0.015, ...glow }); break
        case 'off': s.box(0.15, 0.035, 0.04, '#ffffff', [side * gap, y - 0.05, z], { round: 0.015, turn: [0, 0, side * -0.12], ...glow }); break
        case 'happy': s.ring(0.1, 0.03, '#ffffff', [side * gap, y - 0.04, z], { arc: Math.PI, ...glow }); break
        case 'sad': s.box(0.18, 0.075, 0.05, '#ffffff', at, { round: 0.03, turn: [0, 0, side * -0.42], ...glow }); break
        case 'confused':
          if (side < 0) s.ball(0.13, '#ffffff', at, { scale: [1, 1, 0.3], ...glow })
          else s.box(0.17, 0.06, 0.05, '#ffffff', at, { round: 0.025, turn: [0, 0, 0.25], ...glow })
      }
    }
    if (look === 'happy') mouth(0.09, 0.018, y - 0.12, false)
    if (look === 'sad') mouth(0.07, 0.017, y - 0.24, true)
    if (look === 'wow') s.ring(0.035, 0.016, '#ffffff', [0, y - 0.19, z], glow)
    if (look === 'confused') s.box(0.13, 0.03, 0.04, '#ffffff', [0.02, y - 0.18, z], { round: 0.012, turn: [0, 0, 0.3], ...glow })
  }
}

export function defineRobots(kit: Kit) {
  kit.define('robot.base', base, 3)
  defineWearing(kit, HEAD)
  for (const kind of ROBOTS) {
    kit.define(`${kind}.body`, body(kind), 1)
    kit.define(`${kind}.head`, head(kind), 1)
    kit.define(`${kind}.antenna`, antenna(kind), 1)
    for (const look of FACES) kit.define(`${kind}.face.${look}`, face(kind, look), 1)
  }
}

const FEELS_MS = 1600
function faceFor(station: Station, act: Act, t: number, wall: number, robot: number, dark: number | null): Face {
  if (dark !== null) return dark < 700 + robot * 160 ? 'off' : (dark + robot * 700) % 3300 < 130 ? 'blink' : 'open'
  const { feeling } = station
  if (feeling && t - feeling.at < FEELS_MS) return feeling.mood === 'heart' ? 'happy' : feeling.mood
  if (act.kind === 'after') {
    if (act.task.end?.how === 'failed') return 'sad'
    if (act.task.kind === 'again') return 'confused'
    if (act.task.tool === 'serve' || t - act.at < 260) return 'happy'
  }
  if (act.kind === 'work') {
    if (act.task.kind === 'again') return 'confused'
    if (act.task.show.returned && t - act.task.at > act.task.ms * 0.5) return 'happy'
    if (act.task.show.problem && t - act.task.at > act.task.ms * 0.4) return act.task.show.problem === 'stuck' ? 'sad' : 'wow'
  }
  // The first moment after the lights come back.
  if (act.kind === 'idle' && act.at > 0 && t - act.at < 500 && !act.task && station.tasks.at(-1)?.end?.how === 'cut') return 'wow'
  return (wall * 1000 + robot * 1300) % 4100 < 130 ? 'blink' : 'open'
}

function eyeLight(dark: number | null, robot: number) {
  if (dark === null) return 0.72
  const s = dark - robot * 160
  if (s < 420) return mix(0.72, 0.05, ease(s / 380))
  if (s < 700) return 0.05
  const wake = clamp((s - 700) / 500)
  return mix(0.2, 1.35, ease(wake)) * (0.94 + Math.sin(dark / 700 + robot) * 0.06)
}

const root = new THREE.Matrix4()
const trunk = new THREE.Matrix4()
const skull = new THREE.Matrix4()
const step = new THREE.Matrix4()
const turnY = new THREE.Matrix4()
const turn = new THREE.Euler(0, 0, 0, 'YXZ')
const point = new THREE.Vector3()
const on = (matrix: THREE.Matrix4, [x, y, z]: Vec): Vec => { point.set(x, y, z).applyMatrix4(matrix); return [point.x, point.y, point.z] }

const UPPER = 0.4
/** An arm with an elbow that points out and down. It stretches a little when something is far away. */
export function arm(kit: Kit, a: Vec, b: Vec, out: Vec, r: number, color: string, joint: string) {
  const half = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2
  const bend = half < UPPER ? Math.sqrt(UPPER * UPPER - half * half) : 0
  const elbow: Vec = [(a[0] + b[0]) / 2 + out[0] * bend, (a[1] + b[1]) / 2 + out[1] * bend, (a[2] + b[2]) / 2 + out[2] * bend]
  kit.limb(a, elbow, r, color)
  kit.limb(elbow, b, r, color)
  kit.ball(elbow, r * 1.12, joint)
}

export type Hands = { left: Vec; right: Vec; pose: Pose; act: Act; eyes: Vec[]; eyeLight: number; head: Vec }

export function drawRobot(kit: Kit, robot: number, layout: Layout, { scene, t, wall, calm, dark, wearing }: Frame): Hands {
  const kind = ROBOTS[robot]!
  const look = ROBOT_LOOKS[kind]
  const station = scene.stations[robot]!
  const pose = poseAt(station, robot, layout, scene.blackouts, t, calm)
  const { act } = pose
  const awake = dark === null
  const quiet = act.kind === 'idle' && awake
  // Breathing. Bigger when there is nothing to do.
  const breath = awake ? Math.sin(wall * 2.1 + robot * 2) * (calm ? 0.006 : quiet ? 0.022 : 0.01) : 0
  const glance = quiet && !calm ? Math.sin(wall * 0.55 + robot * 2.3) * Math.sin(wall * 0.23 + robot) * 0.4 : 0
  const party = scene.over && awake && scene.over.report.goals?.every(Boolean) ? Math.abs(Math.sin((t - scene.over.at) / 170 + robot)) * (calm ? 0.03 : 0.12) : 0

  root.makeRotationY(pose.yaw).setPosition(pose.x, 0.05, pose.z)
  kit.putAt('robot.base', root)
  kit.feet.push([pose.x, pose.z, 1.5])
  turn.set(pose.lean + pose.speed * 0.16, 0, pose.roll)
  step.makeRotationFromEuler(turn).setPosition(0, 0.26 + pose.lift + breath + party, 0)
  trunk.multiplyMatrices(root, step).multiply(step.makeTranslation(0, -0.26, 0))
  kit.putAt(`${kind}.body`, trunk)
  turn.set(pose.headPitch, pose.headYaw + glance, pose.headRoll)
  step.makeRotationFromEuler(turn).setPosition(0, NECK, 0)
  skull.multiplyMatrices(trunk, step)
  kit.putAt(`${kind}.head`, skull)
  const light = eyeLight(dark, robot)
  const failing = act.kind === 'after' && act.task.end?.how === 'failed'
  kit.putAt(`${kind}.face.${party ? 'happy' : faceFor(station, act, t, wall, robot, dark)}`, skull, failing ? '#ff9aa8' : look.eye, light)
  const hat = hatOf(wearing, kind)
  const [, h, d] = HEAD[kind].size
  if (hat) {
    const crown = step.makeTranslation(0, 0.05 + h, 0).premultiply(skull)
    kit.putAt(hat.shape, crown)
    // Fast while there is work, lazy otherwise, still in the dark.
    const spin = !awake ? 0 : act.kind === 'work' ? t / 45 : wall * (calm ? 0.4 : 2.2)
    if (hat.id === 'propeller') kit.putAt('propeller.blade', turnY.makeRotationY(spin).setPosition(0, 0.36 - (kind === 'pip' ? 0.05 : 0), 0).premultiply(crown))
  }
  if (!hat?.covers) kit.putAt(`${kind}.antenna`, skull)
  const bulb = BULBS[kind]
  const status = failing ? '#ff5f7a' : bulb.color
  const pulse = awake ? (act.kind === 'work' ? 0.9 + Math.sin(t / 110) * 0.35 : 0.85) : 0.12 + 0.5 * Math.max(0, Math.sin(dark / 600 + robot)) ** 8
  if (!hat?.covers) for (const at of bulb.at) kit.spark(on(skull, at), bulb.r, status, pulse)

  const shoulder = kind === 'mona' ? 0.6 : 0.54
  const hands = [1, -1].map((side): Vec => {
    const l = side > 0
    const at: Vec = party ? [side * 0.72, 2.1 + party, 0.2] : l ? [pose.lx, pose.ly + breath, pose.lz] : [pose.rx, pose.ry + breath, pose.rz]
    const from = on(trunk, [side * shoulder, 1.2, 0])
    const to = on(root, at)
    const out = point.set(side * 0.62, -0.62, -0.48).transformDirection(root).toArray() as unknown as Vec
    kit.ball(from, 0.15, look.dark)
    arm(kit, from, to, out, 0.082, look.dark, look.dark)
    kit.ball(to, 0.14, look.light)
    return to
  })
  return {
    left: hands[0]!, right: hands[1]!, pose, act, eyeLight: light,
    eyes: [-1, 1].map((side) => on(skull, [side * 0.2, 0.08 + h / 2, d / 2 + 0.1])),
    head: on(skull, [0, 0.5, 0]),
  }
}

/** A tiny shake for things that struggle. Same time, same shake. */
export const tremble = (t: number, size: number) => (random(Math.floor(t / 34)) - 0.5) * size
