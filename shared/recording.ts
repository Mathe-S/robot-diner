/** Reads recordings: which steps a guest's order went through, and where a day first went wrong. */
import type { Kind, Recording, Row, Span, Spot, StepStatus, Timed } from './types.ts'

export type Use = { tool: string; kind: Kind; at: number; cut: boolean }
export type StepView = {
  span: Span
  /** success: finished. cut: the power went first. running: still going. */
  state: 'success' | 'failed' | 'cut' | 'running'
  /** Counts how often this step started for this guest, from 1. */
  attempt: number
  tools: Span[]
  /** The equipment this step used, in order. */
  uses: Use[]
}

const cutsOf = (events: readonly Timed[]) => events.filter(({ event }) => event.type === 'power' && event.state === 'off').map(({ at }) => at)

/** When a span stopped: at its end, at the power cut that killed it, or never. */
export function endOf(span: Span, events: readonly Timed[]): number | null {
  if (span.ms !== undefined) return span.at + span.ms
  return cutsOf(events).find((at) => at >= span.at) ?? null
}

/** Everything the robot did for this guest with the diner's equipment. */
function usesOf(ticket: string, events: readonly Timed[]): Use[] {
  const uses: (Use & { id: number })[] = []
  let robot = -1
  for (const { at, event } of events) {
    if (event.type === 'seat' && event.ticket === ticket) robot = event.robot
    else if (robot < 0 || !('robot' in event) || event.robot !== robot) continue
    else if (event.type === 'use') uses.push({ tool: event.tool, kind: event.kind, at, cut: false, id: event.id })
    else if (event.type === 'done' && event.cut) { const use = uses.find((u) => u.id === event.id); if (use) use.cut = true }
    else if (event.type === 'leave') break
  }
  return uses.map(({ id: _, ...use }) => use)
}

/** The steps of one guest in the order they started. For agents: their model and tool calls. */
export function stepsOf(ticket: string, spans: readonly Span[], events: readonly Timed[]): StepView[] {
  const own = spans.filter((s) => s.ticket === ticket).sort((a, b) => a.at - b.at)
  const steps = own.filter((s) => s.kind === 'step')
  const tries = new Map<string, number>()
  const uses = usesOf(ticket, events)
  return (steps.length ? steps : own.filter((s) => s.kind !== 'processor')).map((span) => {
    // Thinking twice is normal. Doing a step twice is not.
    const attempt = span.kind === 'step' ? (tries.get(span.name) ?? 0) + 1 : 1
    tries.set(span.name, attempt)
    const ended = span.ms !== undefined
    const end = endOf(span, events) ?? Infinity
    return {
      span, attempt, uses: steps.length ? uses.filter((u) => u.at >= span.at && u.at <= end) : [],
      state: span.error ? 'failed' : ended ? 'success' : endOf(span, events) === null ? 'running' : 'cut',
      tools: steps.length ? own.filter((s) => s.kind !== 'step' && s.parent === span.id) : [],
    }
  })
}

/** What Mastra had in storage for this guest at this moment. */
export function savedAt(ticket: string, at: number, recording: Pick<Recording, 'spans' | 'snapshots'>): StepStatus[] {
  const snapshot = recording.snapshots.findLast((s) => s.ticket === ticket && s.at <= at)
  const saved = new Map(snapshot?.steps.map((s) => [s.id, s.status]))
  for (const span of recording.spans) {
    if (span.ticket !== ticket || span.kind !== 'step' || span.at > at || (snapshot && span.at < snapshot.at && span.ms === undefined)) continue
    const ended = span.ms !== undefined && span.at + span.ms <= at
    if (saved.get(span.name) !== 'success') saved.set(span.name, ended ? (span.error ? 'failed' : 'success') : 'running')
  }
  return [...saved].map(([id, status]) => ({ id, status }))
}

export type Visit = { ticket: string; name: string; robot: number; from: number; to: number }
/** When each guest sat where. */
export function visitsOf(events: readonly Timed[], end: number): Visit[] {
  const visits: Visit[] = []
  for (const { at, event } of events) {
    if (event.type === 'seat') visits.push({ ticket: event.ticket, name: event.name, robot: event.robot, from: at, to: end })
    if (event.type === 'leave') { const open = visits.findLast((v) => v.robot === event.robot); if (open) open.to = at }
  }
  return visits
}
export function darkOf(events: readonly Timed[], end: number): { from: number; to: number }[] {
  const dark: { from: number; to: number }[] = []
  for (const { at, event } of events) {
    if (event.type !== 'power') continue
    if (event.state === 'off') dark.push({ from: at, to: end })
    else if (event.state === 'on' && dark.length) { const last = dark.at(-1)!; last.to = Math.min(last.to, at) }
  }
  return dark
}

/** Finds a step in the player's code by its id. */
export function stepSpot(id: string, code: Record<string, string>): Spot | undefined {
  for (const [file, text] of Object.entries(code)) {
    const rows = text.split('\n')
    const line = rows.findIndex((row) => /\bid:/.test(row) && ["'", '"', '`'].some((q) => row.includes(q + id + q)))
    if (line >= 0) return { file, line: line + 1, column: rows[line]!.indexOf(id) + 1 }
  }
}

export type Mistake = { at: number; ticket: string; guest: string; what: string; step?: string; spot?: Spot }
/** The first moment something went wrong that the code could have prevented. */
export function firstMistake(recording: Pick<Recording, 'events' | 'spans' | 'code' | 'ms' | 'report'>): Mistake | null {
  const visits = visitsOf(recording.events, recording.ms)
  const badRows = new Map(recording.report.rows?.filter((r: Row) => !r.good).map((r) => [r.ticket, r]))
  for (const { at, event } of recording.events) {
    const wrong = (event.type === 'use' && event.kind === 'again') || (event.type === 'leave' && !event.happy)
    if (!wrong) continue
    const visit = visits.findLast((v) => v.robot === event.robot && v.from <= at)
    if (!visit) continue
    const step = recording.spans.filter((s) => s.ticket === visit.ticket && s.kind === 'step' && s.at <= at).sort((a, b) => a.at - b.at).at(-1)
    return {
      at, ticket: visit.ticket, guest: visit.name, step: step?.name, spot: step && stepSpot(step.name, recording.code),
      what: event.type === 'use' ? `"${event.tool}" ran again for ${visit.name}` : `${visit.name[0]!.toUpperCase()}${visit.name.slice(1)} left unhappy${badRows.get(visit.ticket) ? `: ${badRows.get(visit.ticket)!.result.toLowerCase()}` : ''}`,
    }
  }
  return null
}
