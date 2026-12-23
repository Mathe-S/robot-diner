/** How a robot stands. Every pose follows from an act and the diner's time. */
import { arch, clamp, ease, mix, mixAngle, mixVec, type Vec } from '../kit/math.ts'
import { COUNTER, type Layout, type StationLayout } from '../places/layout.ts'
import { lookOfTool } from './tools.ts'
import type { Station, Task } from '../timeline.ts'
import { from, left, right, type Part, type Pose } from './body.ts'
import { DESK_POSES } from './desk-work.ts'
import { actAt, actsOf, type Act } from './acts.ts'

const REST: Omit<Pose, 'x' | 'z' | 'yaw'> = { lift: 0, lean: 0, roll: 0, headYaw: 0, headPitch: 0, headRoll: 0, lx: 0.66, ly: 0.68, lz: 0.16, rx: -0.66, ry: 0.68, rz: 0.16 }
const POSE_MS = 240

/** When a served plate touches the counter, counted from the start of the task. */
export function landMs(station: Station, task: Task) {
  const guest = station.guest ?? station.last
  const plate = guest?.plates.find((p) => Math.abs(p.at - task.at) <= 60)
  return plate ? plate.lands - task.at : task.ms * 0.5
}
/** How far a returned plate has gone: out, a stamp check, and back again. */
export const returnedPath = (k: number) => (k < 0.32 ? ease(k / 0.32) : k < 0.55 ? 1 : 1 - ease((k - 0.55) / 0.35))

type Scene = { station: Station; at: StationLayout; layout: Layout; calm: boolean }

