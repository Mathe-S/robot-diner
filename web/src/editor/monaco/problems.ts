/** Mistakes that the server found when opening the day. TypeScript in the editor usually shows the same ones. */
import type { Problem } from '../../../../shared/types.ts'
import { OWNER } from '../providers/diagnostics.ts'
import { monaco } from './api.ts'
import type { DayModels } from './models.ts'

const MINE = 'diner'
type Shown = { model: monaco.editor.ITextModel; decoration: string; line: string; text: string }

export class ServerProblems implements monaco.IDisposable {
  #models: DayModels
  #shown: Shown[] = []
  #listeners: monaco.IDisposable[]

  constructor(models: DayModels) {
    this.#models = models
    this.#listeners = [
      ...models.all.map((model) => model.onDidChangeContent(() => this.#update(model))),
      monaco.editor.onDidChangeMarkers((uris) => { for (const model of models.all) if (this.#shown.some((s) => s.model === model) && uris.some((uri) => uri.toString() === model.uri.toString())) this.#mark(model) }),
    ]
  }
  show(problems: Problem[]) {
    for (const { model, decoration } of this.#shown) model.deltaDecorations([decoration], [])
    this.#shown = problems.flatMap(({ file, line, column, text }) => {
      const model = this.#models.get(file)
      if (!model || line < 1 || line > model.getLineCount()) return []
      const word = model.getWordAtPosition({ lineNumber: line, column })
      const range = new monaco.Range(line, word?.startColumn ?? column, line, word?.endColumn ?? column + 1)
      const [decoration] = model.deltaDecorations([], [{ range, options: { isWholeLine: true, className: 'diner-problem-line', linesDecorationsClassName: 'diner-problem-edge', stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges } }])
      return [{ model, decoration: decoration!, line: model.getLineContent(line), text }]
    })
    for (const model of this.#models.all) this.#mark(model)
  }
  dispose() {
    this.show([])
    for (const listener of this.#listeners) listener.dispose()
  }
  /** Drops the problems whose line was changed. The others move along with their line. */
  #update(model: monaco.editor.ITextModel) {
    const isGone = (shown: Shown) => { const range = model.getDecorationRange(shown.decoration); return !range || model.getLineContent(range.startLineNumber) !== shown.line }
    const gone = this.#shown.filter((shown) => shown.model === model && isGone(shown))
    if (!gone.length) return
    model.deltaDecorations(gone.map((shown) => shown.decoration), [])
    this.#shown = this.#shown.filter((shown) => !gone.includes(shown))
    this.#mark(model)
  }
  #mark(model: monaco.editor.ITextModel) {
    const known = new Set(monaco.editor.getModelMarkers({ owner: OWNER, resource: model.uri }).filter((m) => m.severity === monaco.MarkerSeverity.Error).map((m) => m.startLineNumber))
    const markers = this.#shown.filter((shown) => shown.model === model).flatMap(({ decoration, text }) => {
      const range = model.getDecorationRange(decoration)
      return range && !known.has(range.startLineNumber) ? [{ ...rangeOf(range), message: text, severity: monaco.MarkerSeverity.Error }] : []
    })
    const before = monaco.editor.getModelMarkers({ owner: MINE, resource: model.uri })
    // Setting markers announces a change, which leads back here. Only do it when something is different.
    if (before.length || markers.length) if (JSON.stringify(before.map((m) => [rangeOf(m), m.message])) !== JSON.stringify(markers.map((m) => [rangeOf(m), m.message]))) monaco.editor.setModelMarkers(model, MINE, markers)
  }
}
const rangeOf = ({ startLineNumber, startColumn, endLineNumber, endColumn }: monaco.IRange) => ({ startLineNumber, startColumn, endLineNumber, endColumn })
