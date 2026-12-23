import { useEffect } from 'react'
import { starsOf } from '../../../shared/progress.ts'
import type { DayInfo } from '../../../shared/types.ts'
import { useGame } from '../state.ts'
import { GAMES } from '../play/games/index.ts'
import { Link } from '../ui/Link.tsx'
import { Robot, ROBOT_NAMES } from '../ui/Robot.tsx'
import { Star } from '../ui/Stars.tsx'
import { TopBar } from '../ui/TopBar.tsx'

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']

export function PaperScreen({ day }: { day: DayInfo }) {
  // The editor is big. Fetch it while the player reads.
  useEffect(() => { void import('../editor/CodeEditor.tsx').then((m) => m.preloadEditor()).catch(() => {}) }, [])
  const { briefing } = day
  const stars = starsOf(useGame((s) => s.save), day.id)
  const hand = !!day.hand && !!GAMES[day.id]
  return (
    <div className="paper-screen">
      <TopBar back={{ to: { screen: 'map' }, label: 'Town' }} title={<span>Day {day.id}</span>} />
      <main>
        <article className="newspaper">
          <header className="masthead">
            <span>Day {day.id}</span><p>The Daily Spoon</p><span>{WEEKDAYS[(day.id - 1) % 5]}</span>
          </header>
          <div className="lead">
            <div>
              <h1>{briefing.headline}</h1>
              <p className="story">{briefing.story}</p>
            </div>
            <aside className="idea"><h2>New today</h2><p className="idea-topic">{day.topic}</p><p>{briefing.idea}</p></aside>
          </div>
          <div className="columns">
            <section><h2>What to expect</h2><ul>{briefing.expect.map((t) => <li key={t}>{t}</li>)}</ul></section>
            <section><h2>Trouble ahead</h2><ul>{briefing.trouble.map((t) => <li key={t}>{t}</li>)}</ul></section>
            <section><h2>What we don't know</h2><p>{briefing.untold}</p></section>
          </div>
          <div className="columns last">
            <section className="goals"><h2>Three stars to win</h2>
              <ol>{briefing.goals.map((g, i) => <li key={g.name}><Star on={stars[i]!} size={22} /><div><b>{g.name}</b><p>{g.text}</p></div></li>)}</ol>
            </section>
            <section><h2>On duty</h2><ul className="duty">{briefing.onDuty.map((id) => <li key={id}><Robot id={id} size={44} /><span>{ROBOT_NAMES[id]}</span></li>)}</ul></section>
          </div>
        </article>
        <nav className="paper-next" aria-label="Start the day">
          {hand && <Link to={{ screen: 'hand', day: day.id }} className="button main">Try it by hand first</Link>}
          <Link to={{ screen: 'workshop', day: day.id }} className={hand ? 'button' : 'button main'}>{hand ? 'Skip to the workshop' : 'Go to the workshop'}</Link>
        </nav>
      </main>
    </div>
  )
}
