/** Runs one day or one test: seats guests, starts the kitchen, cuts the power, records everything. */
import { fork, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LibSQLStore } from '@mastra/libsql'
import type { DinerEvent, Live, Log, Power, Recording, Report, RunMode, Scenario, Span, Spot, StepStatus, Work } from '../../shared/types.ts'
import type { FromKitchen, Job, KitchenOptions, ToKitchen } from '../../kitchen/messages.ts'
import { busy } from './busy.ts'
import { Clock } from './clock.ts'
import type { Day, DayRules, Diner, Ticket } from './day.ts'

const SEATS = 3
const CAMPAIGN = fileURLToPath(new URL('../../campaign', import.meta.url))
const FLICKER_MS = 900
const DARK_MS = 1500
/** Closing time, for code that got stuck. Robots that are still busy get more time, because a slow computer is nobody's mistake. */
const LAST_CALL_MS = 100_000
const QUIET_MS = 5000
/** Real time Mastra gets to save a finished step before a power cut counts as the player's problem. */
const SAVING_MS = 250
const KITCHEN = fileURLToPath(new URL('../../kitchen/main.ts', import.meta.url))
const TMP = fileURLToPath(new URL('../../.data/kitchen', import.meta.url))

export type RunOptions = {
  day: Day
  scenario: Scenario
  variant: string
  mode: RunMode
  /** The folder with the player's files, or an answer when testing. */
  dir: string
  speed?: number
  /** Wait before every piece of work until next() is called. */
  stepping?: boolean
  /** A real model for this run: its name, and the variables that switch it on. Never set by tests, because it costs money. */
  brain?: { model: string; env: Record<string, string> }
  onLive?: (live: Live) => void
}
export type Run = {
  id: string
  done: Promise<{ recording: Recording; tickets: Ticket[] }>
  /** Everything so far, for a browser that joins late. */
  history: () => Live[]
  next: () => void
  setSpeed: (speed: number) => void
  stop: (reason?: string) => void
}

let swept = false
/** A game that was closed in the middle of a day leaves its database behind. No day lasts an hour. */
export function sweep(folder = TMP) {
  for (const name of readdirSync(folder)) {
    const path = join(folder, name)
    if (/\.db(-wal|-shm)?$/.test(name) && Date.now() - (statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? Infinity) > 3_600_000) rmSync(path, { force: true })
  }
}

