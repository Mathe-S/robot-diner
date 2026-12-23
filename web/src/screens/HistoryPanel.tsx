import { useEffect, useState } from 'react'
import { countStars } from '../../../shared/progress.ts'
import type { DayInfo, RunSummary } from '../../../shared/types.ts'
import { api } from '../lib/api.ts'
import { Link } from '../ui/Link.tsx'
import { Stars } from '../ui/Stars.tsx'

type Version = { title: string; files: { name: string; code: string }[] }
const when = (date: string) => new Date(date).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })
const filesOf = (code: Record<string, string>) => Object.entries(code).map(([name, text]) => ({ name, code: text }))

export function HistoryPanel({ day, onCompare, onRestore }: { day: DayInfo; onCompare: (version: Version) => void; onRestore: (version: Version) => void }) {
  const [runs, setRuns] = useState<RunSummary[] | null>(null)
  useEffect(() => { void api.runs(day.id).then((r) => setRuns(r.runs)).catch(() => setRuns([])) }, [day.id])
  const versionOf = async (run: RunSummary): Promise<Version> => ({ title: `${run.mode === 'day' ? 'Day' : 'Test'}, ${when(run.date)}`, files: filesOf((await api.run(run.id)).code) })
  const actions = (get: () => Promise<Version>) => (
    <span className="row"><button className="button small" onClick={async () => onCompare(await get())}>Compare</button><button className="button quiet small" onClick={async () => onRestore(await get())}>Bring back</button></span>
  )
  return (
    <div className="history">
      <p>Every day and every test keeps a copy of your code. Bringing one back can be undone in the editor.</p>
      <ul>
        <li><span><b>The starter</b><small>How the file looked at first</small></span>{actions(async () => ({ title: 'The starter', files: (await api.starter(day.id)).files }))}</li>
        {runs?.map((run) => (
          <li key={run.id}>
            <span><b>{when(run.date)}</b><small>{run.mode === 'day' ? run.report.goals ? <><Stars value={run.report.goals} size={14} /> <Link to={{ screen: 'receipt', day: day.id, run: run.id }}>Receipt</Link></> : 'The day ended early' : `Test: ${run.report.broken ? 'stopped' : countStars([!!run.report.rows?.[0]?.good, false, false]) ? 'worked' : 'not yet'}`}</small></span>
            {actions(() => versionOf(run))}
          </li>
        ))}
      </ul>
    </div>
  )
}
