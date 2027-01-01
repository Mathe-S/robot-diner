/** Types used by the game server, the kitchen process and the browser. Types only: no code here. */

export type RobotId = 'bolt' | 'pip' | 'mona'
export type PlaceId = 'kitchen' | 'dining-room' | 'office' | 'town'

// ---------- what happens on a day ----------

/** ok: fine. again: repeated for nothing. bad: failed. safe: a repeat that did no harm. */
export type Kind = 'ok' | 'again' | 'bad' | 'safe'
export type Work = { label: string; kind: Kind; cut?: boolean }
export type StepStatus = { id: string; status: string }
export type Power = 'on' | 'warn' | 'off'

/** Everything the 3D stage needs to know. `robot` is a station: 0, 1 or 2. */
export type DinerEvent =
  | { type: 'open'; guests: number }
  | { type: 'seat'; robot: number; ticket: string; name: string; says?: string; look: number }
  | { type: 'use'; robot: number; id: number; tool: string; ms: number; kind: Kind; show?: Record<string, unknown> }
  /** `cut`: the power went before the work was finished. */
  | { type: 'done'; robot: number; id: number; tool: string; failed?: string; cut?: boolean }
  | { type: 'plate'; robot: number; plates: number; what?: string }
  | { type: 'say'; robot: number; who: 'robot' | 'guest' | 'chef'; text: string }
  | { type: 'mood'; robot: number; who: 'robot' | 'guest'; mood: 'happy' | 'sad' | 'confused' | 'heart' }
  | { type: 'coin'; robot: number }
  | { type: 'chef'; robot: number; state: 'asked' | 'yes' | 'no'; note?: string }
  | { type: 'leave'; robot: number; happy: boolean }
  | { type: 'power'; state: Power }
  | { type: 'over'; report: Report }

/** An event and its moment, in milliseconds of diner time since the day opened. */
export type Timed = { at: number; event: DinerEvent }

export type Spot = { file: string; line: number; column: number }
export type Problem = Spot & { text: string }
export type Exhibit = { title: string; text: string; chips: { text: string; good: boolean }[]; after?: string }
export type Row = { ticket: string; name: string; work: Work[]; result: string; good: boolean }
export type Report = {
  goals?: [boolean, boolean, boolean]
  verdict?: string
  rows?: Row[]
  exhibit?: Exhibit
  /** Why the day ended early. */
  broken?: string
  /** The code ran and failed, as opposed to not loading at all. */
  failed?: boolean
  at?: Spot
}

// ---------- a day of the campaign ----------

export type Guest = { id: string; name: string; says?: string; input: unknown }
/** The trouble waits for this tool, at this guest or any later one. */
export type TroubleAt = { id: string; guest: number }
export type Scenario = { guests: Guest[]; trouble: TroubleAt[] }
export type Variant = Scenario & { id: string }
export type Trouble = { id: string; name: string; text: string }

export type Goal = { name: string; text: string }
export type Briefing = {
  headline: string
  story: string
  expect: string[]
  trouble: string[]
  /** What the paper leaves out on purpose. */
  untold: string
  onDuty: RobotId[]
  idea: string
  goals: [Goal, Goal, Goal]
}
export type Hint = { title: string; text: string; code: string }
/** A piece of Mastra that a day is the first to need. The example comes from another place than the diner, so it gives nothing away. */
export type Fresh = { name: string; text: string; code: string }
export type Lesson = {
  brief: string
  /** Empty on days that only use what you know. */
  fresh: Fresh[]
  hints: Hint[]
  docs: { title: string; url: string }[]
  customer: { question: string; answer: string }
  experiment: string
  card: string
}
export type RobotFile = { name: string; robot: RobotId | null; title: string }
export type KitchenExport = { file: string; name: string; kind: 'workflow' | 'agent' | 'function' | 'value' }
export type HandInfo = { rules: string; morning: { good: string; bad: string }; badLabel: string }

/** The part of a day that the browser may see. No rules, variants or answers. */
export type DayInfo = {
  id: number
  slug: string
  week: 1 | 2 | 3 | 4
  boss: boolean
  place: PlaceId
  title: string
  topic: string
  briefing: Briefing
  lesson: Lesson
  files: RobotFile[]
  /** The kitchen runs the first one for every guest. */
  exports: [KitchenExport, ...KitchenExport[]]
  hand?: HandInfo
  bench: { guests: Guest[]; trouble: Trouble[] }
}

// ---------- runs ----------

export type OfferedTool = { name: string; description?: string; takes?: Record<string, string> }
export type Span = {
  id: string
  parent?: string
  ticket: string
  kind: 'step' | 'tool' | 'model' | 'processor'
  name: string
  at: number
  /** Missing while it runs, and forever if the power went first. */
  ms?: number
  input?: unknown
  output?: unknown
  error?: string
  /** Model calls only. */
  tokens?: { in: number; out: number }
  /** Model calls only: the tools it could choose from, as the model sees them. */
  offered?: OfferedTool[]
}
/** Something the player's code printed, with console.log for example. */
export type Log = {
  at: number
  level: 'log' | 'info' | 'debug' | 'warn' | 'error'
  text: string
  /** Missing while the kitchen starts, when no guest is being served. */
  ticket?: string
  spot?: Spot
}
export type Snapshot = { at: number; ticket: string; steps: StepStatus[] }
export type RunMode = 'day' | 'bench'
export type Recording = {
  id: string
  day: number
  variant: string
  mode: RunMode
  date: string
  ms: number
  code: Record<string, string>
  events: Timed[]
  spans: Span[]
  snapshots: Snapshot[]
  /** Missing in recordings from before logs were kept. */
  logs?: Log[]
  report: Report
  /** The real model that did the thinking. Missing for the stand-in. */
  model?: string
  /** What this day added to the save file. */
  earned?: { stars: number; coins: number }
}
export type RunSummary = Pick<Recording, 'id' | 'day' | 'mode' | 'date' | 'ms' | 'report'>

/** Sent to the browser while a day or a bench run is going on. */
export type Live =
  | { run: string; mode: RunMode; at: number; speed: number; event: DinerEvent }
  | { run: string; mode: RunMode; at: number; speed: number; span: Span }
  | { run: string; mode: RunMode; at: number; speed: number; log: Log }
  /** Step by step: this piece of work waits for the player. */
  | { run: string; mode: RunMode; at: number; speed: number; waiting: { tool: string; args: Record<string, unknown> } | null }

export type CheckResult = {
  name: string
  pass: boolean
  message?: string
  /** What the check itself printed. */
  logs?: string[]
}
/** What a check in checks.ts can look at. */
export type CheckFacts = {
  plates: number
  served: string[]
  work: string[]
  steps: StepStatus[]
  happy: boolean
  reply?: string
  error?: string
}
export type Failure = { id: string; day: number; date: string; guest: Guest; trouble: string[]; result: string }

// ---------- progress ----------

export type Stars = [boolean, boolean, boolean]
export type Settings = {
  sound: boolean
  quality: 'auto' | 'high' | 'low'
  motion: 'auto' | 'less'
  theme: 'evening' | 'daylight' | 'contrast'
  brain: 'standin' | 'real'
}
export type BrainStatus = { available: boolean; model: string | null; reason?: string }
export type Save = {
  version: 1
  coins: number
  days: Record<number, { stars: Stars; bestRun?: string; handWon?: boolean }>
  owned: string[]
  wearing: Record<string, string>
  settings: Settings
  importedV1?: boolean
}
export type FileState = { name: string; code: string; starter: boolean }
