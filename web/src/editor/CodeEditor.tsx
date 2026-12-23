import { useCallback, useEffect, useImperativeHandle, useRef, useState, type ComponentType, type Ref } from 'react'
import type { Problem, RobotFile, Spot } from '../../../shared/types.ts'
import { openSession, type Session } from './files/session.ts'
import { PlainEditor } from './view/PlainEditor.tsx'
import { Skeleton } from './view/Skeleton.tsx'
import { useSafeKeeping } from './view/useSafeKeeping.ts'
import './view/editor.css'

export type EditorHandle = {
  /** Formats and writes every changed file. Resolves to false when that failed or when the player has to solve a conflict first. The editor then says why. */
  save(): Promise<boolean>
  hasUnsaved(): boolean
  /** Opens the file, scrolls there and puts the cursor on it. */
  reveal(spot: Spot): void
  /** Mistakes found by the server when opening the day. They fade once their line changes. */
  showProblems(problems: Problem[]): void
  /** Replaces the whole text of a file. Undo brings the old text back. */
  replace(file: string, code: string): void
  /** Shows the current file beside another version. Null goes back to editing. */
  compare(other: { title: string; files: { name: string; code: string }[] } | null): void
}
export type CodeEditorProps = {
  day: number
  files: RobotFile[]
  theme: 'evening' | 'daylight' | 'contrast'
  onOpenDay(): void
  onTest(): void
  ref?: Ref<EditorHandle>
}
/** What the rich editor and its plain replacement have in common. */
export type PaneProps = Omit<CodeEditorProps, 'day' | 'ref'> & { session: Session; ref: Ref<EditorHandle> }

/** Fetches the large part of the editor early, for example while the player reads the morning paper. */
export const preloadEditor = () => import('./view/RichEditor.tsx')
let loaded: ComponentType<PaneProps> | null = null

export function CodeEditor({ day, ref, ...props }: CodeEditorProps) {
  const [session, setSession] = useState<Session | null>(null)
  const [trouble, setTrouble] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [Pane, setPane] = useState<ComponentType<PaneProps> | null>(() => loaded)
  const pane = useRef<EditorHandle | null>(null)
  /** Requests that came before the editor was there. */
  const waiting = useRef<((editor: EditorHandle) => void)[]>([])

  useEffect(() => {
    let isCurrent = true
    setTrouble(null)
    openSession(day).then((opened) => { if (isCurrent) setSession(opened) }, (error: unknown) => {
      if (isCurrent) setTrouble(error instanceof Error ? error.message : String(error))
    })
    return () => { isCurrent = false }
  }, [day, attempt])
  useEffect(() => {
    if (loaded) return
    let isCurrent = true
    preloadEditor().then((module) => { loaded = module.RichEditor }, (error: unknown) => { console.error('The rich editor could not be loaded.', error); return PlainEditor })
      .then((plain) => { if (isCurrent) setPane(() => plain ?? loaded) })
    return () => { isCurrent = false }
  }, [])
  const current = session?.day === day ? session : null
  useSafeKeeping(current?.store ?? null)

  const attach = useCallback((editor: EditorHandle | null) => {
    pane.current = editor
    if (editor) for (const run of waiting.current.splice(0)) run(editor)
  }, [])
  useEffect(() => () => { waiting.current = [] }, [day])
  const isBroken = trouble !== null
  useImperativeHandle(ref, () => {
    const whenReady = (run: (editor: EditorHandle) => void) => { if (pane.current) run(pane.current); else waiting.current.push(run) }
    return {
      save: () => (isBroken ? Promise.resolve(false) : new Promise<boolean>((resolve) => whenReady((editor) => resolve(editor.save())))),
      hasUnsaved: () => pane.current?.hasUnsaved() ?? false,
      reveal: (spot) => whenReady((editor) => editor.reveal(spot)),
      showProblems: (problems) => whenReady((editor) => editor.showProblems(problems)),
      replace: (file, code) => whenReady((editor) => editor.replace(file, code)),
      compare: (other) => whenReady((editor) => editor.compare(other)),
    }
  }, [isBroken])

  if (trouble) {
    return (
      <section className="code-editor is-empty" aria-label="Code editor">
        <div className="code-trouble" role="alert">
          <h3>Your files did not open</h3>
          <p>{trouble}</p>
          <button className="button small" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
        </div>
      </section>
    )
  }
  if (!current || !Pane) return <Skeleton files={props.files} />
  return <Pane key={day} ref={attach} session={current} {...props} />
}
