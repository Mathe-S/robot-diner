/** Plates on their way to a guest, in front of the guest, and handed back by the counter. */
import type { Frame } from '../kit/frame.ts'
import type { Kit } from '../kit/kit.ts'
import { arch, clamp, ease, mix, mixVec, pop, presence, random, type Vec } from '../kit/math.ts'
import type { StationLayout } from '../places/layout.ts'
import type { Guest, Station } from '../timeline.ts'
import { foodFor } from './food.ts'
import { returnedPath } from './pose.ts'
import type { Hands } from './robot.ts'

const STEP = 0.15
const EAT_AFTER = 450
const EAT_MS = 2600

/** How much of the first plate is gone, 0 to 1. */
export function eaten(guest: Guest, t: number) {
  const first = guest.plates[0]
  if (!first || guest.plates.length > 1) return first ? 0.3 : 0
  return clamp((Math.min(t, guest.left?.at ?? Infinity) - first.lands - EAT_AFTER) / EAT_MS)
}

function drawPlate(kit: Kit, at: Vec, what: string, scale: number, left = 1, tilt: Vec = [0, 0, 0]) {
  kit.put('plate', at, { scale, turn: tilt })
  if (left > 0.06) kit.put(`food.${foodFor(what)}`, [at[0], at[1] + 0.06 * scale, at[2]], { scale: scale * mix(0.35, 1, left), turn: tilt })
}

function drawPile(kit: Kit, at: StationLayout, guest: Guest, hands: Hands, t: number) {
  const gone = guest.left ? t - guest.left.at : 0
  const scale = 1 - ease((gone - 700) / 260)
  if (scale <= 0) return
  const middle = mixVec(hands.left, hands.right, 0.5)
  const carried: Vec = [middle[0], middle[1] - 0.02, middle[2]]
  guest.plates.forEach((plate, i) => {
    const crooked = i ? (random(i + guest.look) - 0.5) * 0.14 : 0
    const home: Vec = [at.plate[0] + crooked, at.plate[1] + i * (STEP + 0.12), at.plate[2] + crooked * 0.6]
    const k = clamp((t - plate.at) / (plate.lands - plate.at))
    const byHand = hands.act.task?.tool === 'serve' && Math.abs(hands.act.task.at - plate.at) <= 60
    const start: Vec = byHand ? carried : [at.plate[0], at.plate[1], at.board[2]]
    // Carried first, then pushed across the counter.
    const slide = ease((k - 0.62) / 0.38)
    const where = mixVec(start, home, slide)
    const lift = i ? arch(slide) * 0.35 : 0
    const settle = t - plate.lands
    const wobble = settle > 0 && settle < 500 ? Math.sin(settle / 45) * 0.09 * (1 - settle / 500) : 0
    drawPlate(kit, [where[0], where[1] + lift, where[2]], plate.what, scale * pop((t - plate.at) / 160), i === 0 ? 1 - eaten(guest, t) : 1, [wobble, crooked * 6, wobble + crooked * 0.6])
  })
}

/** The counter knows this stamp: the plate comes back with a check mark on it. */
function drawReturned(kit: Kit, at: StationLayout, station: Station, hands: Hands, t: number) {
  const task = station.tasks.findLast((one) => one.show.returned)
  if (!task || t < task.at) return
  const shown = presence(t, task.at, task.end ? task.end.at + 500 : null, 160, 260)
  if (shown <= 0) return
  const s = Math.min(t, task.end?.at ?? Infinity) - task.at
  const k = clamp(s / task.ms)
  const middle = mixVec(hands.left, hands.right, 0.5)
  const out = returnedPath(k)
  const where: Vec = [mix(middle[0], at.plate[0] + 0.62, out), mix(middle[1], at.plate[1], ease(out * 2)), mix(middle[2], at.plate[2] - 0.34, out)]
  drawPlate(kit, where, station.guest?.name ?? station.last?.name ?? '', shown)
  const stamped = ease((k - 0.36) / 0.1)
  if (stamped > 0) kit.put('stamp', [where[0], where[1] + 0.62 + (1 - stamped) * 0.5, where[2]], { scale: shown * stamped, turn: [-0.5, 0.6, 0] })
}

export function drawPlates(kit: Kit, at: StationLayout, station: Station, hands: Hands, { t }: Frame) {
  if (station.last) drawPile(kit, at, station.last, hands, t)
  if (station.guest) drawPile(kit, at, station.guest, hands, t)
  drawReturned(kit, at, station, hands, t)
}
