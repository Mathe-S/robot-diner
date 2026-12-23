import { useEffect, useRef, useState } from 'react'
import { describe } from './describe.ts'
import type { Feed } from './feed.ts'
import './stage.css'

export type EventListProps = {
  feed: Feed | null
  /** Said above the list, for example why there is no picture. */
  note?: string
}

const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

/** The day as a list of sentences: for computers without 3D, and for anyone who likes to read. */
export function EventList({ feed, note }: EventListProps) {
  const [now, setNow] = useState(() => feed?.now() ?? 0)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!feed) return
    const tick = () => setNow(feed.now())
    tick()
    const timer = setInterval(tick, 200)
    return () => clearInterval(timer)
  }, [feed])
  const lines = feed ? describe(feed.events, now) : []
  const count = lines.length
  useEffect(() => {
    const element = box.current
    // Stay at the newest line, unless the reader scrolled up.
    if (element && element.scrollHeight - element.scrollTop - element.clientHeight < 160) element.scrollTop = element.scrollHeight
  }, [count])
  return (
    <div className="event-list" ref={box} tabIndex={0} role="region" aria-label="What happens in the diner">
      <h3>What happens</h3>
      {note && <p className="soft">{note}</p>}
      {count === 0 && <p>The diner is quiet.</p>}
      <ol aria-live="polite">
        {lines.map((line, i) => <li key={i}><time>{clock(line.at)}</time><span className={line.tone === 'plain' ? undefined : line.tone}>{line.text}</span></li>)}
      </ol>
    </div>
  )
}
