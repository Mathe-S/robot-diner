import type { RobotFile } from '../../../../shared/types.ts'
import { FileIcon } from './FileIcon.tsx'

/** Line lengths of a typical recipe, in characters. */
const LINES = [62, 24, 54, 0, 66, 0, 34, 24, 21, 21, 38, 26, 22, 16, 4, 2]

export function Skeleton({ files }: { files: RobotFile[] }) {
  return (
    <section className="code-editor is-loading" aria-label="Code editor" aria-busy="true">
      <div className="code-tabs">{files.map((file, i) => <span key={file.name} className={i ? 'code-tab' : 'code-tab is-active'} data-robot={file.robot ?? undefined}><FileIcon robot={file.robot} />{file.name}</span>)}</div>
      <div className="code-skeleton" aria-hidden="true">{LINES.map((length, i) => <i key={i} style={{ width: `${length}ch` }} />)}</div>
      <p className="visually-hidden" role="status">Getting the editor ready</p>
    </section>
  )
}
