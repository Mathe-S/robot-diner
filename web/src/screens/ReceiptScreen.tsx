import { useEffect, useMemo, useState } from 'react'
import { countStars, isOpen } from '../../../shared/progress.ts'
import { firstMistake } from '../../../shared/recording.ts'
import type { DayInfo, Spot, Work } from '../../../shared/types.ts'
import { api } from '../lib/api.ts'
import { DAYS } from '../lib/campaign.ts'
import { go } from '../lib/router.ts'
import { useGame } from '../state.ts'
import { Link } from '../ui/Link.tsx'
import { Logs, namesOf } from '../ui/Logs.tsx'
import { sound } from '../ui/sound.ts'
import { Star } from '../ui/Stars.tsx'
import { TopBar } from '../ui/TopBar.tsx'
import { useRecording } from './useRecording.ts'

const MARKS: Record<Work['kind'], string> = { ok: '', again: 'again', bad: 'failed', safe: 'harmless repeat' }

function CardButton({ day, run }: { day: number; run: string }) {
  const [saved, setSaved] = useState(false)
  return (
    <div className="row">
      <Link to={{ screen: 'book' }} className="button">Open the recipe book</Link>
      <button className="button quiet" onClick={() => void api.card(day, run).then(() => setSaved(true))}>{saved ? 'This code is on the card' : 'Put this code on the card'}</button>
    </div>
  )
}

export function ReceiptScreen({ day, run }: { day: DayInfo; run: string }) {
  const { recording, error } = useRecording(run)
  const save = useGame((s) => s.save)
  const mistake = useMemo(() => recording && firstMistake(recording), [recording])
  const tokens = useMemo(() => (recording?.model ? recording.spans.reduce((sum, s) => ({ in: sum.in + (s.tokens?.in ?? 0), out: sum.out + (s.tokens?.out ?? 0) }), { in: 0, out: 0 }) : null), [recording])
  useEffect(() => {
    const timers = recording?.report.goals?.flatMap((won, i) => (won ? [setTimeout(() => sound.star(i), 300 + i * 350)] : []))
    return () => timers?.forEach(clearTimeout)
  }, [recording])
  const next = DAYS.find((d) => d.id === day.id + 1)
  const toCode = (spot: Spot) => { useGame.setState({ pending: { day: day.id, spot } }); go({ screen: 'workshop', day: day.id }) }
  if (!recording) return <><TopBar back={{ to: { screen: 'map' }, label: 'Town' }} title="Receipt" /><p className="center soft">{error ?? 'Printing the receipt'}</p></>

  const { report, earned } = recording
  const goals = report.goals
  const won = goals ? countStars(goals) : 0
  return (
    <div className="receipt-screen">
      <TopBar back={{ to: { screen: 'map' }, label: 'Town' }} title={<span>Day {day.id}: {day.title}</span>} />
      <main>
        <section className="receipt" aria-label="Receipt">
          <header><h2>Robot Diner</h2><p>Day {day.id}, {new Date(recording.date).toLocaleString(undefined, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</p></header>
          {report.rows ? (
            <table>
              <thead className="visually-hidden"><tr><th>Guest</th><th>Work</th><th>Result</th></tr></thead>
              <tbody>{report.rows.map((row) => (
                <tr key={row.ticket}>
                  <th scope="row">{row.name}</th>
                  <td>{row.work.map((w, i) => <span key={i} className={`work ${w.cut ? 'cut' : w.kind}`} title={w.cut ? 'Cut off by the dark' : MARKS[w.kind]}>{w.label}{w.kind !== 'ok' && !w.cut && <small> {MARKS[w.kind]}</small>}</span>)}</td>
                  <td className={row.good ? 'fine' : 'wrong'}>{row.result}</td>
                </tr>
              ))}</tbody>
            </table>
          ) : <p className="receipt-empty">The day ended before anyone could pay.</p>}
          <footer>{earned && earned.coins > 0 ? `${earned.stars} new ${earned.stars === 1 ? 'star' : 'stars'}, ${earned.coins} coins` : 'Thank you, come again'}</footer>
        </section>

        <div className="receipt-side">
          <h1>{report.broken ? 'The diner closed early' : won === 3 ? 'A perfect day' : won ? 'Getting there' : 'A rough day'}</h1>
          {report.broken && <div className="alert"><p>{report.broken}</p>{report.at && <button className="button small" onClick={() => toCode(report.at!)}>Show the line</button>}</div>}
          {report.broken && !!recording.logs?.length && <section><h3>What your code printed</h3><Logs logs={recording.logs} names={namesOf(recording.events)} onSpot={toCode} /></section>}
          {goals && <ol className="goal-list big">{day.briefing.goals.map((g, i) => <li key={g.name} className={goals[i] ? 'won' : ''}><Star on={goals[i]!} size={34} /><div><b>{g.name}</b><p className="soft">{g.text}</p></div></li>)}</ol>}
          {tokens && <p className="soft">{recording.model} read {tokens.in.toLocaleString()} tokens and wrote {tokens.out.toLocaleString()}. Days with a real model don't change your stars.</p>}
          {report.verdict && <p className="verdict">{report.verdict}</p>}
          {mistake && won < 3 && !report.broken && (
            <section className="mistake panel">
              <h3>Where it first went wrong</h3>
              <p>{mistake.what}.</p>
              <div className="row">
                <Link to={{ screen: 'replay', day: day.id, run }} className="button main">Watch that moment</Link>
                {mistake.spot && <button className="button" onClick={() => toCode(mistake.spot!)}>Open {mistake.spot.file}, line {mistake.spot.line}</button>}
              </div>
            </section>
          )}
          {report.exhibit && (
            <section className="exhibit panel"><h3>{report.exhibit.title}</h3><p>{report.exhibit.text}</p>
              <ul className="chips">{report.exhibit.chips.map((c) => <li key={c.text} className={c.good ? 'success' : 'running'}>{c.text}</li>)}</ul>
              {report.exhibit.after && <p>{report.exhibit.after}</p>}
            </section>
          )}
          {won === 3 && (
            <section className="customer panel">
              <h3>Now a customer calls</h3>
              <blockquote>{day.lesson.customer.question}</blockquote>
              <p className="soft">Answer out loud first.</p>
              <details><summary>One good answer</summary><p>{day.lesson.customer.answer}</p></details>
              <p><b>Try this too:</b> {day.lesson.experiment}</p>
              <CardButton day={day.id} run={run} />
            </section>
          )}
          <nav className="row" aria-label="What next">
            {won >= 2 && next && isOpen(save, next, DAYS) && <Link to={{ screen: 'paper', day: next.id }} className={won === 3 ? 'button main' : 'button'}>Day {next.id}: {next.title}</Link>}
            <Link to={{ screen: 'workshop', day: day.id }} className={won === 3 || mistake ? 'button' : 'button main'}>Back to the workshop</Link>
            {report.rows && (won === 3 || !mistake) && <Link to={{ screen: 'replay', day: day.id, run }} className="button">Watch the replay</Link>}
          </nav>
        </div>
      </main>
    </div>
  )
}
