/** Follows the day or the test that is running on the server. */
import { create } from 'zustand'
import type { Live, Log, Report, RunMode, Span, Timed } from '../../../shared/types.ts'
import type { Feed } from '../stage/feed.ts'
import { api } from './api.ts'

/** Diner time in the browser: the last known moment, plus what has passed since. */
class LiveFeed implements Feed {
  events: Timed[] = []
  #at = 0
  #speed = 1
  #real = performance.now()
  sync(at: number, speed: number) {
    // Network delays must not make time jump back.
    this.#at = Math.max(at, speed === 0 ? at : this.now())
    this.#speed = speed
    this.#real = performance.now()
  }
  now() { return this.#at + (performance.now() - this.#real) * this.#speed }
}

export type LiveRun = {
  id: string
  mode: RunMode
  feed: Feed
  spans: Span[]
  logs: Log[]
  waiting: { tool: string; args: Record<string, unknown> } | null
  speed: number
  report: Report | null
}
type LiveState = { run: LiveRun | null; connected: boolean }

export const useLive = create<LiveState>(() => ({ run: null, connected: true }))
const listeners = new Set<(live: Live) => void>()
/** For sounds and captions, which care about the event itself. */
export const onLive = (run: (live: Live) => void) => { listeners.add(run); return () => { listeners.delete(run) } }

let feed = new LiveFeed()
function receive(live: Live) {
  let { run } = useLive.getState()
  if (!run || run.id !== live.run) {
    feed = new LiveFeed()
    run = { id: live.run, mode: live.mode, feed, spans: [], logs: [], waiting: null, speed: live.speed, report: null }
  }
  feed.sync(live.at, live.speed)
  const next: LiveRun = { ...run, speed: live.speed || run.speed }
  if ('event' in live) {
    feed.events.push({ at: live.at, event: live.event })
    if (live.event.type === 'over') { next.report = live.event.report; next.waiting = null; feed.sync(live.at, 0) }
  } else if ('span' in live) {
    const known = run.spans.findIndex((s) => s.id === live.span.id)
    next.spans = known < 0 ? [...run.spans, live.span] : run.spans.with(known, live.span)
  } else if ('log' in live) next.logs = [...run.logs, live.log]
  else next.waiting = live.waiting
  useLive.setState({ run: next })
  listeners.forEach((listen) => listen(live))
}

let source: EventSource | null = null
export function connect() {
  if (source) return
  source = new EventSource('/api/events')
  source.onopen = () => useLive.setState({ connected: true })
  // The browser reconnects by itself, and the server then tells the whole story again.
  source.onerror = () => useLive.setState({ connected: false })
  source.addEventListener('hello', async ({ data }) => {
    const { run: running } = JSON.parse(data) as { run: string | null }
    const { run } = useLive.getState()
    if (running) return useLive.setState({ run: null })
    if (!run || run.report) return
    // The run ended while the connection was down. Its recording has the ending.
    const recording = await api.run(run.id).catch(() => null)
    if (recording) {
      useLive.setState({ run: { ...run, logs: recording.logs ?? [] } })
      recording.events.slice(run.feed.events.length).forEach(({ at, event }) => receive({ run: run.id, mode: run.mode, at, speed: 1, event }))
    } else useLive.setState({ run: null })
  })
  source.onmessage = ({ data }) => receive(JSON.parse(data) as Live)
}
