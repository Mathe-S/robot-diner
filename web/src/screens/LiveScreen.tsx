import { useEffect, useState } from 'react'
import { stepsOf } from '../../../shared/recording.ts'
import type { DayInfo, DinerEvent, PlaceId, Timed } from '../../../shared/types.ts'
import { api } from '../lib/api.ts'
import { onLive, useLive } from '../lib/live.ts'
import { go } from '../lib/router.ts'
import { loadGame } from '../state.ts'
import { Link } from '../ui/Link.tsx'
import { Logs, namesOf } from '../ui/Logs.tsx'
import { Robot, ROBOT_NAMES, STATIONS } from '../ui/Robot.tsx'
import { useFeedSound } from '../ui/sound.ts'
import { StageView } from '../ui/Stage.tsx'
import { doing } from '../stage/labels.ts'
import { TopBar } from '../ui/TopBar.tsx'

/** The big moments in words, for everyone who can't watch the scene. */
function caption(event: DinerEvent, before: readonly Timed[], place: PlaceId): string | null {
  // The first "on" is only the opening of the day.
  if (event.type === 'power' && event.state === 'on' && !before.some((e) => e.event.type === 'power' && e.event.state === 'off')) return null
  if (event.type === 'power') return { warn: 'The lights flicker.', off: 'The power is out. The kitchen process is dead.', on: 'The power is back. A new kitchen starts.' }[event.state]
  if (event.type === 'use' && event.kind === 'again') return `${ROBOT_NAMES[STATIONS[event.robot]!]} does it again: ${doing(event.tool).toLowerCase()}.`
  if (event.type === 'leave' && !event.happy) return place === 'office' ? `${ROBOT_NAMES[STATIONS[event.robot]!]}'s case went wrong.` : `${ROBOT_NAMES[STATIONS[event.robot]!]}'s guest leaves unhappy.`
  return null
}

export function LiveScreen({ day }: { day: DayInfo }) {
  const run = useLive((s) => (s.run?.mode === 'day' ? s.run : null))
  const connected = useLive((s) => s.connected)
  const [text, setText] = useState('')
  const [idle, setIdle] = useState(false)
  const [showLogs, setShowLogs] = useState(false)
  useFeedSound(run?.feed ?? null, day.place, day.id)
  useEffect(() => onLive((live) => { if ('event' in live) { const words = caption(live.event, useLive.getState().run?.feed.events ?? [], day.place); if (words) setText(words) } }), [day.place])
  useEffect(() => { if (run) return setIdle(false); const wait = setTimeout(() => setIdle(true), 1500); return () => clearTimeout(wait) }, [run])

  const report = run?.report, id = run?.id
  useEffect(() => {
    if (!report || !id) return
    const wait = setTimeout(async () => { await loadGame(); go({ screen: 'receipt', day: day.id, run: id }, true) }, 1600)
    return () => clearTimeout(wait)
  }, [report, id, day.id])

  const events = run?.feed.events ?? []
  const guests = events.find(({ event }) => event.type === 'open')?.event
  const left = events.filter(({ event }) => event.type === 'leave').length
  return (
    <div className="live">
      <TopBar title={<span>Day {day.id}: {day.title}</span>}>
        {guests?.type === 'open' && <span className="soft"><b>{left}</b> of {guests.guests} {day.place === 'office' ? 'cases' : 'guests'} done</span>}
        <div className="segments small" role="group" aria-label="Speed">{[1, 2].map((s) => <button key={s} aria-pressed={run?.speed === s} onClick={() => void api.speed(s)}>{s}x</button>)}</div>
        <button className="button small" aria-expanded={showLogs} aria-controls="live-logs" onClick={() => setShowLogs(!showLogs)}>Logs{run?.logs.length ? ` (${run.logs.length})` : ''}</button>
        <button className="button small" onClick={() => void api.stop()}>Close early</button>
      </TopBar>
      <StageView place={day.place} day={day.id} feed={run?.feed ?? null} />
      <aside className="live-logs panel" id="live-logs" aria-label="Logs from your code" hidden={!showLogs}>
        {run?.logs.length ? <Logs logs={run.logs} names={namesOf(events)} /> : <p className="soft">Your code has printed nothing today. What you print with <code>console.log</code> shows up here.</p>}
      </aside>
      <p className="live-caption" role="status">{connected ? text : 'The connection dropped. Trying again.'}</p>
      {idle && !run ? (
        <div className="hand-card panel"><h1>The diner is closed</h1><p>No day is running right now.</p><Link to={{ screen: 'workshop', day: day.id }} className="button main">Back to the workshop</Link></div>
      ) : (
        <div className="lanes">
          {STATIONS.map((robot, i) => {
            const seat = events.findLast(({ event }) => event.type === 'seat' && event.robot === i)?.event
            const steps = run && seat?.type === 'seat' ? stepsOf(seat.ticket, run.spans, events) : []
            return (
              <div className="lane panel" key={robot}>
                <div className="lane-name"><Robot id={robot} size={30} /><b>{ROBOT_NAMES[robot]}</b><span className="soft">{seat?.type === 'seat' ? seat.name : ''}</span></div>
                <ol className="chips">{steps.map((s) => <li key={s.span.id} className={s.attempt > 1 ? `${s.state} again` : s.state}>{s.span.name}</li>)}</ol>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
