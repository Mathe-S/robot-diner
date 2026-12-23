/** Small bursts that make a moment readable: sparks, smoke, coins and hearts. All follow from the time since it happened. */
import type { Frame } from '../kit/frame.ts'
import type { Kit } from '../kit/kit.ts'
import { arch, clamp, ease, pop, random, type Vec } from '../kit/math.ts'
import type { StationLayout } from '../places/layout.ts'
import type { Station } from '../timeline.ts'
import { whereIs } from './tools.ts'

/** Steam from a hot place, drifting up. */
export function steam(kit: Kit, [x, y, z]: Vec, t: number, strength: number, color = '#ffffff', count = 4) {
  for (let i = 0; i < count; i++) {
    const k = (t / 1500 + i / count) % 1
    kit.puff([x + Math.sin(k * 5 + i * 2) * 0.09, y + k * 0.95, z + Math.cos(k * 4 + i) * 0.05], (0.05 + k * 0.13) * arch(k) * strength, color)
  }
}

function burst(kit: Kit, [x, y, z]: Vec, s: number, colors: string[], { count = 10, ms = 650, power = 1, size = 0.05, seed = 1 } = {}) {
  if (s < 0 || s > ms) return
  const k = s / ms, sec = s / 1000
  for (let i = 0; i < count; i++) {
    const a = random(seed + i) * Math.PI * 2
    const out = (0.6 + random(seed + i * 3.1)) * power
    const up = (1.8 + random(seed + i * 7.7) * 1.8) * power
    kit.spark([x + Math.cos(a) * out * sec, y + up * sec - 4.6 * sec * sec, z + Math.sin(a) * out * sec], size * (1 - k * k), colors[i % colors.length]!, 1.8)
  }
}
function smoke(kit: Kit, [x, y, z]: Vec, s: number, color: string, count = 6, ms = 1300) {
  if (s < 0 || s > ms) return
  for (let i = 0; i < count; i++) {
    const k = clamp(s / ms - i * 0.05)
    kit.puff([x + (random(i + 3) - 0.5) * 0.5 * (0.4 + k), y + k * (0.9 + random(i) * 0.5), z + (random(i + 9) - 0.5) * 0.4], arch(k) * (0.12 + k * 0.16), color)
  }
}

export const FUSE_MS = 1500
/** A blown fuse takes the light over this station with it for a moment. */
export function stationLight(station: Station, t: number) {
  const blown = station.tasks.findLast((task) => task.show.problem === 'fuse')
  if (!blown || t < blown.at || t > blown.at + FUSE_MS) return 1
  const s = t - blown.at
  return s < 90 ? 1.5 : 0.12 + 0.88 * ease((s - 900) / 600)
}

export function drawEffects(kit: Kit, at: StationLayout, station: Station, robot: number, head: Vec | null, { t, calm }: Frame) {
  const count = calm ? 4 : 12
  for (const task of station.tasks) {
    if (t - task.at > task.ms + 4000) continue
    const seed = task.id * 13 + robot
    const place: Vec = whereIs(task.tool) === 'stove' ? at.burner(task.slot) : whereIs(task.tool) === 'pantry' ? at.pantryHandle : [at.board[0], at.board[1] + 0.2, at.board[2]]
    if (task.show.problem === 'fuse') {
      burst(kit, place, t - task.at, ['#fff3b0', '#ffc561', '#9fd0ff'], { count: count * 2, ms: 800, power: 1.5, size: 0.06, seed })
      smoke(kit, place, t - task.at - 80, '#8b86a8', 8, 1700)
    } else if (task.end?.how === 'failed') {
      smoke(kit, place, t - task.end.at, '#a79fc0', 5, 1000)
      burst(kit, place, t - task.end.at, ['#ff5f7a', '#ff9aa8'], { count: Math.ceil(count / 2), seed })
    } else if (typeof task.show.line === 'string' && task.end) {
      // The line to the kitchen went dead.
      burst(kit, place, t - task.end.at, ['#9fd0ff', '#fff3b0'], { count, seed })
      smoke(kit, place, t - task.end.at, '#a79fc0', 3, 900)
    } else if (task.tool === 'serve' && task.end?.how === 'done' && !task.show.returned && task.kind === 'ok') {
      burst(kit, [at.plate[0], at.plate[1] + 0.35, at.plate[2]], t - task.end.at, ['#ffe08a', '#ff9fb6', '#7fe0c3'], { count, size: 0.045, seed })
    }
  }
  if (station.coin !== null) {
    const s = t - station.coin - 200
    if (s > 0 && s < 1500) kit.put('coin', [at.plate[0] + 0.5, at.plate[1] + 0.2 + Math.sin(clamp(s / 750) * Math.PI) * 1.5, at.plate[2] + 0.1], { scale: 1.25 * pop(s / 150) * (1 - ease((s - 1200) / 300)), turn: [0, calm ? 0.6 : 0.6 + Math.min(s, 750) / 60, 0] })
  }
  const guest = station.guest ?? station.last
  if (!guest || !head) return
  const loved = guest.feeling && (guest.feeling.mood === 'heart' || guest.feeling.mood === 'happy') ? guest.feeling.at : guest.left?.happy ? guest.left.at : null
  if (loved !== null) for (let i = 0; i < 3; i++) {
    const s = t - loved - i * 190
    if (s > 0 && s < 1100) kit.put('heart', [head[0] + (i - 1) * 0.28 + Math.sin(s / 200 + i) * 0.05, head[1] + 0.2 + s / 1250, head[2]], { scale: pop(s / 180) * (1 - ease((s - 750) / 350)) * (1.1 - i * 0.15), turn: [0, 0.6, Math.sin(s / 240) * 0.2] })
  }
  if (guest.left && !guest.left.happy) {
    const s = t - guest.left.at
    if (s < 3500) for (let i = 0; i < 4; i++) kit.puff([head[0] + (i - 1.5) * 0.15, head[1] + 0.28 + (i % 2) * 0.07, head[2]], 0.15 * ease(s / 300), '#8f88b8')
  }
}
