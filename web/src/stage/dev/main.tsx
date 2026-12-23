/** A workbench for the stage: any show, any moment, any size. Not part of the game. */
import '@fontsource/lilita-one'
import '@fontsource-variable/nunito'
import '../../ui/base.css'
import { StrictMode, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { PlaceId, Timed } from '../../../../shared/types.ts'
import { createSound } from '../../sound/sound.ts'
import { EventList } from '../EventList.tsx'
import { ReplayFeed } from '../../lib/replay.ts'
import { Stage } from '../Stage.tsx'
import { shows } from './shows.ts'

const query = new URLSearchParams(location.search)
const sound = createSound({ on: false })

function Bench() {
  const [name, setName] = useState(query.get('show') ?? 'calm')
  const [loaded, setLoaded] = useState<Timed[] | null>(null)
  const [now, setNow] = useState(0)
  const [quality, setQuality] = useState((query.get('quality') ?? 'auto') as 'auto' | 'high' | 'low')
  const [less, setLess] = useState(query.has('less'))
  const [list, setList] = useState(query.has('list'))
  const [on, setOn] = useState(false)
  const wearing = useMemo(() => Object.fromEntries((query.get('wear') ?? '').split(',').filter(Boolean).map((pair) => pair.split(':'))) as Record<string, string>, [])
  const bare = query.has('bare')
  const place = (query.get('place') ?? 'kitchen') as PlaceId
  const events = name === 'file' ? loaded : shows[name]
  const feed = useMemo(() => {
    if (!events) return null
    const made = new ReplayFeed(events, (events.at(-1)?.at ?? 0) + 4000)
    if (query.has('t')) made.seek(Number(query.get('t'))); else made.play(1)
    return made
  }, [events])
  useEffect(() => { Object.assign(window, { feed, load: (next: Timed[]) => { setLoaded(next); setName('file') } }) }, [feed])
  useEffect(() => {
    let last = feed?.now() ?? 0
    const timer = setInterval(() => {
      const at = feed?.now() ?? 0
      setNow(at)
      if (feed && at > last && at - last < 500) for (const timed of feed.events) if (timed.at > last && timed.at <= at) sound.playEvent(timed.event)
      last = at
    }, 50)
    return () => clearInterval(timer)
  }, [feed])
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateRows: 'minmax(0, 1fr) auto' }}>
      {list ? <EventList feed={feed} /> : <Stage place={place} feed={feed} quality={quality} lessMotion={less} day={query.has('day') ? Number(query.get('day')) : undefined} wearing={wearing} />}
      {!bare && <div className="row panel" style={{ padding: 10, borderRadius: 0 }}>
        <select value={name} onChange={(e) => setName(e.target.value)}>{['none', ...Object.keys(shows), 'file'].map((n) => <option key={n}>{n}</option>)}</select>
        <button className="button small" onClick={() => feed?.play(feed.speed ? 0 : 1)}>Play or pause</button>
        <input type="range" min={0} max={feed?.length ?? 1} value={now} onChange={(e) => { feed?.play(0); feed?.seek(Number(e.target.value)) }} style={{ flex: 1 }} aria-label="Moment" />
        <code>{(now / 1000).toFixed(2)}</code>
        {[0.25, 1, 2].map((s) => <button key={s} className="button small quiet" onClick={() => feed?.play(s)}>{s}x</button>)}
        <select value={quality} onChange={(e) => setQuality(e.target.value as 'auto')}>{['auto', 'high', 'low'].map((q) => <option key={q}>{q}</option>)}</select>
        <label><input type="checkbox" checked={less} onChange={(e) => setLess(e.target.checked)} /> less motion</label>
        <label><input type="checkbox" checked={list} onChange={(e) => setList(e.target.checked)} /> list</label>
        <button className="button small" onClick={() => { sound.wake(); sound.setOn(!on); setOn(!on) }}>Sound {on ? 'on' : 'off'}</button>
      </div>}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><Bench /></StrictMode>)