function working(task: Task, t: number, { station, at, calm }: Scene): Part {
  const s = Math.min(t, task.end?.at ?? Infinity) - task.at
  const k = clamp(s / Math.max(1, task.ms))
  const w = s / 1000
  const beat = (speed: number) => Math.abs(Math.sin(w * speed))
  const puzzled = task.kind === 'again' ? 0.24 : 0
  switch (lookOfTool(task.tool)) {
    case 'chop': {
      const board = from(at.home, at.board)
      const hit = beat(calm ? 6 : 10)
      return { lift: -0.03 * hit, lean: 0.13, headPitch: 0.3, headRoll: puzzled, ...right([board[0] - 0.02 - k * 0.2, 1.6 + hit * 0.34, board[2] - 0.1]), ...left([board[0] + 0.3, 1.58, board[2] - 0.12]) }
    }
    case 'fry': {
      const pan = from(at.stove, at.burner(task.slot))
      const toss = calm ? 0 : Math.max(0, Math.sin(w * 7)) * 0.12
      return { lean: 0.1, lift: toss * 0.25, headYaw: 0.12 + Math.sin(w * 1.9) * 0.22, headPitch: 0.12, headRoll: puzzled, ...left([pan[0] * 0.55, pan[1] + 0.12 + toss, pan[2] * 0.55]), ...right([pan[0] - 0.12, pan[1] + 0.42 + Math.sin(w * 7 + 1) * 0.08, pan[2] - 0.18]) }
    }
    case 'serve': {
      if (task.show.returned) {
        const out = returnedPath(k)
        const z = 0.72 + out * 0.62
        return { lean: 0.05 + out * 0.12, headPitch: 0.12, ...left([0.34, 1.5, z]), ...right([-0.34, 1.5, z]) }
      }
      const land = landMs(station, task)
      const p = s / land
      if (p < 1) { const z = 0.68 + ease((p - 0.45) / 0.55) * 0.75; return { lean: 0.05 + ease((p - 0.45) / 0.55) * 0.16, headPitch: 0.15, headRoll: puzzled, ...left([0.34, 1.5, z]), ...right([-0.34, 1.5, z]) } }
      // The plate is there. One ring, then listen for the answer.
      const ring = s - land
      const bell = from(at.home, at.bell)
      const back = ease(ring / 260)
      const reach = ease(ring / 200) * (1 - ease((ring - 420) / 260))
      const listen = ease((ring - 500) / 260)
      return {
        headRoll: puzzled + 0.2 * listen, headYaw: -0.25 * reach, headPitch: mix(0.15, 0.05, back), lean: mix(0.21, 0.05, back),
        lx: mix(0.34, 0.55, back), ly: 1.5, lz: mix(1.43, 0.7, back),
        rx: mix(mix(mix(-0.34, -0.55, back), bell[0], reach), -0.62, listen), ry: mix(1.5, 1.72 - arch((ring - 220) / 130) * 0.12, reach) + 0.42 * listen, rz: mix(mix(mix(1.43, 0.7, back), bell[2] - 0.05, reach), 0.3, listen),
      }
    }
    case 'file':
    case 'cards':
    case 'fetch': {
      const handle = from(at.pantry, at.pantryHandle)
      if (task.show.problem === 'stuck') {
        const tug = Math.max(0, Math.sin(w * 11))
        return { lean: -0.12 - tug * 0.18, lift: -0.06, roll: calm ? 0 : Math.sin(w * 34) * 0.03, headPitch: -0.1, ...left([handle[0] + 0.05, handle[1] + 0.1, handle[2] - 0.05]), ...right([handle[0] - 0.05, handle[1] - 0.1, handle[2] - 0.05]) }
      }
      const open = ease((k - 0.1) / 0.3)
      if (task.show.problem === 'empty') return { lean: 0.16 * open, headPitch: 0.15, headYaw: Math.sin(w * 6) * 0.4 * open, ...right([mix(handle[0], -0.6, open), handle[1], mix(handle[2], 0.5, open)]), ...left([0.6, mix(0.8, 1.7, ease((k - 0.6) / 0.2)), 0.35]) }
      const hold = ease((k - 0.55) / 0.2)
      const reach = arch((k - 0.32) / 0.36)
      return { lean: 0.22 * reach, headPitch: 0.1, ...left([mix(0.3, 0.3, hold), 1.35, 0.55 + reach * 0.7]), ...right([mix(mix(handle[0], -0.5, open), -0.3, hold), mix(handle[1], 1.35, hold), mix(mix(handle[2], 0.6, open), 0.55 + reach * 0.4, hold)]) }
    }
    case 'toast': {
      const side = from(at.home, at.side)
      const done = ease((k - 0.7) / 0.06)
      const hop = calm ? 0 : beat(6) * 0.05 * (1 - done)
      return { lift: hop + done * 0.07 * (1 - ease((k - 0.76) / 0.2)), headYaw: 0.45, headPitch: 0.22 - done * 0.2, ...left([side[0] + 0.28, mix(1.62, 2.15, done), side[2] - 0.1]), ...right([mix(side[0] - 0.42, -0.62, done), mix(1.6, 2.1, done), side[2] - 0.15]) }
    }
    case 'drinks': {
      const side = from(at.home, at.side)
      const now = Math.min(3, Math.floor(k * 4))
      const glass = now < 3 ? now + ease((k * 4 - now - 0.8) / 0.2) : now
      return { headYaw: 0.4, headPitch: 0.25, roll: -0.05, ...right([side[0] - 0.34 + glass * 0.19 - 0.1, 2.02, side[2] - 0.12]), ...left([side[0] + 0.42, 1.55, side[2] - 0.2]) }
    }
    case 'invent': {
      const bowl = from(at.home, at.board)
      const a = w * (calm ? 5 : 9)
      return { headPitch: 0.12 - 0.3 * ease((k - 0.75) / 0.1), headYaw: Math.sin(w * 2.4) * 0.3, headRoll: puzzled + Math.sin(w * 3) * 0.06, lift: calm ? 0 : beat(4.5) * 0.04, ...right([bowl[0] + Math.cos(a) * 0.13 - 0.04, 1.98, bowl[2] + Math.sin(a) * 0.1 - 0.08]), ...left([bowl[0] + 0.36, 1.66, bowl[2] - 0.1]) }
    }
    case 'think': return { headPitch: -0.16, headYaw: 0.35 + Math.sin(w * 2) * 0.12, headRoll: 0.16, ...right([-0.16, 1.52, 0.52]), ...left([0.28, 1.12, 0.52]) }
    case 'book': {
      const book = from(at.home, at.board)
      const flip = arch(((w * 1.6) % 1) / 0.45)
      return { lean: 0.12, headPitch: 0.42, headYaw: Math.sin(w * 5) * 0.12, headRoll: puzzled, ...left([book[0] + 0.45, 1.62, book[2] - 0.12]), ...right([book[0] - 0.42 + flip * 0.45, 1.62 + flip * 0.22, book[2] - 0.12]) }
    }
    case 'allergens': {
      const sheet = from(at.home, at.board)
      return { lean: 0.16, headPitch: 0.38, headRoll: puzzled, ...right([sheet[0] - 0.1 + Math.sin(w * 3.2) * 0.16, 1.86, sheet[2] - 0.06 + Math.cos(w * 2.1) * 0.08]), ...left([sheet[0] + 0.42, 1.6, sheet[2] - 0.1]) }
    }
    case 'bill': {
      const till = from(at.home, at.board)
      const tap = (o: number) => Math.max(0, Math.sin(w * 17 + o)) * 0.14 * (1 - ease((k - 0.6) / 0.05))
      return { headPitch: 0.3, headRoll: puzzled, ...right([till[0] - 0.16, 1.68 + tap(0), till[2] - 0.2]), ...left([till[0] + 0.16, 1.68 + tap(Math.PI), till[2] - 0.2]) }
    }
    default: {
      const own = DESK_POSES[lookOfTool(task.tool)]
      if (own) { const part = own({ at, k, w, calm, task }); return puzzled ? { ...part, headRoll: (part.headRoll ?? 0) + puzzled } : part }
      const box = from(at.home, at.board)
      const a = w * (calm ? 4 : 8)
      return { lean: 0.08, headPitch: 0.26, headRoll: puzzled, lift: calm ? 0 : Math.sin(a) * 0.015, ...right([box[0] - 0.52, 1.86 + Math.sin(a) * 0.17, box[2] - 0.05 + Math.cos(a) * 0.17]), ...left([box[0] + 0.3, 1.88, box[2] - 0.1]) }
    }
  }
}

