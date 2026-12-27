import { useEffect, useMemo, useState } from 'react'
import { darkOf, endOf, firstMistake, savedAt, stepsOf, visitsOf } from '../../../shared/recording.ts'
import type { DayInfo, Recording, Spot } from '../../../shared/types.ts'
import { ReplayFeed } from '../lib/replay.ts'
import { go } from '../lib/router.ts'
import { useGame } from '../state.ts'
import { Logs } from '../ui/Logs.tsx'
import { Robot, ROBOT_NAMES, STATIONS } from '../ui/Robot.tsx'
import { StageView } from '../ui/Stage.tsx'
import { useFeedSound } from '../ui/sound.ts'
import { Steps, seconds } from '../ui/Steps.tsx'
import { TopBar } from '../ui/TopBar.tsx'
import { useRecording } from './useRecording.ts'

/** The feed's moment, often enough for a moving line and rarely enough for React. */
function useMoment(feed: ReplayFeed) {
  const [now, setNow] = useState(feed.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(feed.now()), 80)
    return () => clearInterval(timer)
  }, [feed])
  return [now, (at: number) => { feed.seek(at); setNow(feed.now()) }] as const
}

export function ReplayScreen({ day, run }: { day: DayInfo; run: string }) {
  const { recording, error } = useRecording(run)
  if (!recording) return <><TopBar back={{ to: { screen: 'receipt', day: day.id, run }, label: 'Receipt' }} title="Replay" /><p className="center soft">{error ?? 'Rewinding the day'}</p></>
  return <Replay day={day} recording={recording} />
}

function Replay({ day, recording }: { day: DayInfo; recording: Recording }) {
  const { events, spans, ms } = recording
  const feed = useMemo(() => new ReplayFeed(events, ms), [events, ms])
  const mistake = useMemo(() => firstMistake(recording), [recording])
  const visits = useMemo(() => visitsOf(events, ms), [events, ms])
  const dark = useMemo(() => darkOf(events, ms), [events, ms])
  const [now, seek] = useMoment(feed)
  const [speed, setSpeed] = useState(0)
  const [picked, setPicked] = useState(mistake?.ticket ?? visits[0]?.ticket ?? '')
  useEffect(() => { if (mistake) seek(Math.max(0, mistake.at - 1500)) }, [mistake])
  useEffect(() => { if (speed && now >= ms) setSpeed(0) }, [now, ms, speed])
  const play = (value: number) => { feed.play(value); setSpeed(value) }

  useFeedSound(speed ? feed : null, day.place, day.id)

  const visit = visits.find((v) => v.ticket === picked)
  const steps = stepsOf(picked, spans, events).filter((s) => s.span.at <= now).map((s) => {
    // Show what was known at this moment, not what happened later.
    const end = endOf(s.span, events)
    return end !== null && end > now ? { ...s, state: 'running' as const, span: { ...s.span, ms: undefined, output: undefined, error: undefined }, uses: s.uses.filter((u) => u.at <= now) } : s
  })
  const saved = savedAt(picked, now, recording)
  // What the kitchen printed while it started belongs to nobody, so everybody sees it.
  const logs = recording.logs?.filter((l) => l.at <= now && (!l.ticket || l.ticket === picked)) ?? []
  const toCode = (spot: Spot) => { useGame.setState({ pending: { day: day.id, spot } }); go({ screen: 'workshop', day: day.id }) }
  const left = (at: number) => `${(at / ms) * 100}%`
  return (
    <div className="replay">
      <TopBar back={{ to: { screen: 'receipt', day: day.id, run: recording.id }, label: 'Receipt' }} title={<span>Replay of day {day.id}</span>}>
        {mistake && <button className="button small" onClick={() => { play(0); setPicked(mistake.ticket); seek(mistake.at) }}>Go to the first mistake</button>}
      </TopBar>
      <div className="replay-body">
        <div className="replay-main">
          <StageView place={day.place} day={day.id} feed={feed} />
          <div className="player panel">
            <div className="row">
              <button className="button main small play" onClick={() => play(speed ? 0 : 1)}>{speed ? 'Pause' : 'Play'}</button>
              <div className="segments small" role="group" aria-label="Speed">{[0.5, 1, 2, 4].map((s) => <button key={s} aria-pressed={speed === s} onClick={() => play(s)}>{s}x</button>)}</div>
              <span className="time">{seconds(now)} <span className="soft">of {seconds(ms)}</span></span>
            </div>
            <div className="timeline">
              <div className="tracks">
                {dark.map((d) => <i key={d.from} className="dark" style={{ left: left(d.from), width: left(Math.max(d.to - d.from, 200)) }} title="Power cut" />)}
                {mistake && <i className="flag" style={{ left: left(mistake.at) }} title="First mistake" />}
                {STATIONS.map((robot, i) => (
                  <div className="track" key={robot}>
                    {visits.filter((v) => v.robot === i).map((v) => (
                      <button key={v.ticket} className={v.ticket === picked ? 'visit picked' : 'visit'} style={{ left: left(v.from), width: `calc(${left(v.to - v.from)} - 3px)` }} aria-pressed={v.ticket === picked}
                        aria-label={`${ROBOT_NAMES[robot]}, ${v.name}, from ${seconds(v.from)}`} onClick={() => { setPicked(v.ticket); if (now < v.from || now > v.to) seek(v.from) }}>
                        <span>{v.name}</span>
                        {stepsOf(v.ticket, spans, events).map((s) => { const end = endOf(s.span, events) ?? v.to; return <i key={s.span.id} className={s.attempt > 1 ? `${s.state} again` : s.state} style={{ left: `${((s.span.at - v.from) / (v.to - v.from)) * 100}%`, width: `${(Math.max(0, end - s.span.at) / (v.to - v.from)) * 100}%` }} /> })}
                      </button>
                    ))}
                  </div>
                ))}
                <i className="needle" style={{ left: left(now) }} />
              </div>
              <div className="track-names" aria-hidden="true">{STATIONS.map((id) => <Robot key={id} id={id} size={28} />)}</div>
              <input type="range" min={0} max={ms} step={100} value={now} onChange={(e) => seek(Number(e.target.value))} aria-label="Moment of the day" aria-valuetext={seconds(now)} />
            </div>
          </div>
        </div>
        <aside className="replay-side panel" aria-label="Order details">
          {visit && <>
            <h2>{visit.name}</h2>
            <p className="soft">{ROBOT_NAMES[STATIONS[visit.robot]!]}'s guest, {seconds(visit.from)} to {seconds(visit.to)}</p>
            <h3>Steps so far</h3>
            {steps.length ? <Steps steps={steps} /> : <p className="soft">Nothing has started yet at this moment.</p>}
            {!!recording.logs?.length && <><h3>Logs</h3>{logs.length ? <Logs logs={logs} onSpot={toCode} /> : <p className="soft">Nothing printed for this guest at this moment.</p>}</>}
            {day.exports[0].kind === 'workflow' && <><h3>What Mastra has saved</h3>
              {saved.length ? <ul className="chips">{saved.map((s) => <li key={s.id} className={s.status === 'success' ? 'success' : s.status === 'failed' ? 'failed' : 'running'}>{s.id}: {s.status}</li>)}</ul> : <p className="soft">Nothing yet.</p>}
              <p className="soft">After a crash, only steps marked success are safe.</p></>}
            {mistake?.ticket === picked && mistake.spot && <button className="button" onClick={() => toCode(mistake.spot!)}>Open {mistake.spot.file}, line {mistake.spot.line}</button>}
          </>}
        </aside>
      </div>
    </div>
  )
}
