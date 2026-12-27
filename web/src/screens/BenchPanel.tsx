import { useCallback, useEffect, useState } from 'react'
import { stepsOf } from '../../../shared/recording.ts'
import type { CheckResult, DayInfo, Failure, Spot } from '../../../shared/types.ts'
import { api } from '../lib/api.ts'
import { useLive } from '../lib/live.ts'
import { useFeedSound } from '../ui/sound.ts'
import { StageView } from '../ui/Stage.tsx'
import { Logs } from '../ui/Logs.tsx'
import { Steps } from '../ui/Steps.tsx'

export type BenchProps = {
  day: DayInfo
  /** Saves first and shows mistakes in the editor. Resolves to false when nothing could start. */
  start: (run: () => Promise<unknown>) => Promise<boolean>
  onSpot: (spot: Spot) => void
  /** Changes when the shortcut asks for a run. */
  request: number
}

export function BenchPanel({ day, start, onSpot, request }: BenchProps) {
  const { guests, trouble } = day.bench
  const [guest, setGuest] = useState(guests[0]!.id)
  const [chosen, setChosen] = useState<string[]>([])
  const [fast, setFast] = useState(false)
  const [busy, setBusy] = useState<'run' | 'checks' | null>(null)
  const [checks, setChecks] = useState<CheckResult[] | null>(null)
  const [failures, setFailures] = useState<Failure[]>([])
  const run = useLive((s) => (s.run?.mode === 'bench' ? s.run : null))
  const running = !!run && !run.report
  useFeedSound(run?.feed ?? null, day.place, day.id)

  useEffect(() => { void api.failures(day.id).then((r) => setFailures(r.failures)).catch(() => {}) }, [day.id])

  const launch = useCallback(async (stepping: boolean, failure?: string) => {
    setBusy('run')
    await start(() => api.bench(day.id, { guest, trouble: chosen, failure, speed: fast ? 4 : 1, stepping }))
    setBusy(null)
  }, [start, day.id, guest, chosen, fast])
  useEffect(() => { if (request) void launch(false) }, [request])

  const seat = run?.feed.events.find(({ event }) => event.type === 'seat')?.event
  const steps = run && seat?.type === 'seat' ? stepsOf(seat.ticket, run.spans, run.feed.events) : []
  const row = run?.report?.rows?.[0]
  return (
    <div className="bench">
      <div className="bench-stage"><StageView place={day.place} day={day.id} feed={run?.feed ?? null} /></div>

      <section aria-labelledby="bench-setup">
        <h3 id="bench-setup" className="visually-hidden">Set up a test</h3>
        <fieldset className="choice"><legend>Guest</legend>
          <div className="picks">{guests.map((g) => <label key={g.id}><input type="radio" name="guest" checked={guest === g.id} onChange={() => setGuest(g.id)} /><span>{g.name}{g.says && <small>{g.says}</small>}</span></label>)}</div>
        </fieldset>
        {trouble.length > 0 && <fieldset className="choice"><legend>Trouble</legend>
          <div className="picks">{trouble.map((t) => <label key={t.id}><input type="checkbox" checked={chosen.includes(t.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, t.id] : chosen.filter((id) => id !== t.id))} /><span>{t.name}<small>{t.text}</small></span></label>)}</div>
        </fieldset>}
        <div className="row bench-buttons">
          {running ? <button className="button" onClick={() => void api.stop()}>Stop the test</button> : <button className="button main" aria-disabled={!!busy || undefined} onClick={() => !busy && void launch(false)}>{busy === 'run' ? 'Checking the code' : 'Run the test'}</button>}
          {!running && <button className="button" aria-disabled={!!busy || undefined} onClick={() => !busy && void launch(true)}>Step by step</button>}
          <label className="toggle"><input type="checkbox" checked={fast} onChange={(e) => { setFast(e.target.checked); if (running) void api.speed(e.target.checked ? 4 : 1) }} /><span>4x speed</span></label>
        </div>
      </section>

      {run?.waiting && (
        <div className="waiting" role="status">
          <div><b>Next: {run.waiting.tool}</b><code>{JSON.stringify(run.waiting.args)}</code></div>
          <button className="button main small" autoFocus onClick={() => void api.next()}>Let it happen</button>
        </div>
      )}
      {run?.report && (
        <div className={`outcome ${row?.good ? 'is-good' : 'is-bad'}`} role="status">
          <b>{run.report.broken ? 'The test stopped' : row?.good ? 'That works' : 'Not yet'}</b>
          <p>{run.report.broken ?? `The guest got: ${row?.result.toLowerCase()}`}</p>
          {run.report.at && <button className="button small" onClick={() => onSpot(run.report!.at!)}>Show the line</button>}
        </div>
      )}
      {run && (
        <section><h3>Logs</h3>
          {run.logs.length ? <Logs logs={run.logs} onSpot={onSpot} /> : <p className="soft">Nothing printed yet. Write <code>console.log(inputData)</code> in a robot's file, and it shows up here.</p>}
        </section>
      )}
      {steps.length > 0 && <section><h3>What happened inside</h3><Steps steps={steps} /></section>}

      <section>
        <div className="section-head"><h3>Your own checks</h3><button className="button small" aria-disabled={!!busy || undefined} onClick={async () => {
          if (busy) return
          setBusy('checks'); setChecks(null)
          await start(async () => { setChecks((await api.checks(day.id)).results) })
          setBusy(null)
        }}>{busy === 'checks' ? 'Running' : 'Run them'}</button></div>
        <p className="soft">Small tests in <code>checks.ts</code>. They show whether your code still works after a change.</p>
        {checks && <ul className="checks" role="status">{checks.length ? checks.map((c) => <li key={c.name} className={c.pass ? 'good' : 'bad'}><b>{c.pass ? 'Passed' : 'Failed'}</b><span>{c.name}{c.message && <small>{c.message}</small>}{c.logs && <pre>{c.logs.join('\n')}</pre>}</span></li>) : <li>There are no checks in checks.ts yet.</li>}</ul>}
      </section>

      {failures.length > 0 && <section><h3>Guests you lost</h3><p className="soft">Bring one back, with the same trouble.</p>
        <ul className="failures">{failures.map((f) => <li key={f.id}><span><b>{f.guest.name}</b><small>{[f.result, ...f.trouble.map((id) => trouble.find((t) => t.id === id)?.name ?? id)].join(', ')}</small></span><button className="button small" onClick={() => !busy && void launch(false, f.id)}>Try again</button></li>)}</ul>
      </section>}
    </div>
  )
}