function afterwards(act: Act & { kind: 'after' }, t: number, scene: Scene): Part {
  const { task } = act
  const s = t - act.at
  if (task.end?.how === 'failed') return { lift: -0.07, lean: 0.12, headPitch: 0.36, headYaw: Math.sin(clamp(s / 600) * Math.PI * 3) * 0.28, ly: 0.52, ry: 0.52, lz: 0.22, rz: 0.22 }
  if (task.tool !== 'serve') return working(task, t, scene)
  if (task.show.returned) return { headPitch: 0.18, ...left([0.3, 1.45, 0.62]), ...right([-0.3, 1.45, 0.62]) }
  if (task.kind === 'again') return { headRoll: 0.26, headPitch: 0.05, lift: -0.02, ...right([-0.42, 2.02, 0.32]), lx: 0.6, ly: 0.75, lz: 0.2 }
  const hop = Math.abs(Math.sin(s / 130)) * (1 - ease((s - 500) / 400))
  return { lift: hop * (scene.calm ? 0.02 : 0.12), headPitch: -0.12, ...left([0.72, 2.05 + hop * 0.12, 0.25]), ...right([-0.72, 2.05 + hop * 0.12, 0.25]) }
}

function inTheDark(s: number, slot: number): Part {
  // First everything drops. Then the batteries wake up, and they look around.
  const up = ease((s - 750 - slot * 160) / 700)
  return {
    lift: mix(-0.13, -0.05, up), lean: mix(0.24, 0.06, up), roll: mix(slot === 1 ? -0.05 : 0.04, 0, up),
    headPitch: mix(0.62, 0.04, up), headYaw: up * (0.1 + Math.sin(s / 900 + slot * 2.1) * 0.42), headRoll: mix(0.12, Math.sin(s / 1300 + slot) * 0.07, up),
    lx: 0.62, ly: mix(0.42, 0.62, up), lz: 0.14, rx: -0.62, ry: mix(0.42, 0.62, up), rz: 0.14,
  }
}

/** 0 to 1 and back again, for something that lasts from one moment to another. */
const during = (t: number, from: number, to: number | null) => ease((t - from) / 300) * (to === null ? 1 : 1 - ease((t - to) / 300))

