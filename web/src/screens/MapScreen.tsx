import { countStars, isOpen, starsOf } from '../../../shared/progress.ts'
import type { DayInfo, Stars as StarsValue } from '../../../shared/types.ts'
import { DAYS, WEEKS } from '../lib/campaign.ts'
import { useGame } from '../state.ts'
import { Link } from '../ui/Link.tsx'
import { TopBar } from '../ui/TopBar.tsx'

const WALLS = ['#c9654d', '#4b93a6', '#c99a3d', '#7a6bb0', '#5f9a78']

/** One building per day. Its three windows are the three stars. */
function House({ n, stars, open, boss }: { n: number; stars: StarsValue | null; open: boolean; boss: boolean }) {
  const wall = open ? WALLS[(n - 1) % WALLS.length]! : '#4a4670'
  const top = boss ? 20 : 24 + ((n * 7) % 3) * 5
  return (
    <svg className="house" viewBox="0 0 120 130" aria-hidden="true">
      {boss ? <path d={`M14 ${top + 22}h92v${108 - top}H14z`} fill={wall} /> : <rect x="18" y={top + 14} width="84" height={116 - top} fill={wall} />}
      {boss
        ? <><path d={`M8 ${top + 24} 60 ${top}l52 24z`} fill="#33305c" /><path d={`M60 ${top}V2`} stroke="#33305c" strokeWidth="3" /><path d="M61 2l18 5-18 6z" fill={open ? '#ffc561' : '#6a659a'} /></>
        : n % 2 ? <path d={`M12 ${top + 16} 60 ${top - 14}l48 30z`} fill="#33305c" /> : <><rect x="13" y={top + 8} width="94" height="9" rx="2" fill="#33305c" /><rect x="78" y={top - 10} width="11" height="19" fill="#33305c" /></>}
      {[0, 1, 2].map((i) => {
        const lit = stars?.[i] ?? false
        return <g key={i}><rect x={27 + i * 24} y={top + 27} width="17" height="21" rx="3" fill={lit ? '#ffd98a' : '#241f45'} />{lit && <rect x={24 + i * 24} y={top + 24} width="23" height="27" rx="5" fill="#ffc561" opacity=".25" />}<path d={`M${35.5 + i * 24} ${top + 27}v21M${27 + i * 24} ${top + 37}h17`} stroke={wall} strokeWidth="2" /></g>
      })}
      <path d={`M24 86h72l5 12H19z`} fill={open ? '#fbf1df' : '#6a659a'} /><path d="M36 86l-3 12h12l1-12zM58 86l-1 12h12l-1-12zM80 86l3 12h12l-5-12z" fill={wall} opacity=".75" />
      <rect x="50" y="101" width="20" height="29" rx="2" fill="#241f45" /><circle cx="66" cy="116" r="1.600" fill="#ffc561" />
      <rect x="25" y="103" width="18" height="16" rx="2" fill={open ? '#ffe2a6' : '#241f45'} opacity={open ? 0.85 : 1} /><rect x="77" y="103" width="18" height="16" rx="2" fill={open ? '#ffe2a6' : '#241f45'} opacity={open ? 0.85 : 1} />
    </svg>
  )
}

function DayTile({ id, day }: { id: number; day?: DayInfo }) {
  const save = useGame((s) => s.save)
  const open = !!day && isOpen(save, day, DAYS)
  const stars = day ? starsOf(save, day.id) : null
  const inside = <><House n={id} stars={stars} open={open} boss={day?.boss ?? (id === 10 || id === 15 || id === 20)} /><span className="tile-text"><b>Day {id}</b><span>{day?.title ?? 'Being built'}</span></span></>
  if (!open) return <div className="tile closed">{inside}<span className="visually-hidden">{day ? 'Not open yet' : 'This day does not exist yet'}</span></div>
  return <Link to={{ screen: 'paper', day: day.id }} className="tile" aria-label={`Day ${id}: ${day.title}. ${countStars(stars!)} of 3 stars.`}>{inside}</Link>
}

export function MapScreen() {
  const save = useGame((s) => s.save)
  // New days first, missing stars later.
  const wants = (stars: number) => DAYS.find((d) => isOpen(save, d, DAYS) && countStars(starsOf(save, d.id)) < stars)
  const next = wants(2) ?? wants(3) ?? DAYS[0]!
  const total = DAYS.reduce((sum, d) => sum + countStars(starsOf(save, d.id)), 0)
  return (
    <div className="map">
      <TopBar title={<h1 className="logo">Robot Diner</h1>}><span className="soft">{total} of {DAYS.length * 3} stars</span><Link to={{ screen: 'book' }} className="button small">Recipe book</Link><Link to={{ screen: 'shop' }} className="button small">Shop</Link></TopBar>
      <main>
        <section className="map-next panel">
          <div>
            <p className="soft">{total ? 'Next on your list' : 'Your first day'}</p>
            <h2>Day {next.id}: {next.title}</h2>
            <p>{next.briefing.idea}</p>
          </div>
          <Link to={{ screen: 'paper', day: next.id }} className="button main">Read the morning paper</Link>
        </section>
        {WEEKS.map(({ week, place, name, teaches }) => {
          const first = (week - 1) * 5 + 1
          return (
            <section key={week} className={`street ${place}`} aria-labelledby={`week-${week}`}>
              <header><h2 id={`week-${week}`}>{name}</h2><p>Week {week}. {teaches}.</p></header>
              <div className="houses">{[0, 1, 2, 3, 4].map((i) => <DayTile key={i} id={first + i} day={DAYS.find((d) => d.id === first + i)} />)}</div>
            </section>
          )
        })}
      </main>
    </div>
  )
}
