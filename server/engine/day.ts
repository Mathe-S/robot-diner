/** What a day's rules look like to the engine. */
import type { DayInfo, DinerEvent, Exhibit, Guest, Kind, Power, Report, Scenario, StepStatus, Variant, Work } from '../../shared/types.ts'

export type Ticket = {
  index: number
  guest: Guest
  runId: string
  robot: number
  state: 'waiting' | 'cooking' | 'paused' | 'done'
  /** Diner time. */
  startedAt: number
  plates: number
  served: string[]
  work: Work[]
  steps: StepStatus[]
  /** Kinds of trouble this guest ran into. */
  trouble: Set<string>
  reply?: string
  error?: string
  /** Messages of errors the equipment threw on purpose. */
  thrown: Set<string>
}
export type Use = {
  ms: number
  /** An empty label keeps the work off the receipt. */
  label?: string
  kind?: Kind
  value?: unknown
  error?: { name?: string; message: string }
  /** Extra detail for the drawing. */
  show?: Record<string, unknown>
  done?: () => void
}
export type Score = {
  goals: [boolean, boolean, boolean]
  verdict: string
  results: Record<string, { text: string; good: boolean }>
  exhibit?: Exhibit
}
export type Diner = {
  tickets: Ticket[]
  emit: (event: DinerEvent) => void
  /** Diner time, in milliseconds. */
  now: () => number
  later: (ms: number, run: () => void) => void
  power: () => Power
  /** Flickers, then kills the kitchen. Resolves once it is dead. */
  cutPower: () => Promise<void>
  /** The trouble planned for this moment, if any. Each one strikes once. */
  strike: (ticket: Ticket, id: string) => boolean
  resume: (ticket: Ticket, data: unknown) => void
  /** Ends a guest's visit without waiting for their run. */
  giveUp: (ticket: Ticket) => void
  halt: (message: string) => void
  snapshot: (ticket: Ticket) => Promise<StepStatus[] | null>
}
export type DayRules = {
  use: (ticket: Ticket, tool: string, args: Record<string, unknown>) => Use
  suspended?: (ticket: Ticket, payload: unknown) => void
  finished?: (ticket: Ticket, text?: string, data?: unknown) => void
  happy: (ticket: Ticket) => boolean
  score: () => Score
}
export type Day = {
  info: DayInfo
  variants: [Variant, Variant, Variant, ...Variant[]]
  open: (diner: Diner, scenario: Scenario) => DayRules
  /** True when campaign/<day>/kitchen.ts decides how the player's code is used. */
  ownKitchen?: boolean
  test: {
    /** How much faster than real life the day can be tested. */
    speed: number
    /** Goals (0 to 2) that each file in cheats/ must miss on at least one variant. */
    cheats: Record<string, number>
  }
}
export type Ended = { report: Report; tickets: Ticket[] }
