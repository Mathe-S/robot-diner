/** What the texts over the scene say at one moment. Pure, so it can be tested without a browser. */
import { landMs } from './cast/pose.ts'
import { ROBOT_NAMES } from './cast/looks.ts'
import { clamp } from './kit/math.ts'
import { running, type SceneState, type Speech, type Station, type Task } from './timeline.ts'

export type Tone = 'plain' | 'good' | 'bad' | 'warn'
export type Label = {
  key: string
  kind: 'bubble' | 'work' | 'name'
  on: 'robot' | 'guest' | 'seat' | 'chef'
  robot: number
  text: string
  tone: Tone
  icon?: string
  /** 0 to 1, for a bar under the text. */
  progress?: number
}

const DOING: Record<string, string> = {
  chop: 'Chopping', fry: 'Frying', serve: 'Serving', fetch: 'Pantry', toast: 'Toasting', drinks: 'Drinks',
  invent: 'Inventing', think: 'Thinking', book: 'Guest book', allergens: 'Allergens', bill: 'Bill',
  look: 'Looking around', grill: 'Grilling', oven: 'In the oven', ladder: 'Hanging it up',
  roast: 'Roasting', 'set-alarm': 'Setting the alarm', morning: 'Good morning', calendar: 'Checking the date', drone: 'Drone leaves', 'next-please': 'Next, please', leave: 'Waiting',
  search: 'In the cellar', greet: 'Saying hello', listen: 'Listening', hear: 'Listening', ask: 'Asking the guest', mona: 'Calling Mona', print: 'Printing', stop: 'Stopping', 'open-menu': 'Private menu', record: 'Writing it down', note: 'Writing a note', 'read-card': 'Reading the card', ring: 'Calling', taste: 'Tasting', card: 'Score card',
  cook: 'Cooking', 'open-file': 'Opening the file', 'take-order': 'Taking the order', season: 'Seasoning', bake: 'Baking', deliver: 'Delivering',
  'read-label': 'Reading a label', 'find-replacement': 'Finding a swap', sign: 'Signing', 'pay-back': 'Paying back', 'cool-box': 'Cool box',
}
const PROBLEM: Record<string, string> = { stuck: 'Door stuck', empty: 'Sold out', fuse: 'Fuse blown', 'walks out': 'Chef walked out', unsafe: 'Not safe', jam: 'Printer jammed' }
const FAILED_MS = 1700
const LOST_MS = 2600

export const doing = (tool: string) => DOING[tool] ?? tool.charAt(0).toUpperCase() + tool.slice(1).replace(/[-_]/g, ' ')
/** Long enough to read, in diner time. */
export const readMs = (text: string) => 1500 + text.length * 48
const shown = (speech: Speech | null | undefined, t: number, after = 0) => speech && t >= speech.at + after && t < speech.at + after + readMs(speech.text)
const short = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text)

function workLabel(robot: number, station: Station, tasks: Task[], t: number): Label {
  const task = tasks.at(-1)!
  const base = { key: `work-${robot}`, kind: 'work' as const, on: 'robot' as const, robot, progress: clamp((t - task.at) / Math.max(1, task.ms)) }
  if (task.show.problem && base.progress > 0.35) return { ...base, tone: 'bad', icon: '✕', text: PROBLEM[task.show.problem] ?? short(task.show.problem, 24) }
  if (task.show.returned) return base.progress > 0.36 ? { ...base, tone: 'good', icon: '✓', text: 'Already sent' } : { ...base, tone: 'plain', text: doing(task.tool) }
  if (task.show.skipped === true) return { ...base, tone: 'plain', text: 'Nothing to score' }
  if (typeof task.show.score === 'number') return { ...base, tone: task.kind === 'bad' ? 'bad' : 'plain', text: `Score ${Math.round(task.show.score * 100) / 100}` }
  // The one the robot has its hands on comes first.
  const counts = new Map([[task.tool, 0]])
  for (const { tool } of tasks) counts.set(tool, (counts.get(tool) ?? 0) + 1)
  const text = [...counts].map(([tool, count], i) => (i ? doing(tool).toLowerCase() : doing(tool)) + (count > 1 ? ` ×${count}` : '')).join(', ')
  if (task.kind === 'again') return { ...base, tone: 'bad', icon: '↻', text: `${text} again` }
  if (task.tool === 'serve' && t - task.at > landMs(station, task)) return { ...base, tone: 'plain', text: 'Waiting for OK' }
  return { ...base, tone: 'plain', text }
}

