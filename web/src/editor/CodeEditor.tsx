import type { Ref } from 'react'
import type { Problem, RobotFile, Spot } from '../../../shared/types.ts'

export type EditorHandle = {
  /** Writes every changed file. Resolves to false when the player has to solve a conflict first. */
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

export function CodeEditor({ files }: CodeEditorProps) {
  return <div>{files.map((f) => f.title).join(', ')}</div>
}
