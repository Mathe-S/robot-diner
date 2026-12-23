/** Runs one night: seats guests, starts the kitchen, cuts the power, keeps the log. */
import { fork, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { LibSQLStore } from '@mastra/libsql'
import type { FromKitchen, Job, StepStatus, Spot, ToKitchen } from './messages.ts'

const SEATS = 3
const FLICKER_MS = 900
const DARK_MS = 1500
const LAST_CALL_MS = 100_000

/** ok: fine. again: repeated for nothing. bad: failed. safe: a repeat that did no harm. */
export type Kind = 'ok' | 'again' | 'bad' | 'safe'
export type Work = { label: string; kind: Kind; cut?: boolean }
export type Order = { id: string; name: string; says?: string; input: unknown }
export type Ticket = {
  order: Order
  runId: string
  robot: number
  state: 'waiting' | 'cooking' | 'paused' | 'done'
  startedAt: number
  plates: number
  work: Work[]
  steps: StepStatus[]
  error?: string
  /** Messages of errors the equipment threw on purpose. */
  thrown: Set<string>
}
export type Use = {
  ms: number
  label?: string
  kind?: Kind
  value?: unknown
  error?: { name?: string; message: string }
  /** Extra detail for the drawing. */
  show?: Record<string, unknown>
  done?: () => void
}
export type Exhibit = { title: string; text: string; chips: { text: string; good: boolean }[]; after?: string }
export type Score = { goals: [boolean, boolean, boolean]; verdict: string; results: Record<string, { text: string; good: boolean }>; exhibit?: Exhibit }
export type Diner = {
  tickets: Ticket[]
  emit: (event: DinerEvent) => void
  later: (ms: number, run: () => void) => void
  power: () => 'on' | 'warn' | 'off'
  /** Flickers, then kills the kitchen. Resolves once it is dead. */
  cutPower: () => Promise<void>
  resume: (ticket: Ticket, data: unknown) => void
  /** Ends a guest's visit without waiting for their run. */
  giveUp: (ticket: Ticket) => void
  halt: (message: string) => void
  snapshot: (ticket: Ticket) => Promise<StepStatus[] | null>
}
export type Night = {
  kind?: 'recipe' | 'robot'
  orders: Order[]
  open: (diner: Diner) => {
    use: (ticket: Ticket, tool: string, args: Record<string, unknown>) => Use
    suspended?: (ticket: Ticket, payload: unknown) => void
    finished?: (ticket: Ticket, text?: string) => void
    happy: (ticket: Ticket) => boolean
    score: () => Score
  }
}
export type Report = Partial<Omit<Score, 'results'>> & {
  broken?: string
  /** Where in recipe.ts it went wrong. */
  at?: Spot
  failed?: boolean
  rows?: { name: string; work: Work[]; result: string; good: boolean }[]
}
export type DinerEvent =
  | { type: 'open'; orders: number }
  | { type: 'seat'; robot: number; name: string; says?: string; input: unknown }
  | { type: 'use'; robot: number; id: number; tool: string; ms: number; kind: Kind; show?: Record<string, unknown> }
  | { type: 'done'; robot: number; id: number; tool: string; failed?: string }
  | { type: 'plate'; robot: number; plates: number; what?: string }
  | { type: 'say'; robot: number; who: 'robot' | 'guest' | 'chef'; text: string }
  | { type: 'chef'; robot: number; state: 'asked' | 'yes' | 'no'; note?: string }
  | { type: 'leave'; robot: number; happy: boolean }
  | { type: 'power'; state: 'on' | 'warn' | 'off' }
  | { type: 'over'; report: Report }

export function runShift(options: { night: Night; recipePath: string; databaseUrl: string; emit: (event: DinerEvent) => void }) {
  const { night, recipePath, databaseUrl, emit } = options
  const shiftId = randomUUID().slice(0, 8)
  const storage = new LibSQLStore({ id: 'diner-ledger', url: databaseUrl })
  const tickets: Ticket[] = night.orders.map((order) => ({
    order, runId: `${shiftId}-${order.id}`, robot: -1, state: 'waiting', startedAt: 0, plates: 0, work: [], steps: [], thrown: new Set(),
  }))
  const seats: (Ticket | null)[] = Array(SEATS).fill(null)
  const active = new Map<number, { work: Work; timer: NodeJS.Timeout }>()
  const timers = new Set<NodeJS.Timeout>()
  let kitchen: ChildProcess | null = null
  let power: 'on' | 'warn' | 'off' = 'on'
  let over = false
  let showId = 0

  const later = (ms: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer)
      run()
    }, ms)
    timers.add(timer)
    return timer
  }
  const setPower = (state: typeof power) => {
    power = state
    emit({ type: 'power', state })
  }
  const tell = (message: ToKitchen) => {
    if (kitchen?.connected) kitchen.send(message)
  }
  const work = (job: Job) => tell({ type: 'job', job })
  const jobFor = (ticket: Ticket, mode: 'start' | 'recover'): Job =>
    night.kind === 'robot'
      ? { mode: 'ask', orderId: ticket.order.id, message: ticket.order.says ?? '' }
      : { mode, orderId: ticket.order.id, runId: ticket.runId, input: ticket.order.input }

  function finish(broken?: string, failed = false, at?: Spot) {
    if (over) return
    over = true
    for (const timer of timers) clearTimeout(timer)
    kitchen?.removeAllListeners()
    kitchen?.kill('SIGKILL')
    if (broken) return emit({ type: 'over', report: { broken, failed, at } })
    const { results, ...score } = rules.score()
    emit({
      type: 'over',
      report: {
        ...score,
        rows: tickets.map((t) => {
          const result = results[t.order.id] ?? { text: 'Left hungry', good: false }
          return { name: t.order.name, work: t.work, result: result.text, good: result.good }
        }),
      },
    })
  }

  function leave(ticket: Ticket) {
    if (ticket.state === 'done') return
    ticket.state = 'done'
    seats[ticket.robot] = null
    emit({ type: 'leave', robot: ticket.robot, happy: rules.happy(ticket) })
    later(1000, seatGuests)
  }

  const rules = night.open({
    tickets,
    emit,
    later,
    power: () => power,
    cutPower: () =>
      new Promise((resolve) => {
        setPower('warn')
        later(FLICKER_MS, () => {
          kitchen?.removeAllListeners()
          kitchen?.kill('SIGKILL')
          kitchen = null
          setPower('off')
          for (const { timer, work } of active.values()) {
            work.cut = true
            clearTimeout(timer)
            timers.delete(timer)
          }
          active.clear()
          later(DARK_MS, startKitchen)
          resolve()
        })
      }),
    resume: (ticket, data) => {
      ticket.state = 'cooking'
      work({ mode: 'resume', orderId: ticket.order.id, runId: ticket.runId, data })
    },
    giveUp: leave,
    halt: (message) => later(900, () => finish(message, true)),
    snapshot: async (ticket) => {
      const store = await storage.getStore('workflows')
      const found = await store?.loadWorkflowSnapshot({ workflowName: 'recipe', runId: ticket.runId })
      if (!found) return null
      return Object.entries(found.context as Record<string, { status?: string }>)
        .filter(([id]) => id !== 'input')
        .map(([id, step]) => ({ id, status: step.status ?? 'unknown' }))
    },
  })

  function seatGuests() {
    for (let robot = 0; robot < SEATS; robot++) {
      if (seats[robot]) continue
      const ticket = tickets.find((t) => t.robot < 0)
      if (!ticket) break
      ticket.robot = robot
      seats[robot] = ticket
      emit({ type: 'seat', robot, name: ticket.order.name, says: ticket.order.says, input: ticket.order.input })
      // Staggered, so the robots don't move in lockstep.
      later(600 + robot * 450, () => {
        if (power === 'off') return
        begin(ticket)
      })
    }
    if (tickets.every((t) => t.state === 'done')) later(700, () => finish())
  }

  function begin(ticket: Ticket) {
    ticket.state = 'cooking'
    ticket.startedAt = Date.now()
    work(jobFor(ticket, 'start'))
  }

  function useTool({ tool, useId, orderId, args }: Extract<FromKitchen, { type: 'use' }>) {
    const ticket = tickets.find((t) => t.order.id === orderId)
    if (!ticket || ticket.state === 'done') return
    const { robot } = ticket
    const use = rules.use(ticket, tool, args)
    const entry: Work = { label: use.label ?? tool, kind: use.error ? 'bad' : (use.kind ?? 'ok') }
    if (use.label !== '') ticket.work.push(entry)
    if (use.error) ticket.thrown.add(use.error.message)
    const id = ++showId
    emit({ type: 'use', robot, id, tool, ms: use.ms, kind: entry.kind, show: use.show })
    const timer = later(use.ms, () => {
      active.delete(useId)
      use.done?.()
      emit({ type: 'done', robot, id, tool, failed: use.error?.message })
      tell({ type: 'reply', useId, value: use.value, error: use.error && { name: use.error.name ?? 'Error', message: use.error.message } })
    })
    active.set(useId, { work: entry, timer })
  }

  /** Some errors come from Mastra itself, such as input a step's schema refuses. Point at the step then. */
  function stepSpot(id: string): Spot | undefined {
    const rows = readFileSync(recipePath, 'utf8').split('\n')
    const line = rows.findIndex((row) => /\bid:/.test(row) && ["'", '"', '`'].some((q) => row.includes(q + id + q)))
    return line < 0 ? undefined : { line: line + 1, column: rows[line]!.indexOf(id) + 1 }
  }

  function startKitchen() {
    const child = fork(fileURLToPath(new URL('./kitchen.ts', import.meta.url)), [recipePath, databaseUrl, night.kind ?? 'recipe'], {
      execArgv: ['--import', 'tsx'],
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    })
    kitchen = child
    const slow = later(20_000, () => finish('The kitchen did not open within 20 seconds. Does recipe.ts loop forever?'))
    child.on('exit', () => finish('The kitchen stopped by itself. The terminal has the details.'))
    child.on('error', (error) => finish(error.message))
    child.on('message', (message: FromKitchen) => {
      if (over) return
      if (message.type === 'broken') return finish(message.message, false, message.at)
      if (message.type === 'use') return useTool(message)
      if (message.type === 'ready') {
        clearTimeout(slow)
        timers.delete(slow)
        setPower('on')
        for (const ticket of seats) {
          if (ticket?.state === 'cooking') work(jobFor(ticket, 'recover'))
          else if (ticket?.state === 'waiting') begin(ticket)
        }
        return seatGuests()
      }
      const ticket = tickets.find((t) => t.order.id === message.orderId)
      if (!ticket || ticket.state === 'done') return
      if (message.type === 'suspended') {
        ticket.state = 'paused'
        if (rules.suspended) return rules.suspended(ticket, message.payload)
        return finish('Your recipe called suspend(), but nobody resumes a run tonight.', true)
      }
      ticket.steps = message.steps
      if (message.status !== 'success') {
        ticket.error = message.error ?? `The run ended as "${message.status}".`
        const step = ticket.steps.find((s) => s.status === 'failed')
        // Trouble the equipment made on purpose costs a guest. Anything else is a bug in the recipe.
        if (![...ticket.thrown].some((text) => ticket.error!.includes(text))) {
          emit({ type: 'leave', robot: ticket.robot, happy: false })
          later(1200, () => finish(`${step ? `Step "${step.id}" failed: ` : ''}${ticket.error}`, true, message.at ?? (step && stepSpot(step.id))))
          return
        }
      }
      rules.finished?.(ticket, message.text)
      if (night.kind === 'robot') later(2200, () => leave(ticket))
      else leave(ticket)
    })
  }

  emit({ type: 'open', orders: tickets.length })
  later(LAST_CALL_MS, () => finish())
  startKitchen()
  return { stop: () => finish('The night was stopped.') }
}
