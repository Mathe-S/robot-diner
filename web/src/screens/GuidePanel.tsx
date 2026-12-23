import { useState } from 'react'
import { starsOf } from '../../../shared/progress.ts'
import type { DayInfo } from '../../../shared/types.ts'
import { useGame } from '../state.ts'
import { CodeBlock } from '../ui/Code.tsx'
import { Star } from '../ui/Stars.tsx'

export function GuidePanel({ day, onAnswer }: { day: DayInfo; onAnswer: () => void }) {
  const stars = starsOf(useGame((s) => s.save), day.id)
  const [shown, setShown] = useState(0)
  const { lesson, briefing } = day
  return (
    <div className="guide">
      <p>{lesson.brief}</p>
      <ol className="goal-list">{briefing.goals.map((g, i) => <li key={g.name}><Star on={stars[i]!} /><div><b>{g.name}</b><p className="soft">{g.text}</p></div></li>)}</ol>
      <h3>Hints</h3>
      <ol className="hints">
        {lesson.hints.slice(0, shown).map((h) => <li key={h.title}><h4>{h.title}</h4><p>{h.text}</p><CodeBlock code={h.code} /></li>)}
      </ol>
      {shown < lesson.hints.length
        ? <button className="button" onClick={() => setShown(shown + 1)}>{shown ? 'Another hint' : 'Give me a hint'} <span className="soft">{shown + 1} of {lesson.hints.length}</span></button>
        : <button className="button" onClick={onAnswer}>Compare with the answer</button>}
      <h3>Mastra docs</h3>
      <ul className="docs">{lesson.docs.map((d) => <li key={d.url}><a href={d.url} target="_blank" rel="noreferrer">{d.title}</a></li>)}</ul>
    </div>
  )
}
