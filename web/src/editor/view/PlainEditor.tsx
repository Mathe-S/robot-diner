/** A plain text box that still opens, saves and compares. Used when the rich editor cannot be loaded. */
import { useCallback, useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore } from 'react'
import type { Problem, Spot } from '../../../../shared/types.ts'
import type { PaneProps } from '../CodeEditor.tsx'
import { formatCode } from '../text/format.ts'
import { ConflictBar } from './ConflictBar.tsx'
import { SaveStatus } from './SaveStatus.tsx'
import { PANEL_ID, tabId, Tabs } from './Tabs.tsx'
import { useSaveKey } from './useSafeKeeping.ts'

type Version = { title: string; files: { name: string; code: string }[] }

export function PlainEditor({ session, files, onOpenDay, onTest, ref }: PaneProps) {
  const { store } = session
  const area = useRef<HTMLTextAreaElement>(null)
  const views = useSyncExternalStore(store.subscribe, store.views)
  const [file, setFile] = useState(files[0]!.name)
  const [text, setText] = useState(() => store.text(file))
  const [problems, setProblems] = useState<Problem[]>([])
  const [other, setOther] = useState<Version | null>(null)
  const [goal, setGoal] = useState<Spot | null>(null)

  const show = useCallback((name: string) => { setFile(name); setText(store.text(name)) }, [store])
  const write = useCallback((name: string, code: string) => { store.edit(name, code); setText((old) => (name === file ? code : old)) }, [store, file])
  useEffect(() => store.onReplace((name, code) => { if (name === file) setText(code) }), [store, file])
  useEffect(() => {
    const box = area.current
    if (!goal || !box) return
    const start = text.split('\n').slice(0, goal.line - 1).join('\n').length + (goal.line > 1 ? 1 : 0) + goal.column - 1
    box.focus()
    box.setSelectionRange(start, start)
    box.scrollTop = Math.max(0, (goal.line - 6) * parseFloat(getComputedStyle(box).lineHeight))
    setGoal(null)
  }, [goal, text])

  const save = useCallback(async () => {
    const before = store.text(file)
    const tidy = await formatCode(before)
    if (tidy && store.text(file) === before) write(file, tidy.code)
    return store.saveAll()
  }, [store, file, write])
  useSaveKey(useCallback(() => void save(), [save]))
  useImperativeHandle(ref, () => ({
    save: () => store.saveAll(),
    hasUnsaved: () => store.hasUnsaved(),
    reveal: (spot) => { setOther(null); show(spot.file); setGoal(spot) },
    showProblems: setProblems,
    replace: write,
    compare: setOther,
  }), [store, show, write])

  const conflict = views.find((view) => view.theirs !== null)
  const first = problems.find((problem) => problem.file === file)
  const theirs = other?.files.find((version) => version.name === file)?.code ?? ''
  return (
    <section className="code-editor" aria-label="Code editor">
      <div className="code-top"><Tabs files={files} views={views} active={file} onSelect={show} /></div>
      <div className="code-bar"><p>The full editor did not load, so this is a plain one. Your work is saved as usual.</p><button type="button" className="button small" onClick={() => location.reload()}>Load again</button></div>
      {conflict && <ConflictBar name={conflict.name} onKeep={() => void store.keepMine(conflict.name)} onTake={() => store.takeTheirs(conflict.name)} onCompare={() => { show(conflict.name); setOther({ title: 'The version on disk', files: [{ name: conflict.name, code: conflict.theirs! }] }) }} />}
      {other && <div className="code-bar"><p>On the left <b>{other.title}</b>, on the right yours.</p><button type="button" className="button small" onClick={() => setOther(null)}>Stop comparing</button></div>}
      <div className="code-page is-plain" id={PANEL_ID} role="tabpanel" aria-labelledby={tabId(file)}>
        {other && <pre tabIndex={0} aria-label={other.title}>{theirs}</pre>}
        <textarea ref={area} aria-label={`Code of ${file}`} value={text} spellCheck={false} autoCapitalize="off" autoComplete="off" wrap="off"
          onChange={(event) => { write(file, event.target.value); setProblems((all) => all.filter((problem) => problem.file !== file)) }} onBlur={() => void store.saveAll()}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return
            event.preventDefault()
            if (event.shiftKey) onTest(); else onOpenDay()
          }} />
      </div>
      <footer className="code-foot">
        {first ? <button type="button" className="code-first" onClick={() => setGoal(first)}><b>Mistake</b><span>Line {first.line}: {first.text}</span></button> : <span className="code-first" />}
        <SaveStatus views={views} />
      </footer>
    </section>
  )
}
