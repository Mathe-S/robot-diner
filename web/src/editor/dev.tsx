/** The editor on its own page, for building and testing it: /editor-dev.html?day=1&theme=evening */
import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/nunito'
import '@fontsource/lilita-one'
import '../ui/base.css'
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { info } from '../../../campaign/01-lights-out/info.ts'
import { CodeEditor, type CodeEditorProps, type EditorHandle } from './CodeEditor.tsx'

const search = new URLSearchParams(location.search)
const THEMES = ['evening', 'daylight', 'contrast'] as const

function Bench() {
  const editor = useRef<EditorHandle>(null)
  const [theme, setTheme] = useState<CodeEditorProps['theme']>(THEMES.find((name) => name === search.get('theme')) ?? 'evening')
  const [isOpen, setOpen] = useState(true)
  const [log, setLog] = useState('')
  document.documentElement.dataset.theme = theme
  Object.assign(window, { editor })
  return (
    <div style={{ display: 'grid', gridTemplateRows: 'auto 1fr', gap: 12, height: 'calc(100vh - 36px)' }}>
      <div className="row">
        {THEMES.map((name) => <button key={name} className="button small" aria-pressed={theme === name} onClick={() => setTheme(name)}>{name}</button>)}
        <button className="button small" onClick={() => setOpen(!isOpen)}>{isOpen ? 'Unmount' : 'Mount'}</button>
        <output>{log}</output>
      </div>
      {isOpen ? <CodeEditor ref={editor} day={Number(search.get('day') ?? 1)} files={info.files} theme={theme} onOpenDay={() => setLog('open')} onTest={() => setLog('test')} /> : <p>Closed</p>}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><Bench /></StrictMode>)