function idle({ station, layout, at, calm }: Scene, robot: number, t: number): Part & { yaw: number } {
  const { guest, last, asking } = station
  // Hands on the counter while somebody sits there.
  const host = Math.max(guest ? during(t, guest.at + 300, null) : 0, last?.left ? during(t, last.at + 300, last.left.at) : 0)
  const wait = asking ? during(t, asking.from, asking.to) : 0
  const [cx, , cz] = layout.chef.at
  const toCat = Math.atan2(cx - at.home.x, cz - at.home.z)
  const hope = asking && !calm ? Math.abs(Math.sin((t - asking.from) / 520)) * 0.03 : 0
  const hand = (side: number): Vec => mixVec(mixVec([side * REST.lx, REST.ly, REST.lz], [side * 0.42, 1.42 - (COUNTER - layout.top), 0.62], host), [side * 0.16, 1.22, 0.5], wait)
  return {
    yaw: toCat * 0.55 * wait, headYaw: toCat * 0.4 * wait + (robot - 1) * -0.1 * (1 - host), headPitch: 0.04 * host, lean: 0.06 * host * (1 - wait), lift: hope * wait,
    ...left(hand(1)), ...right(hand(-1)),
  }
}

/** Hands and eyes go down with the table. */
function lowered(part: Part, by: number): Part {
  if (!by) return part
  return { ...part, lean: (part.lean ?? 0) + by * 0.2, headPitch: (part.headPitch ?? 0) + by * 0.25, ly: (part.ly ?? REST.ly) - by * (part.ly === undefined ? 0 : 1), ry: (part.ry ?? REST.ry) - by * (part.ry === undefined ? 0 : 1) }
}
const IN_THE_AIR = new Set(['think', 'card', 'phone', 'score', 'greet', 'ladder'])
/** Thinking, cheering and being sorry are done with the hands in the air. */
const atTable = ({ kind, where, task }: Act) => where === 'home' && !!task && !IN_THE_AIR.has(lookOfTool(task.tool)) && (kind === 'work' || (task.end?.how !== 'failed' && (lookOfTool(task.tool) !== 'serve' || !!task.show.returned)))

const target = (act: Act, t: number, scene: Scene, robot: number): Pose => {
  const spot = scene.at[act.where]
  const base = { ...REST, ...spot }
  const drop = atTable(act) ? COUNTER - scene.layout.top : 0
  if (act.kind === 'work') return { ...base, ...lowered(working(act.task, t, scene), drop) }
  if (act.kind === 'after') return { ...base, ...(act.task.end?.how === 'failed' && { yaw: spot.yaw * 0.3 }), ...lowered(afterwards(act as Act & { kind: 'after' }, t, scene), drop) }
  // Whoever stood at the stove turns around in the dark.
  if (act.kind === 'dark') return { ...base, yaw: mixAngle(spot.yaw, 0.35, ease((t - act.at - 900) / 700)), ...inTheDark(t - act.at, robot) }
  return { ...base, ...idle(scene, robot, t) }
}

function walkMs(act: Act) {
  if (act.kind === 'dark') return 420
  if (act.task?.tool === 'serve') return Math.min(480, act.task.ms * 0.36)
  return act.task ? Math.min(460, Math.max(200, act.task.ms * 0.35)) : 480
}

/**
 * The pose at time t. A new act takes over from the one before it little by
 * little, and that one from its own past, so nobody ever jumps.
 */
export function poseAt(station: Station, robot: number, layout: Layout, blackouts: { from: number; to: number | null }[], t: number, calm: boolean): Pose & { act: Act; speed: number } {
  const acts = actsOf(station, blackouts)
  const scene: Scene = { station, at: layout.stations[robot]!, layout, calm }
  const n = actAt(acts, t)
  const at = (i: number): Pose => {
    const act = acts[i]!
    const goal = target(act, t, scene, robot)
    if (i === 0) return goal
    const walk = ease((t - act.at) / walkMs(act))
    const pose = ease((t - act.at) / (act.kind === 'dark' ? 420 : POSE_MS))
    if (walk >= 1 && pose >= 1) return goal
    const was = at(i - 1)
    const mixed = { ...goal }
    for (const key of Object.keys(REST) as (keyof typeof REST)[]) mixed[key] = mix(was[key], goal[key], pose)
    mixed.x = mix(was.x, goal.x, walk)
    mixed.z = mix(was.z, goal.z, walk)
    mixed.yaw = mixAngle(was.yaw, goal.yaw, walk)
    return mixed
  }
  const act = acts[n]!
  const pose = at(n)
  const k = clamp((t - act.at) / walkMs(act))
  const before = n > 0 ? scene.at[acts[n - 1]!.where] : pose
  const far = Math.hypot(pose.x - before.x, pose.z - before.z) + Math.hypot(scene.at[act.where].x - pose.x, scene.at[act.where].z - pose.z)
  return { ...pose, act, speed: far > 0.3 ? arch(k) : 0 }
}
