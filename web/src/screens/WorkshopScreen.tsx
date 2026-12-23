import { useCallback, useEffect, useRef, useState } from 'react'
import { starsOf } from '../../../shared/progress.ts'
import type { DayInfo } from '../../../shared/types.ts'
import { CodeEditor, type EditorHandle } from '../editor/CodeEditor.tsx'
import { api, ApiError } from '../lib/api.ts'
import { go } from '../lib/router.ts'
import { useGame } from '../state.ts'
import { Stars } from '../ui/Stars.tsx'
import { TopBar } from '../ui/TopBar.tsx'
import { BenchPanel } from './BenchPanel.tsx'
import { GuidePanel } from './GuidePanel.tsx'
import { HistoryPanel } from './HistoryPanel.tsx'

const TABS = [['guide', 'Guide'], ['bench', 'Test kitchen'], ['history', 'History']] as const
type Tab = (typeof TABS)[number][0]

export function WorkshopScreen({ day }: { day: DayInfo }) {
  const editor = useRef<EditorHandle>(null)
  const [tab, setTab] = useState<Tab>('guide')
  const [message, setMessage] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)
  const [request, setRequest] = useState(0)
  const [side, setSide] = useState(40)
  const { theme } = useGame((s) => s.save.settings)
  const save = useGame((s) => s.save)
  const pending = useGame((s) => s.pending)

  useEffect(() => {
    if (pending?.day !== day.id) return
    editor.current?.reveal(pending.spot)
    useGame.setState({ pending: null })
  }, [pending, day.id])

  /** Saves, then starts something on the server. Mistakes end up in the editor. */
  const start = useCallback(async (run: () => Promise<unknown>) => {
    setMessage(null)
    editor.current?.showProblems([])
    // Before the editor has loaded there is nothing to save.
    if (editor.current && !(await editor.current.save())) { setMessage('Your code is not saved yet. The editor says why.'); return false }
    try { await run(); return true } catch (error) {
      if (error instanceof ApiError && error.problems?.length) {
        const [first] = error.problems
        editor.current?.showProblems(error.problems)
        editor.current?.reveal(first!)
        setMessage(`${first!.file}, line ${first!.line}: ${first!.text}`)
      } else setMessage(error instanceof Error ? error.message : String(error))
      return false
    }
  }, [])
  const open = useCallback(async () => {
    if (opening) return
    setOpening(true)
    if (await start(() => api.open(day.id, 1))) go({ screen: 'live', day: day.id })
    setOpening(false)
  }, [opening, start, day.id])
  const test = useCallback(() => { setTab('bench'); setRequest((n) => n + 1) }, [])

  const tabKeys = (event: React.KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    const next = TABS[(TABS.findIndex(([id]) => id === tab) + step + TABS.length) % TABS.length]![0]
    setTab(next)
    document.getElementById(`tab-${next}`)?.focus()
  }
  return (
    <div className="workshop">
      <TopBar back={{ to: { screen: 'paper', day: day.id }, label: 'Paper' }} title={<span>Day {day.id}: {day.title} <Stars value={starsOf(save, day.id)} size={16} /></span>}>
        <button className="button main small" aria-disabled={opening || undefined} onClick={() => void open()}>{opening ? 'Checking the code' : 'Open the diner'}</button>
      </TopBar>
      <div className="workshop-body" style={{ gridTemplateColumns: `minmax(0, 1fr) 10px minmax(320px, ${side}%)` }}>
        <main className="editor-side">
          {message && <div className="alert" role="alert"><p>{message}</p><button className="button quiet small" onClick={() => setMessage(null)}>Close</button></div>}
          <CodeEditor ref={editor} day={day.id} files={day.files} theme={theme} onOpenDay={() => void open()} onTest={test} />
        </main>
        <div className="divider" role="separator" aria-label="Width of the side panel" aria-orientation="vertical" aria-valuenow={Math.round(side)} aria-valuemin={25} aria-valuemax={60} tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'ArrowLeft') setSide(Math.min(60, side + 2)); if (e.key === 'ArrowRight') setSide(Math.max(25, side - 2)) }}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setSide(Math.min(60, Math.max(25, 100 - (e.clientX / innerWidth) * 100))) }} />
        <aside className="side panel" aria-label="Guide and test kitchen">
          <div className="tabs" role="tablist" onKeyDown={tabKeys}>{TABS.map(([id, name]) => <button key={id} id={`tab-${id}`} role="tab" aria-selected={tab === id} aria-controls="side-panel" tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>{name}</button>)}</div>
          <div className="side-inside" id="side-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {/* The bench and the guide keep what you did in them while you look at another tab. */}
            <div hidden={tab !== 'guide'}><GuidePanel day={day} onAnswer={async () => editor.current?.compare({ title: 'The answer', files: (await api.answer(day.id)).files })} /></div>
            <div hidden={tab !== 'bench'}><BenchPanel day={day} start={start} onSpot={(spot) => editor.current?.reveal(spot)} request={request} /></div>
            {tab === 'history' && <HistoryPanel day={day} onCompare={(v) => editor.current?.compare(v)} onRestore={(v) => { for (const f of v.files) if (day.files.some((own) => own.name === f.name)) editor.current?.replace(f.name, f.code) }} />}
          </div>
        </aside>
      </div>
    </div>
  )
}
