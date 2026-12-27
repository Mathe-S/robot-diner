import { useEffect, useRef } from 'react'
import type { Log, Spot, Timed } from '../../../shared/types.ts'
import { seconds } from './Steps.tsx'

/** Who the guests are, by ticket. */
export const namesOf = (events: readonly Timed[]) => new Map(events.flatMap(({ event }) => (event.type === 'seat' ? [[event.ticket, event.name] as const] : [])))

/** What the player's code printed. The newest is at the bottom and stays in view, unless you scroll up to read. */
export function Logs({ logs, names, onSpot }: { logs: readonly Log[]; names?: ReadonlyMap<string, string>; onSpot?: (spot: Spot) => void }) {
  const box = useRef<HTMLOListElement>(null)
  const follow = useRef(true)
  useEffect(() => { if (follow.current && box.current) box.current.scrollTop = box.current.scrollHeight }, [logs.length])
  return (
    <ol className="logs" ref={box} tabIndex={0} aria-label="Logs" onScroll={({ currentTarget: at }) => { follow.current = at.scrollHeight - at.scrollTop - at.clientHeight < 24 }}>
      {logs.map(({ at, level, text, ticket, spot }, i) => {
        const place = spot && `${spot.file}:${spot.line}`
        return (
          <li key={i} className={level}>
            <div>
              <span>{seconds(at)}</span>
              {(level === 'warn' || level === 'error') && <b>{level === 'warn' ? 'Warning' : 'Error'}</b>}
              {names && <span>{ticket ? names.get(ticket) ?? ticket : 'Kitchen starts'}</span>}
              {spot && (onSpot ? <button aria-label={`Show ${spot.file}, line ${spot.line}`} onClick={() => onSpot(spot)}>{place}</button> : <span className="place">{place}</span>)}
            </div>
            <pre>{text || ' '}</pre>
          </li>
        )
      })}
    </ol>
  )
}
