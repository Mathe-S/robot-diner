/** Fireworks over the roofs: after a day that went well, and all evening long at the grand opening. */
import type { Frame } from '../kit/frame.ts'
import type { Kit } from '../kit/kit.ts'
import { clamp, random, type Vec } from '../kit/math.ts'

const COLORS = ['#ffc93f', '#ff6f9c', '#4fe0b5', '#7f9cff', '#ff8a4d']
const EVERY_MS = 520
const LASTS_MS = 2300
const RISE_MS = 700
export const GRAND_OPENING = 20

/** Where the roofs leave room for them. */
const SKY: readonly Vec[] = [[-0.9, 4.9, -5.6], [7.9, 4.0, -6.2], [1.5, 5.3, -6], [-7.8, 3.8, -6], [0.3, 4.6, -5.4], [2.3, 4.9, -6.2]]

/** One rocket: up with a tail, then a ball of sparks that sinks. */
function rocket(kit: Kit, s: number, n: number, sparks: number) {
  const [x, y, z] = SKY[n % SKY.length]!
  const at: Vec = [x + random(n * 3.7) - 0.5, y + random(n * 5.3) * 0.3, z]
  if (s < RISE_MS) {
    const k = s / RISE_MS, y = 1.5 + (at[1] - 1.5) * (1 - (1 - k) ** 2)
    for (let i = 0; i < 4; i++) kit.spark([at[0], y - i * 0.16, at[2]], 0.05 - i * 0.01, '#ffe6a8', 1.8)
    return
  }
  const k = clamp((s - RISE_MS) / (LASTS_MS - RISE_MS))
  const out = 1.15 * (1 - (1 - k) ** 3) * (0.8 + random(n * 9.1) * 0.5)
  for (let i = 0; i < sparks; i++) {
    // Evenly over a ball.
    const up = 1 - (2 * (i + 0.5)) / sparks, a = i * 2.399, flat = Math.sqrt(1 - up * up)
    kit.spark([at[0] + Math.cos(a) * flat * out, at[1] + up * out - k * k * 0.7, at[2] + Math.sin(a) * flat * out], 0.088 * (1 - k * k), COLORS[(n + (i % 3 === 0 ? 1 : 0)) % COLORS.length]!, 2)
  }
}

export function drawFireworks(kit: Kit, { scene, t, day, calm, dark }: Frame) {
  const goals = scene.over?.report.goals
  const won = !!goals && goals.filter(Boolean).length >= 2
  const from = won ? scene.over!.at : day === GRAND_OPENING && scene.opened !== null && !scene.over ? scene.opened : null
  if (from === null || dark !== null) return
  const every = calm ? EVERY_MS * 3 : won ? EVERY_MS : EVERY_MS * 4
  const since = t - from
  for (let n = Math.max(0, Math.ceil((since - LASTS_MS) / every)); n * every <= since; n++) rocket(kit, since - n * every, n + 1, calm ? 14 : 28)
}
