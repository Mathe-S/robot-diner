/** The editor with everything on it. This file and what it needs are loaded only when a workshop opens. */
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { PaneProps } from '../CodeEditor.tsx'
import { client } from '../lsp/typescript.ts'
import { Surface, type SurfaceState, type Version } from '../monaco/surface.ts'
import { applyTheme } from '../monaco/themes.ts'
import { ConflictBar } from './ConflictBar.tsx'
import { Help } from './Help.tsx'
import { HerePanel } from './HerePanel.tsx'
import { SaveStatus } from './SaveStatus.tsx'
import { PANEL_ID, tabId, Tabs, VISITED } from './Tabs.tsx'
import { useSaveKey } from './useSafeKeeping.ts'

const nothing = () => () => {}

export function RichEditor({ session, files, theme, onOpenDay, onTest, ref }: PaneProps) {
  const { store } = session
  const host = useRef<HTMLDivElement>(null)
  const diffHost = useRef<HTMLDivElement>(null)
  const [surface, setSurface] = useState<Surface | null>(null)
  const [isHelpOpen, setHelpOpen] = useState(false)
  /** The version on disk is being compared, to help choose between the two. */
  const [conflictShown, setConflictShown] = useState(false)
  const first = files[0]!.name
  const start = useMemo((): SurfaceState => ({ file: first, visited: null, isVisitedInFront: false, compare: null, troubles: {}, here: null }), [first])
  const { file, visited, isVisitedInFront, compare, troubles, here } = useSyncExternalStore(surface?.subscribe ?? nothing, surface?.state ?? (() => start))
  const views = useSyncExternalStore(store.subscribe, store.views)

  // The shortcuts are set up once, so they reach the newest handlers through here.
  const handlers = useRef({ onOpenDay, onTest })
  useEffect(() => { handlers.current = { onOpenDay, onTest } })

  useEffect(() => {
    const created = new Surface(host.current!, diffHost.current!, session, first, {
      save: () => void created.tidy(true).then(() => store.saveAll()),
      openDay: () => handlers.current.onOpenDay(),
      test: () => handlers.current.onTest(),
      help: () => setHelpOpen(true),
      leave: () => void store.saveAll(),
    })
    setSurface(created)
    return () => { setSurface(null); created.dispose() }
  }, [session, store, first])
  useEffect(() => applyTheme(theme), [theme])
  useEffect(() => {
    const hurry = () => client.hurry()
    addEventListener('focus', hurry)
    return () => removeEventListener('focus', hurry)
  }, [])
  const saveNow = useCallback(() => void surface?.tidy(true).then(() => store.saveAll()), [surface, store])
  useSaveKey(saveNow)

  const showVersion = useCallback((other: Version | null) => { setConflictShown(false); surface?.compare(other) }, [surface])
  // Without a surface there is no handle, and CodeEditor keeps the requests until there is one.
  useImperativeHandle(surface ? ref : null, () => ({
    async save() { await surface!.tidy(); return store.saveAll() },
    hasUnsaved: () => store.hasUnsaved(),
    reveal: (spot) => surface!.reveal(spot),
    showProblems: (problems) => surface!.showProblems(problems),
    replace: (name, code) => surface!.replace(name, code),
    compare: showVersion,
  }), [surface, store, showVersion])

  const conflict = views.find((view) => view.name === file && view.theirs !== null) ?? views.find((view) => view.theirs !== null)
  const settle = (choose: () => void) => { if (conflictShown) showVersion(null); choose(); surface?.focus() }
  useEffect(() => { if (conflictShown && !conflict) showVersion(null) }, [conflictShown, conflict, showVersion])
  const seeConflict = () => {
    if (!conflict) return
    surface?.show(conflict.name)
    surface?.compare({ title: 'the version on disk', files: [{ name: conflict.name, code: conflict.theirs! }] })
    setConflictShown(true)
  }
  const active = isVisitedInFront ? VISITED : file
  const trouble = troubles[file] ?? null
  return (
    <section className="code-editor" aria-label="Code editor">
      <div className="code-top">
        <Tabs files={files} views={views} active={active} mistakes={troubles} visited={visited} onCloseVisited={() => surface?.closeVisited()}
          onSelect={(name) => { if (name === VISITED) surface?.showVisited(); else surface?.show(name) }} />
      </div>
      {conflict && <ConflictBar name={conflict.name} onKeep={() => settle(() => void store.keepMine(conflict.name))} onTake={() => settle(() => store.takeTheirs(conflict.name))} onCompare={conflictShown ? undefined : seeConflict} />}
      {isVisitedInFront && visited && (
        <div className="code-bar"><p>From <b>{visited.from}</b>, only to read. <span className="soft">{visited.path}</span></p><button type="button" className="button small" onClick={() => surface?.closeVisited()}>Back to {file}</button></div>
      )}
      {compare && (
        <div className="code-bar"><p>{compare.isSame ? <>Your {file} is the same as <b>{compare.title}</b>.</> : <>On the left <b>{compare.title}</b>, on the right yours. You can go on writing there.</>}</p><button type="button" className="button small" onClick={() => { showVersion(null); surface?.focus() }}>Stop comparing</button></div>
      )}
      <div className="code-page" id={PANEL_ID} role="tabpanel" aria-labelledby={tabId(active)}>
        <div ref={host} className="code-host" />
        <div ref={diffHost} className="code-host is-away" />
      </div>
      {!compare && !isVisitedInFront && <HerePanel here={here} onAdd={(gift, name) => surface?.add(gift, name)} />}
      <footer className="code-foot">
        {trouble
          ? <button type="button" className="code-first" onClick={() => surface?.nextProblem()}><b>{trouble.count === 1 ? '1 mistake' : `${trouble.count} mistakes`}</b><span>Line {trouble.line}: {trouble.text}</span></button>
          : <span className="code-first" />}
        <TypeScriptStatus />
        <SaveStatus views={views} />
        <Help isOpen={isHelpOpen} onToggle={setHelpOpen} />
      </footer>
    </section>
  )
}

const STATES = { idle: '', ready: '', starting: 'TypeScript is starting', reconnecting: 'Reconnecting to TypeScript', stopped: 'TypeScript stopped' }

/** Says something only when it takes long enough to notice. */
function TypeScriptStatus() {
  const state = useSyncExternalStore(client.subscribe, () => client.state)
  const [shown, setShown] = useState(state)
  useEffect(() => {
    if (state === 'ready' || state === 'stopped') return setShown(state)
    const timer = setTimeout(() => setShown(state), 700)
    return () => clearTimeout(timer)
  }, [state])
  return (
    <span className="code-ts" role="status">
      {STATES[shown] && <span className={shown === 'stopped' ? 'warn' : 'is-busy'}>{STATES[shown]}</span>}
      {shown === 'stopped' && <button type="button" className="code-link" onClick={() => client.restart()}>Start again</button>}
    </span>
  )
}
