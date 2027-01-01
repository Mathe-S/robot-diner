/** Shows what the function around the cursor gets, and puts it between the brackets for you. */
import { useEffect, useId, useRef, useState } from 'react'
import type { Here } from '../text/here.ts'

const KEY = 'robot-diner:here'
const remembered = () => { try { return localStorage.getItem(KEY) !== 'closed' } catch { return true } }

export function HerePanel({ here, onAdd }: { here: Here | null; onAdd(gift: number, name: string): void }) {
  const [isOpen, setOpen] = useState(remembered)
  const [picked, setPicked] = useState<string | null>(null)
  const id = useId()
  const place = here && `${here.kind} ${here.owner}`
  useEffect(() => setPicked(null), [place])
  /** In a small window the explanation would open out of sight. */
  const about = useRef<HTMLDivElement>(null)
  useEffect(() => { about.current?.scrollIntoView({ block: 'nearest' }) }, [picked])
  const toggle = () => { setOpen(!isOpen); try { localStorage.setItem(KEY, isOpen ? 'closed' : 'open') } catch { /* It opens again next time. */ } }

  if (!here) return <section className="code-here" aria-label="What you can use here"><p className="code-here-idle">Put the cursor in a step, a tool or a check to see what you can use there.</p></section>
  const found = here.gifts.flatMap((gift, index) => gift.items.map((item) => ({ item, index, key: `${index} ${item.name}` }))).find(({ key }) => key === picked)
  return (
    <section className="code-here" aria-label="What you can use here">
      <button type="button" className="code-here-top" aria-expanded={isOpen} aria-controls={id} onClick={toggle}>
        <b>What you can use here</b><span>{here.owner && <><code>{here.owner}</code>, </>}{here.title}</span><i aria-hidden="true">{isOpen ? 'Hide' : 'Show'}</i>
      </button>
      {isOpen && (
        <div className="code-here-inside" id={id}>
          <p className="soft">{here.about}</p>
          {here.gifts.map((gift, index) => (
            <div key={gift.title} className="code-here-gift" role="group" aria-label={gift.title}>
              <span>{gift.title}</span>
              {gift.items.map(({ name, use }) => {
                const key = `${index} ${name}`
                return <button key={key} type="button" className="code-chip" data-ready={use !== null || undefined} aria-pressed={picked === key} onClick={() => setPicked(picked === key ? null : key)}>{name}{use !== null && <span className="visually-hidden">, ready to use</span>}</button>
              })}
              {!gift.items.length && <em>{gift.isInput ? 'The names in the inputSchema of this tool.' : 'Nothing.'}</em>}
            </div>
          ))}
          {found && (
            <div ref={about} className="code-here-about" aria-live="polite">
              <div><p>{found.item.what}</p><pre tabIndex={0}><code>{found.item.example}</code></pre></div>
              {found.item.use !== null ? <p className="code-here-ready">Ready: write <code>{found.item.use}</code></p>
                : found.item.canAdd && <button type="button" className="button small main" onClick={() => onAdd(found.index, found.item.name)}>Add {found.item.name}</button>}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
