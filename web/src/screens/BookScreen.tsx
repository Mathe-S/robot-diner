import { useEffect, useState } from 'react'
import { DAYS, WEEKS } from '../lib/campaign.ts'
import { api } from '../lib/api.ts'
import { CodeBlock } from '../ui/Code.tsx'
import { Link } from '../ui/Link.tsx'
import { TopBar } from '../ui/TopBar.tsx'

type Card = { day: number; files: { name: string; code: string }[] }

export function BookScreen() {
  const [cards, setCards] = useState<Card[] | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  useEffect(() => { void api.book().then((r) => { setCards(r.cards); setPicked((p) => p ?? r.cards[0]?.day ?? null) }).catch(() => setCards([])) }, [])
  const card = cards?.find((c) => c.day === picked), day = DAYS.find((d) => d.id === picked)
  return (
    <div className="book-screen">
      <TopBar back={{ to: { screen: 'map' }, label: 'Town' }} title="Recipe book" />
      <main>
        <nav className="book-index" aria-label="Cards">
          {WEEKS.map(({ week, name }) => {
            const days = DAYS.filter((d) => d.week === week)
            return days.length > 0 && <section key={week}><h2>{name}</h2><ul>{days.map((d) => {
              const has = cards?.some((c) => c.day === d.id)
              return <li key={d.id}>{has ? <button aria-pressed={picked === d.id} onClick={() => setPicked(d.id)}>{d.id}. {d.topic}</button> : <span>{d.id}. Three stars on "{d.title}"</span>}</li>
            })}</ul></section>
          })}
        </nav>
        {card && day ? (
          <article className="card">
            <p className="card-day">Day {day.id}: {day.title}</p>
            <h1>{day.topic}</h1>
            <p className="card-idea">{day.lesson.card}</p>
            <h2>Your code</h2>
            {card.files.map((f) => <div key={f.name}>{card.files.length > 1 && <h3>{f.name}</h3>}<CodeBlock code={f.code} /></div>)}
            <p>On a later day you can use it with <code>import {'{ … }'} from '#book/{day.slug}'</code></p>
            <h2>If a customer asks</h2>
            <blockquote>{day.lesson.customer.question}</blockquote>
            <details><summary>One good answer</summary><p>{day.lesson.customer.answer}</p></details>
            <h2>Read more</h2>
            <ul>{day.lesson.docs.map((d) => <li key={d.url}><a href={d.url} target="_blank" rel="noreferrer">{d.title}</a></li>)}</ul>
          </article>
        ) : (
          <div className="card empty"><h1>{cards ? 'An empty book' : 'Opening the book'}</h1>{cards && <><p>Win three stars on a day, and its idea lands here with your own code on it.</p><Link to={{ screen: 'map' }} className="button main">Pick a day</Link></>}</div>
        )}
      </main>
    </div>
  )
}