/** The kitchen runs the player's code, so it gets only what Node needs to start. */
export function kitchenEnv() {
  const keep = ['PATH', 'HOME', 'TMPDIR', 'TEMP', 'TMP', 'LANG', 'TZ', 'SystemRoot', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA']
  return { ...Object.fromEntries(keep.flatMap((key) => (process.env[key] === undefined ? [] : [[key, process.env[key]]]))), NODE_ENV: 'production', MASTRA_TELEMETRY_DISABLED: '1' }
}

/** The player's code can read its own environment. A key in a message must still never reach a recording. */
export function hide<T>(message: T, secrets: string[]): T {
  let text = JSON.stringify(message)
  for (const secret of secrets) if (secret) text = text.replaceAll(JSON.stringify(secret).slice(1, -1), 'hidden')
  return JSON.parse(text) as T
}

export function startRun({ day, scenario, variant, mode, dir, speed = 1, stepping = false, brain, onLive }: RunOptions): Run {
  const id = `${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}-${randomUUID().slice(0, 6)}`
  mkdirSync(TMP, { recursive: true })
  if (!swept) { swept = true; sweep() }
  const database = join(TMP, `${id}.db`)
  const storage = new LibSQLStore({ id: 'diner-ledger', url: `file:${database}` })
  const clock = new Clock(speed)
  const recording: Recording = { id, day: day.info.id, variant, mode, date: new Date().toISOString(), ms: 0, code: {}, events: [], spans: [], snapshots: [], logs: [], report: {}, ...(brain && { model: brain.model }) }
  for (const name of readdirSync(dir)) if (name.endsWith('.ts')) recording.code[name] = readFileSync(join(dir, name), 'utf8')

  const secrets = Object.entries(brain?.env ?? {}).filter(([name]) => !name.startsWith('DINER_')).map(([, value]) => value)

  const tickets: Ticket[] = scenario.guests.map((guest, index) => ({
    index, guest, runId: `${id}-${guest.id}`, robot: -1, state: 'waiting', startedAt: 0, plates: 0, served: [], work: [], steps: [], trouble: new Set(), thrown: new Set(),
  }))
  const seats: (Ticket | null)[] = Array(SEATS).fill(null)
  const active = new Map<number, { cancel: () => void; work: Work; robot: number; id: number; tool: string }>()
  const spans = new Map<string, Span>()
  const troubles = scenario.trouble.map((t) => ({ ...t, struck: false }))
  const held: (() => void)[] = []
  const lastDone = new Map<Ticket, { work: Work; real: number }>()
  const didBefore = new Map<Ticket, Set<string>>()
  let kitchen: ChildProcess | null = null
  let power: Power = 'on'
  let over = false
  let showId = 0
  const opened = performance.now()
  let lastSign = opened
  let lastWaiting: { tool: string; args: Record<string, unknown> } | null = null
  let finished!: (value: { recording: Recording; tickets: Ticket[] }) => void
  const done = new Promise<{ recording: Recording; tickets: Ticket[] }>((resolve) => { finished = resolve })

  const stamp = () => ({ run: id, mode, at: Math.round(clock.now()), speed: clock.speed })
  const emit = (event: DinerEvent) => {
    const now = stamp()
    recording.events.push({ at: now.at, event })
    onLive?.({ ...now, event })
  }
  const later = (ms: number, run: () => void) => clock.after(ms, run)
  const setPower = (state: Power) => { power = state; emit({ type: 'power', state }) }
  const tell = (message: ToKitchen) => { if (kitchen?.connected) kitchen.send(message) }
  const main = day.info.exports[0]
  const send = (ticket: Ticket, mode: Job['mode'], data?: unknown) => tell({
    type: 'job',
    job: { mode, ticket: ticket.guest.id, runId: ticket.runId, input: ticket.guest.input, message: ticket.guest.says, data },
  })
  async function snapshot(ticket: Ticket): Promise<StepStatus[] | null> {
    const store = await storage.getStore('workflows')
    const found = await store?.loadWorkflowSnapshot({ workflowName: main.name, runId: ticket.runId }).catch(() => null)
    if (!found) return null
    const steps = Object.entries(found.context as Record<string, { status?: string }>)
      .filter(([step]) => step !== 'input')
      .map(([step, state]) => ({ id: step, status: state.status ?? 'unknown' }))
    recording.snapshots.push({ at: Math.round(clock.now()), ticket: ticket.guest.id, steps })
    return steps
  }

  function finish(early?: Pick<Report, 'broken' | 'failed' | 'at'>) {
    if (over) return
    over = true
    clock.hold(false)
    clock.clear()
    kitchen?.removeAllListeners()
    kitchen?.kill('SIGKILL')
    if (early) recording.report = early
    else {
      const { results, ...score } = rules.score()
      recording.report = {
        ...score,
        rows: tickets.map((t) => {
          const result = results[t.guest.id] ?? { text: 'Left hungry', good: false }
          return { ticket: t.guest.id, name: t.guest.name, work: t.work, result: result.text, good: result.good }
        }),
      }
    }
    recording.ms = Math.round(clock.now())
    emit({ type: 'over', report: recording.report })
    // The database belongs to this run only.
    void Promise.resolve((storage as { close?: () => unknown }).close?.()).catch(() => {}).then(() => {
      for (const end of ['', '-wal', '-shm']) rmSync(database + end, { force: true })
    })
    finished({ recording, tickets })
  }

  function leave(ticket: Ticket) {
    if (ticket.state === 'done') return
    ticket.state = 'done'
    seats[ticket.robot] = null
    emit({ type: 'leave', robot: ticket.robot, happy: rules.happy(ticket) })
    later(1000, seatGuests)
  }

  const diner: Diner = {
    tickets, emit, later,
    now: () => clock.now(),
    power: () => power,
    cutPower: () => new Promise((resolve) => {
      setPower('warn')
      later(FLICKER_MS, () => {
        kitchen?.removeAllListeners()
        kitchen?.kill('SIGKILL')
        kitchen = null
        setPower('off')
        for (const job of active.values()) {
          job.work.cut = true
          job.cancel()
          emit({ type: 'done', robot: job.robot, id: job.id, tool: job.tool, cut: true })
        }
        active.clear()
        // Killed before Mastra could save it. No code can prevent that, so nobody gets the blame.
        for (const { work, real } of lastDone.values()) if (performance.now() - real < SAVING_MS) work.cut = true
        held.length = 0
        waitingFor(null)
        for (const ticket of seats) if (ticket) { ticket.trouble.add('power'); if (main.kind === 'workflow') void snapshot(ticket) }
        later(DARK_MS, startKitchen)
        resolve()
      })
    }),
    strike: (ticket, trouble) => {
      const found = troubles.find((t) => !t.struck && t.id === trouble && ticket.index >= t.guest)
      if (!found) return false
      found.struck = true
      ticket.trouble.add(trouble)
      return true
    },
    resume: (ticket, data) => {
      ticket.state = 'cooking'
      send(ticket, 'resume', data)
    },
    giveUp: leave,
    halt: (message) => { later(900, () => finish({ broken: message, failed: true })) },
    snapshot,
  }
  const rules: DayRules = day.open(diner, scenario)

  function seatGuests() {
    for (let robot = 0; robot < SEATS; robot++) {
      if (seats[robot]) continue
      const ticket = tickets.find((t) => t.robot < 0)
      if (!ticket) break
      ticket.robot = robot
      seats[robot] = ticket
      emit({ type: 'seat', robot, ticket: ticket.guest.id, name: ticket.guest.name, says: ticket.guest.says, look: ticket.index })
      // Staggered, so the robots don't move in lockstep.
      later(mode === 'bench' ? 200 : 600 + robot * 450, () => { if (power !== 'off') begin(ticket) })
    }
    if (tickets.every((t) => t.state === 'done')) later(700, () => finish())
  }
  function begin(ticket: Ticket) {
    ticket.state = 'cooking'
    ticket.startedAt = clock.now()
    send(ticket, 'start')
  }

  function waitingFor(next: { tool: string; args: Record<string, unknown> } | null) {
    if (!stepping) return
    lastWaiting = next && { tool: next.tool, args: next.args }
    onLive?.({ ...stamp(), waiting: lastWaiting })
  }
  function useTool(message: Extract<FromKitchen, { type: 'use' }>) {
    if (!stepping) return startWork(message)
    held.push(() => startWork(message))
    // Time stands still while the player looks, unless something is still cooking.
    if (!active.size) clock.hold(true)
    waitingFor(message)
  }
  function startWork({ tool, useId, ticket: ticketId, args }: Extract<FromKitchen, { type: 'use' }>) {
    const ticket = tickets.find((t) => t.guest.id === ticketId)
    if (!ticket || ticket.state === 'done') return
    // Moving on means the last piece of work had its chance to be saved.
    lastDone.delete(ticket)
    const { robot } = ticket
    const use = rules.use(ticket, tool, args)
    const work: Work = { label: use.label ?? tool, kind: use.error ? 'bad' : (use.kind ?? 'ok') }
    // Rules also say "again" to work that nobody needed. The first time, that is only wrong.
    const before = didBefore.get(ticket) ?? new Set()
    if (work.kind === 'again' && !before.has(tool)) work.kind = 'bad'
    didBefore.set(ticket, before.add(tool))
    if (use.label !== '') ticket.work.push(work)
    if (use.error) ticket.thrown.add(use.error.message)
    const show = ++showId
    emit({ type: 'use', robot, id: show, tool, ms: use.ms, kind: work.kind, show: use.show })
    const cancel = later(use.ms, () => {
      active.delete(useId)
      use.done?.()
      lastDone.set(ticket, { work, real: performance.now() })
      emit({ type: 'done', robot, id: show, tool, failed: use.error?.message })
      if (stepping && held.length && !active.size) clock.hold(true)
      tell({ type: 'reply', useId, value: use.value, error: use.error && { name: use.error.name ?? 'Error', message: use.error.message } })
    })
    active.set(useId, { cancel, work, robot, id: show, tool })
  }

  function onSpan({ span, ended }: Extract<FromKitchen, { type: 'span' }>) {
    const at = Math.round(clock.now())
    const known = spans.get(span.id)
    const next: Span = { ...known, ...span, input: span.input ?? known?.input, at: known?.at ?? at, ...(ended && { ms: at - (known?.at ?? at) }) }
    if (known) Object.assign(known, next)
    else { spans.set(span.id, next); recording.spans.push(next) }
    onLive?.({ ...stamp(), span: next })
  }

  const logs = recording.logs!
  function onLog(printed: Omit<Log, 'at'>) {
    const now = stamp(), log = { ...printed, at: now.at }
    logs.push(log)
    onLive?.({ ...now, log })
  }

  /** Some errors come from Mastra itself, such as input a step's schema refuses. Point at the step then. */
  function stepSpot(step: string): Spot | undefined {
    for (const [file, code] of Object.entries(recording.code)) {
      const rows = code.split('\n')
      const line = rows.findIndex((row) => /\bid:/.test(row) && ["'", '"', '`'].some((q) => row.includes(q + step + q)))
      if (line >= 0) return { file, line: line + 1, column: rows[line]!.indexOf(step) + 1 }
    }
  }

  function startKitchen() {
    if (over) return
    const options: KitchenOptions = { dir, database: `file:${database}`, exports: day.info.exports, setup: day.ownKitchen ? join(CAMPAIGN, day.info.slug, 'kitchen.ts') : undefined }
    const child = fork(KITCHEN, [JSON.stringify(options)], { execArgv: ['--import', 'tsx'], env: { ...kitchenEnv(), ...brain?.env }, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] })
    kitchen = child
    // Real time: a loop in the player's code doesn't care how fast the diner runs.
    let slow: NodeJS.Timeout
    const tooSlow = (seconds: number) => finish({ broken: `The kitchen did not open within ${seconds} seconds. Does your code loop forever?` })
    // Asked when the time is up, because the computer may have become busy since.
    slow = setTimeout(() => { if (busy()) slow = setTimeout(tooSlow, 40_000, 60); else tooSlow(20) }, 20_000)
    void done.then(() => clearTimeout(slow))
    child.on('exit', () => finish({ broken: 'The kitchen stopped by itself. The terminal has the details.' }))
    child.on('error', (error) => finish({ broken: error.message }))
    child.on('message', (raw: FromKitchen) => {
      if (over) return
      const message = secrets.length ? hide(raw, secrets) : raw
      // Printing is no sign of work: code that is stuck can still print.
      if (message.type === 'log') return onLog(message.log)
      lastSign = performance.now()
      if (message.type === 'broken') return finish({ broken: message.message, at: message.at })
      if (message.type === 'use') return useTool(message)
      if (message.type === 'span') return onSpan(message)
      if (message.type === 'ready') {
        clearTimeout(slow)
        setPower('on')
        for (const ticket of seats) {
          if (ticket?.state === 'cooking') send(ticket, 'recover')
          else if (ticket?.state === 'waiting') begin(ticket)
        }
        return seatGuests()
      }
      const ticket = tickets.find((t) => t.guest.id === message.ticket)
      if (!ticket || ticket.state === 'done') return
      if (message.type === 'suspended') {
        ticket.state = 'paused'
        if (rules.suspended) return rules.suspended(ticket, message.payload)
        return finish({ broken: 'Your code called suspend(), but nobody resumes a run today.', failed: true })
      }
      ticket.steps = message.steps
      if (message.status !== 'success') {
        ticket.error = message.error ?? `The run ended as "${message.status}".`
        const step = ticket.steps.find((s) => s.status === 'failed')
        // Trouble the equipment made on purpose costs a guest. Anything else is a bug in the code.
        if (![...ticket.thrown].some((text) => ticket.error!.includes(text))) {
          emit({ type: 'leave', robot: ticket.robot, happy: false })
          const at = message.at ?? (step && stepSpot(step.id))
          later(1200, () => finish({ broken: `${step ? `Step "${step.id}" failed: ` : ''}${ticket.error}`, failed: true, at }))
          return
        }
      }
      ticket.reply = message.text
      rules.finished?.(ticket, message.text, message.data)
      // Give the guest time to read the answer.
      if (message.text) later(2200, () => leave(ticket))
      else leave(ticket)
    })
  }

  emit({ type: 'open', guests: tickets.length })
  later(LAST_CALL_MS, function lastCall() {
    const real = performance.now()
    if (real - lastSign > QUIET_MS || real - opened >= LAST_CALL_MS || clock.now() >= 2 * LAST_CALL_MS) finish()
    else later(1000, lastCall)
  })
  startKitchen()
  return {
    id, done,
    history: () => [
      ...recording.events.map(({ at, event }): Live => ({ ...stamp(), at, event })),
      ...recording.spans.map((span): Live => ({ ...stamp(), span })),
      ...logs.map((log): Live => ({ ...stamp(), log })),
      { ...stamp(), waiting: lastWaiting },
    ],
    next() {
      const go = held.shift()
      clock.hold(false)
      waitingFor(null)
      go?.()
    },
    setSpeed: (value) => clock.setSpeed(value),
    stop: (reason = 'The day was stopped.') => finish({ broken: reason }),
  }
}
