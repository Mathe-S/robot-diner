import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { DayInfo } from '../../../shared/types.ts'
import { api } from '../lib/api.ts'
import { HandGame, KEYS, ROBOTS } from '../play/engine.ts'
import { GAMES } from '../play/games/index.ts'
import { useGame } from '../state.ts'
import { Link } from '../ui/Link.tsx'
import { Robot, STATIONS } from '../ui/Robot.tsx'
import { StageView } from '../ui/Stage.tsx'
import { useFeedSound } from '../ui/sound.ts'
import { TopBar } from '../ui/TopBar.tsx'

export function HandScreen({ day }: { day: DayInfo }) {
  const [round, setRound] = useState(0)
  const [started, setStarted] = useState(false)
  const game = useMemo(() => new HandGame(GAMES[day.id]!), [day.id, round])
  const view = useSyncExternalStore(game.subscribe, game.view)
  const [earned, setEarned] = useState(0)
  const won = view.result?.mistakes === 0
  const end = useRef<HTMLHeadingElement>(null)
  useFeedSound(game, day.place, day.id)

  useEffect(() => {
    if (!started) return
    let last = performance.now(), frame = requestAnimationFrame(function tick(now) {
      game.advance(now - last)
      last = now
      frame = requestAnimationFrame(tick)
    })
    const key = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      KEYS.forEach((row, i) => { const n = row.indexOf(event.key.toLowerCase() as never); if (n >= 0) game.press(i, n) })
    }
    addEventListener('keydown', key)
    return () => { cancelAnimationFrame(frame); removeEventListener('keydown', key) }
  }, [game, started])

  const over = !!view.result
  useEffect(() => {
    if (!over) return
    end.current?.focus()
    void api.hand(day.id, won).then(({ save, coins }) => { useGame.setState({ save }); setEarned(coins) }).catch(() => {})
  }, [over, won, day.id])

  const info = day.hand!
  /** The bubbles over the scene disappear. What a guest wants should not. */
  const wish = (robot: number) => {
    const event = game.events.findLast(({ event: e }) => 'robot' in e && e.robot === robot && (e.type === 'seat' || (e.type === 'say' && e.who === 'guest')))?.event
    return event?.type === 'seat' ? event.says : event?.type === 'say' ? event.text : undefined
  }
  return (
    <div className="hand">
      <TopBar back={{ to: { screen: 'paper', day: day.id }, label: 'Paper' }} title={<span>By hand: {day.title}</span>}>
        {started && !over && <><span className="hand-count"><b>{view.coins}</b> coins</span><span className="hand-count"><b>{view.left}</b> s left</span></>}
        <Link to={{ screen: 'workshop', day: day.id }} className="button small">Skip</Link>
      </TopBar>
      <StageView place={day.place} day={day.id} feed={game} />
      <p className="hand-note" role="status">{started && !over ? view.note || info.rules : ''}</p>
      {started && !over && (
        <div className="lanes">
          {view.lanes.map((lane, i) => (
            <div className="lane panel" key={i}>
              <div className="lane-name"><Robot id={STATIONS[i]!} size={30} /><b>{ROBOTS[i]}</b>{lane.patience !== null && <span className={lane.patience < 0.3 ? 'patience low' : 'patience'} aria-hidden="true"><i style={{ width: `${lane.patience * 100}%` }} /></span>}</div>
              {lane.gone ? <p className="soft">Next guest</p> : <>{wish(i) && <p className="lane-wish">{wish(i)}</p>}{lane.buttons.map((b, n) => (
                <button key={n} className={`button ${b.main ? 'main' : ''} ${b.set ? 'set' : ''}`} aria-disabled={b.off || undefined} aria-keyshortcuts={KEYS[i]![n]} onClick={() => game.press(i, n)}><span>{b.label}</span><kbd>{KEYS[i]![n]!.toUpperCase()}</kbd></button>
              ))}</>}
            </div>
          ))}
        </div>
      )}
      {(!started || view.result) && (
        <div className="hand-card panel">
          {!view.result ? (
            <>
              <h1>You are the robots</h1>
              <p>{info.rules}</p>
              <p className="soft">One minute. Use the buttons, or the keys written on them.</p>
              <div className="row"><button className="button main" autoFocus onClick={() => setStarted(true)}>Start cooking</button></div>
            </>
          ) : (
            <>
              <h1 ref={end} tabIndex={-1}>{won ? 'A clean night' : 'The morning after'}</h1>
              <dl className="facts"><div><dt>Coins</dt><dd>{view.result.coins}</dd></div><div><dt>Guests</dt><dd>{view.result.served}</dd></div><div><dt>{info.badLabel}</dt><dd className={won ? 'good' : 'bad'}>{view.result.mistakes}</dd></div></dl>
              <p>{won ? info.morning.good : info.morning.bad}</p>
              {earned > 0 && <p className="good">You keep {earned} coins for the shop.</p>}
              <div className="row">
                <Link to={{ screen: 'workshop', day: day.id }} className="button main">Write the robots' code</Link>
                <button className="button" onClick={() => { setRound(round + 1); setEarned(0) }}>Play again</button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