export function labelsFor(scene: SceneState, t: number, arrive: (robot: number) => number): Label[] {
  const labels: Label[] = []
  scene.stations.forEach((station, robot) => {
    const { guest } = station
    // Close to their place, because three guests at the door would talk through each other.
    const talks = guest?.speech ? Math.max(350, guest.at + arrive(robot) - 700 - guest.speech.at) : 0
    if (guest && shown(guest.speech, t, talks)) labels.push({ key: `guest-says-${robot}`, kind: 'bubble', on: 'guest', robot, text: guest.speech!.text, tone: 'plain' })
    if (shown(station.speech, t)) labels.push({ key: `robot-says-${robot}`, kind: 'bubble', on: 'robot', robot, text: station.speech!.text, tone: 'plain' })
    else {
      const tasks = running(station.tasks)
      const last = station.tasks.at(-1)
      if (tasks.length) labels.push(workLabel(robot, station, tasks, t))
      else if (last?.end?.how === 'done' && typeof last.show.line === 'string' && t - last.end.at < FAILED_MS) labels.push({ key: `work-${robot}`, kind: 'work', on: 'robot', robot, tone: 'bad', icon: '✕', text: last.show.line === 'silent' ? 'No answer' : 'Line dropped' })
      else if (last?.end?.how === 'failed' && t - last.end.at < FAILED_MS) labels.push({ key: `work-${robot}`, kind: 'work', on: 'robot', robot, tone: 'bad', icon: '✕', text: PROBLEM[last.show.problem ?? ''] ?? short(last.end.why ?? 'That failed', 34) })
      else if (last?.end?.how === 'cut' && scene.power.state === 'off' && t - last.end.at < LOST_MS && last.end.at >= scene.power.at) labels.push({ key: `work-${robot}`, kind: 'work', on: 'robot', robot, tone: 'warn', icon: '⚡', text: `${doing(last.tool)} cut off` })
      else if (station.asking?.to === null) labels.push({ key: `work-${robot}`, kind: 'work', on: 'robot', robot, tone: 'plain', text: 'Asking the chef' })
    }
    if (guest && t - guest.at > arrive(robot) - 200) {
      const plates = guest.plates.filter((plate) => plate.lands <= t).length
      labels.push({ key: `name-${robot}`, kind: 'name', on: 'seat', robot, text: plates > 1 ? `${guest.name}, ${plates} plates` : guest.name, tone: plates > 1 ? 'bad' : 'plain' })
    }
  })
  if (shown(scene.chef.speech, t)) labels.push({ key: 'chef-says', kind: 'bubble', on: 'chef', robot: -1, text: scene.chef.speech!.text, tone: 'plain' })
  return labels
}

/** One or two sentences for people who can't see the picture. */
export function describeScene(place: string, scene: SceneState, labels: Label[]): string {
  const parts = [place]
  if (scene.power.state === 'off') parts.push('The power is out')
  const guests = scene.stations.flatMap((s) => (s.guest ? [s.guest.name] : []))
  parts.push(guests.length ? `Guests: ${guests.join(', ')}` : 'No guests')
  for (const label of labels) if (label.kind === 'work') parts.push(`${ROBOT_NAMES[label.robot]}: ${label.text}`)
  return `${parts.join('. ')}.`
}

export type Box = { x: number; y: number; w: number; h: number }
const GAP = 5
const hits = (a: Box, b: Box) => a.x < b.x + b.w + GAP && b.x < a.x + a.w + GAP && a.y < b.y + b.h + GAP && b.y < a.y + a.h + GAP

/** Keeps texts inside the picture and off each other. Earlier ones choose first. */
export function arrange(wanted: Box[], width: number, height: number, edge = 8): Box[] {
  const placed: Box[] = []
  const inside = (box: Box): Box => ({ ...box, x: clamp(box.x, edge, Math.max(edge, width - box.w - edge)), y: clamp(box.y, edge, Math.max(edge, height - box.h - edge)) })
  for (const want of wanted) {
    const start = inside(want)
    let best = start
    if (placed.some((other) => hits(start, other))) {
      const options = placed.flatMap((o) => [
        { ...start, y: o.y - start.h - GAP }, { ...start, y: o.y + o.h + GAP },
        { ...start, x: o.x - start.w - GAP }, { ...start, x: o.x + o.w + GAP },
      ]).map(inside).filter((box) => !placed.some((other) => hits(box, other)))
      const far = (box: Box) => Math.abs(box.x - start.x) * 0.8 + Math.abs(box.y - start.y)
      best = options.sort((a, b) => far(a) - far(b))[0] ?? start
    }
    placed.push(best)
  }
  return placed
}
