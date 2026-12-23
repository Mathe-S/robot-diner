import type { KeyboardEvent } from 'react'
import type { RobotFile } from '../../../../shared/types.ts'
import type { FileView } from '../files/store.ts'
import { FileIcon } from './FileIcon.tsx'

export const VISITED = '(visited)'
export const PANEL_ID = 'code-panel'
export const tabId = (name: string) => `code-tab-${name.replace(/\W/g, '-')}`

type Props = {
  files: RobotFile[]
  views: FileView[]
  active: string
  onSelect(name: string): void
  mistakes?: Record<string, { count: number }>
  /** A file outside the day's own, only to read. */
  visited?: { name: string; from: string } | null
  onCloseVisited?(): void
}

export function Tabs({ files, views, active, onSelect, mistakes = {}, visited, onCloseVisited }: Props) {
  const names = [...files.map((file) => file.name), ...(visited ? [VISITED] : [])]
  const onKeyDown = (event: KeyboardEvent) => {
    const at = names.indexOf(active)
    const to = { ArrowRight: (at + 1) % names.length, ArrowLeft: (at + names.length - 1) % names.length, Home: 0, End: names.length - 1 }[event.key]
    if (to !== undefined) {
      event.preventDefault()
      onSelect(names[to]!)
      document.getElementById(tabId(names[to]!))?.focus()
    } else if (event.key === 'Delete' && active === VISITED) onCloseVisited?.()
  }
  return (
    <div className="code-tabs" role="tablist" aria-label="Files" onKeyDown={onKeyDown}>
      {files.map((file) => {
        const status = views.find((view) => view.name === file.name)?.status ?? 'saved'
        const count = mistakes[file.name]?.count ?? 0
        const isActive = active === file.name
        return (
          <button key={file.name} id={tabId(file.name)} type="button" role="tab" className={isActive ? 'code-tab is-active' : 'code-tab'} data-robot={file.robot ?? undefined} title={file.title}
            aria-selected={isActive} aria-controls={PANEL_ID} tabIndex={isActive ? 0 : -1} onClick={() => onSelect(file.name)}>
            <FileIcon robot={file.robot} />
            <span>{file.name}</span>
            {count > 0 && <span className="code-count"><span aria-hidden="true">{count}</span><span className="visually-hidden">, {count} {count === 1 ? 'mistake' : 'mistakes'}</span></span>}
            {status !== 'saved' && <span className="code-dot" data-status={status}><span className="visually-hidden">, {status === 'conflict' ? 'changed in another program' : 'not saved yet'}</span></span>}
          </button>
        )
      })}
      {visited && (
        <span className={active === VISITED ? 'code-tab is-visited is-active' : 'code-tab is-visited'} role="presentation">
          <button id={tabId(VISITED)} type="button" role="tab" aria-selected={active === VISITED} aria-controls={PANEL_ID} tabIndex={active === VISITED ? 0 : -1} title={`From ${visited.from}. Only to read.`} onClick={() => onSelect(VISITED)}>
            <span>{visited.name}</span><span className="visually-hidden">, only to read</span>
          </button>
          <button type="button" className="code-close" tabIndex={-1} aria-label={`Close ${visited.name}`} onClick={onCloseVisited}>
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.500 2.500l7 7M9.500 2.500l-7 7" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" /></svg>
          </button>
        </span>
      )}
    </div>
  )
}
