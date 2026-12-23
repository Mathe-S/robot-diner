/** What each robot is busy with, as a list of acts in time. Pure, and made again only when the facts change. */
import type { Station, Task } from '../timeline.ts'
import type { SceneState } from '../timeline.ts'

export type Where = 'home' | 'stove' | 'pantry'
export type Act =
  | { at: number; kind: 'idle' | 'dark'; where: Where; task: null }
  | { at: number; kind: 'work' | 'after'; where: Where; task: Task }

const WHERE: Record<string, Where> = { fry: 'stove', fetch: 'pantry' }
export const whereIs = (tool: string): Where => WHERE[tool] ?? 'home'

/** How long a robot holds the last pose of a task before it goes back to waiting. */
function restMs(task: Task) {
  if (task.end?.how === 'failed') return 1100
  if (task.tool === 'serve') return 900
  return 320
}

const cache = new WeakMap<Station, { blackouts: SceneState['blackouts']; acts: Act[] }>()

export function actsOf(station: Station, blackouts: SceneState['blackouts']): Act[] {
  const known = cache.get(station)
  if (known?.blackouts === blackouts) return known.acts
  const acts: Act[] = [{ at: -Infinity, kind: 'idle', where: 'home', task: null }]
  let idleAt: number | null = null
  const push = (act: Act) => {
    if (idleAt !== null && idleAt < act.at) acts.push({ at: idleAt, kind: 'idle', where: 'home', task: null })
    idleAt = null
    acts.push(act)
  }
  type Turn = { at: number; order: number; run: () => void }
  const turns: Turn[] = []
  const busy: Task[] = []
  for (const task of station.tasks) {
    if (task.end && task.end.at <= task.at) continue
    turns.push({ at: task.at, order: 1, run: () => { busy.push(task); push({ at: task.at, kind: 'work', where: whereIs(task.tool), task }) } })
    const { end } = task
    if (end) turns.push({
      at: end.at, order: 0,
      run: () => {
        const attended = acts.at(-1)?.task === task
        busy.splice(busy.indexOf(task), 1)
        const next = busy.at(-1)
        if (!attended && next) return
        if (next) return push({ at: end.at, kind: 'work', where: whereIs(next.tool), task: next })
        push({ at: end.at, kind: 'after', where: whereIs(task.tool), task })
        idleAt = end.at + restMs(task)
      },
    })
  }
  for (const { from, to } of blackouts) {
    // After the endings of the same moment, so the dark has the last word.
    turns.push({ at: from, order: 2, run: () => { push({ at: from, kind: 'dark', where: acts.at(-1)!.where, task: null }); idleAt = null } })
    if (to !== null) turns.push({ at: to, order: -1, run: () => push({ at: to, kind: 'idle', where: 'home', task: null }) })
  }
  turns.sort((a, b) => a.at - b.at || a.order - b.order)
  for (const { run } of turns) run()
  if (idleAt !== null) acts.push({ at: idleAt, kind: 'idle', where: 'home', task: null })
  cache.set(station, { blackouts, acts })
  return acts
}

/** The number of the act that is going on at time t. */
export function actAt(acts: Act[], t: number) {
  let n = acts.length - 1
  while (n > 0 && acts[n]!.at > t) n--
  return n
}
