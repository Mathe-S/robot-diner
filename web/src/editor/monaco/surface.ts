/** The editor itself: which file it shows, where you came from, and what can be compared. */
import type { Problem, Spot } from '../../../../shared/types.ts'
import type { Session } from '../files/session.ts'
import { isVisited, openInTypeScript, visit } from '../lsp/typescript.ts'
import { checkSoon } from '../providers/diagnostics.ts'
import '../providers/register.ts'
import { addTo, hereAt, type Here } from '../text/here.ts'
import { describePath } from '../text/paths.ts'
import { addActions, type Commands } from './actions.ts'
import { monaco } from './api.ts'
import { modelsOf, type DayModels } from './models.ts'
import { optionsFor } from './options.ts'
import { ServerProblems } from './problems.ts'

export type Version = { title: string; files: { name: string; code: string }[] }
export type Trouble = { count: number; line: number; text: string }
export type SurfaceState = {
  /** The day's file in front, also while a visited file covers it. */
  file: string
  visited: { name: string; from: string; path: string } | null
  isVisitedInFront: boolean
  compare: { title: string; isSame: boolean } | null
  /** Per file: how many mistakes, and the first one. */
  troubles: Record<string, Trouble>
  /** What the function around the cursor gets. */
  here: Here | null
}
type Place = { model: monaco.editor.ITextModel; position: monaco.IPosition }

/** A jump at least this long is worth going back from. */
const FAR = 10

export class Surface {
  readonly editor: monaco.editor.IStandaloneCodeEditor
  #host: HTMLElement
  #diffHost: HTMLElement
  #models: DayModels
  #problems: ServerProblems
  #commands: Commands
  #diff: monaco.editor.IStandaloneDiffEditor | null = null
  #other: Version | null = null
  #visited: monaco.editor.ITextModel | null = null
  #views = new Map<monaco.editor.ITextModel, monaco.editor.ICodeEditorViewState | null>()
  #trail: Place[] = []
  #here: Place | null = null
  #isGoingBack = false
  #looking: ReturnType<typeof setTimeout> | undefined
  #state: SurfaceState
  #listeners = new Set<() => void>()
  #cleanups: (() => void)[] = []

  constructor(host: HTMLElement, diffHost: HTMLElement, session: Session, file: string, commands: Omit<Commands, 'goBack'>) {
    this.#host = host
    this.#diffHost = diffHost
    this.#models = modelsOf(session)
    this.#commands = { ...commands, goBack: () => this.goBack() }
    this.#state = { file, visited: null, isVisitedInFront: false, compare: null, troubles: {}, here: null }
    this.editor = monaco.editor.create(host, { ...optionsFor(), model: this.#models.get(file) ?? null, ariaLabel: `Code of ${file}` })
    this.#problems = new ServerProblems(this.#models)
    this.#cleanups.push(
      openInTypeScript(this.#models.all),
      addActions(this.editor, this.#commands),
      off(this.editor.onDidBlurEditorWidget(commands.leave)),
      off(this.editor.onDidChangeCursorPosition(({ position }) => { this.#follow(position); this.#lookSoon() })),
      off(this.editor.onDidChangeModel(() => this.#lookSoon())),
      off(this.editor.onDidChangeModelContent(() => this.#lookSoon())),
      () => clearTimeout(this.#looking),
      this.#keepInSight(),
      off(monaco.editor.onDidChangeMarkers(() => this.#countTroubles())),
      off(monaco.editor.registerEditorOpener({ openCodeEditor: (_source, resource, target) => this.#openFromLink(resource, target) })),
      ...this.#models.all.map((model) => off(model.onDidChangeContent(() => { checkSoon(); if (this.#other) this.#nameCompare() }))),
    )
    checkSoon(0)
    this.#countTroubles()
    this.#look()
    // The first measurements may be of a stand-in font.
    void document.fonts.load("450 15px 'JetBrains Mono Variable'").then(() => monaco.editor.remeasureFonts())
  }

  state = () => this.#state
  subscribe = (listener: () => void) => { this.#listeners.add(listener); return () => { this.#listeners.delete(listener) } }
  #set(change: Partial<SurfaceState>) { this.#state = { ...this.#state, ...change }; for (const listener of this.#listeners) listener() }

  /** Shows one of the day's files. */
  show(file: string) {
    const model = this.#models.get(file)
    if (!model) return
    this.#present(model)
    this.#set({ file, isVisitedInFront: false })
    if (this.#other) this.#fillDiff()
  }
  showVisited() {
    if (!this.#visited) return
    this.compare(null)
    this.#present(this.#visited)
    this.#set({ isVisitedInFront: true })
  }
  closeVisited() {
    this.#trail = this.#trail.filter(({ model }) => model !== this.#visited)
    this.#visited = null
    this.show(this.#state.file)
    this.#set({ visited: null })
    this.focus()
  }
  goBack() {
    const place = this.#trail.pop()
    if (!place || place.model.isDisposed()) return
    this.#isGoingBack = true
    this.#open(place.model, place.position)
    this.#isGoingBack = false
  }
  reveal({ file, line, column }: Spot) {
    const model = this.#models.get(file)
    if (!model) return
    this.compare(null)
    this.#open(model, model.validatePosition({ lineNumber: line, column }))
  }
  replace(file: string, code: string) { this.#models.replace(file, code) }
  showProblems(problems: Problem[]) { this.#problems.show(problems) }
  tidy(isAlwaysFormatted = false) { return this.#models.tidy(this.#active(), isAlwaysFormatted ? this.#state.file : undefined) }
  focus() { this.#active().focus() }
  /** Puts a name between the brackets of the function around the cursor. Undo takes it out again. */
  add(gift: number, name: string) {
    const model = this.editor.getModel()
    const position = this.editor.getPosition()
    const edit = model && position && addTo(model.getValue(), model.getOffsetAt(position), gift, name)
    if (!edit) return
    const range = monaco.Range.fromPositions(model.getPositionAt(edit.start), model.getPositionAt(edit.end))
    this.editor.pushUndoStop()
    this.editor.executeEdits('diner.here', [{ range, text: edit.text, forceMoveMarkers: false }])
    this.editor.pushUndoStop()
    this.editor.revealRangeInCenterIfOutsideViewport(range)
    this.#look()
    this.focus()
  }
  nextProblem() {
    this.focus()
    this.#active().trigger('status', 'editor.action.marker.next', null)
  }

  compare(other: Version | null) {
    if (!other && !this.#other) return
    this.#other = other
    const isAway = (host: HTMLElement, value: boolean) => { host.classList.toggle('is-away', value); host.inert = value }
    isAway(this.#host, other !== null)
    isAway(this.#diffHost, other === null)
    if (!other) {
      // The second editor stays for next time. Closing it while a popup is open upsets Monaco.
      const original = this.#diff?.getModel()?.original
      this.#diff?.setModel(null)
      original?.dispose()
      this.#set({ compare: null })
      return
    }
    if (!this.#diff) {
      this.#diff = monaco.editor.createDiffEditor(this.#diffHost, { ...optionsFor(), originalEditable: false, renderSideBySide: true, useInlineViewWhenSpaceIsLimited: true, renderSideBySideInlineBreakpoint: 640, stickyScroll: { enabled: false }, renderOverviewRuler: false, renderMarginRevertIcon: true })
      const mine = this.#diff.getModifiedEditor()
      const listeners = [addActions(mine, this.#commands), off(mine.onDidBlurEditorWidget(this.#commands.leave))]
      mine.onDidDispose(() => { for (const stop of listeners) stop() })
    }
    this.#set({ isVisitedInFront: false })
    this.#fillDiff()
  }

  dispose() {
    this.compare(null)
    this.#diff?.dispose()
    this.#problems.dispose()
    for (const cleanup of this.#cleanups) cleanup()
    // The files stay. Only the window onto them goes.
    this.editor.setModel(null)
    this.editor.dispose()
    this.#listeners.clear()
  }

  #active(): monaco.editor.ICodeEditor { return (this.#other && this.#diff?.getModifiedEditor()) || this.editor }
  #fillDiff() {
    const mine = this.#models.get(this.#state.file)
    if (!this.#diff || !mine || !this.#other) return
    const old = this.#diff.getModel()?.original
    const theirs = this.#other.files.find(({ name }) => name === this.#state.file)?.code ?? ''
    const original = monaco.editor.createModel(theirs, 'typescript')
    this.#diff.setModel({ original, modified: mine })
    old?.dispose()
    this.#diff.getOriginalEditor().updateOptions({ ariaLabel: `${this.#other.title}, ${this.#state.file}` })
    this.#diff.getModifiedEditor().updateOptions({ ariaLabel: `Your ${this.#state.file}` })
    this.#nameCompare()
  }
  #nameCompare() {
    const model = this.#diff?.getModel()
    if (!model || !this.#other) return
    const compare = { title: this.#other.title, isSame: model.original.getValue(monaco.editor.EndOfLinePreference.LF) === model.modified.getValue(monaco.editor.EndOfLinePreference.LF) }
    if (compare.title !== this.#state.compare?.title || compare.isSame !== this.#state.compare.isSame) this.#set({ compare })
  }
  #present(model: monaco.editor.ITextModel) {
    const current = this.editor.getModel()
    if (current === model) return
    if (current) this.#views.set(current, this.editor.saveViewState())
    if (this.#here && !this.#isGoingBack) this.#remember(this.#here)
    const isOwn = this.#models.nameOf(model) !== undefined
    // Set first, so that the cursor's new place is not taken for a jump.
    this.#here = null
    this.editor.setModel(model)
    this.editor.updateOptions({ readOnly: !isOwn, ariaLabel: isOwn ? `Code of ${this.#models.nameOf(model)}` : `${model.uri.path.split('/').at(-1)}, only to read` })
    this.editor.restoreViewState(this.#views.get(model) ?? null)
    this.#here = { model, position: this.editor.getPosition() ?? { lineNumber: 1, column: 1 } }
  }
  #open(model: monaco.editor.ITextModel, target?: monaco.IRange | monaco.IPosition) {
    const isArriving = this.editor.getModel() !== model
    const file = this.#models.nameOf(model)
    if (file !== undefined) this.show(file)
    else {
      this.#visited = model
      this.#set({ visited: describePath(model.uri.path) })
      this.showVisited()
    }
    const editor = this.#active()
    // The way from the top of a file to the target is not a place to go back to.
    if (isArriving) this.#here = null
    if (target) {
      const position = 'lineNumber' in target ? target : { lineNumber: target.startLineNumber, column: target.startColumn }
      editor.setPosition(position)
      editor.revealPositionInCenter(position)
    }
    editor.focus()
  }
  async #openFromLink(resource: monaco.Uri, target?: monaco.IRange | monaco.IPosition) {
    const own = this.#models.all.find((model) => model.uri.toString() === resource.toString())
    const model = own ?? (resource.scheme === 'file' ? await visit(resource.toString()) : null)
    if (!model || (!own && !isVisited(model))) return false
    this.#open(model, target)
    return true
  }
  /** When something below takes room, the line you are on stays visible. */
  #keepInSight() {
    let before = this.editor.getLayoutInfo().height
    return off(this.editor.onDidLayoutChange(({ height }) => {
      const position = this.editor.getPosition()
      const top = position ? this.editor.getTopForLineNumber(position.lineNumber) - this.editor.getScrollTop() : -1
      const room = height - this.editor.getOption(monaco.editor.EditorOption.lineHeight)
      if (position && top >= 0 && top < before && top > room) this.editor.revealPositionInCenter(position)
      before = height
    }))
  }
  /** Waits for a pause, because it reads the whole file. */
  #lookSoon() { clearTimeout(this.#looking); this.#looking = setTimeout(() => this.#look(), 120) }
  #look() {
    clearTimeout(this.#looking)
    const model = this.editor.getModel()
    const position = this.editor.getPosition()
    const here = model && position && this.#models.nameOf(model) !== undefined ? hereAt(model.getValue(), model.getOffsetAt(position)) : null
    if (JSON.stringify(here) !== JSON.stringify(this.#state.here)) this.#set({ here })
  }
  #follow(position: monaco.Position) {
    const model = this.editor.getModel()
    if (!model) return
    const before = this.#here
    this.#here = { model, position }
    if (before?.model === model && !this.#isGoingBack && Math.abs(before.position.lineNumber - position.lineNumber) >= FAR) this.#remember(before)
  }
  #remember(place: Place) { this.#trail = [...this.#trail.slice(-49), place] }
  #countTroubles() {
    const troubles: Record<string, Trouble> = {}
    for (const model of this.#models.all) {
      const errors = monaco.editor.getModelMarkers({ resource: model.uri }).filter((m) => m.severity === monaco.MarkerSeverity.Error).sort((a, b) => a.startLineNumber - b.startLineNumber || a.startColumn - b.startColumn)
      const [first] = errors
      if (first) troubles[this.#models.nameOf(model)!] = { count: errors.length, line: first.startLineNumber, text: first.message.split('\n')[0]! }
    }
    if (JSON.stringify(troubles) !== JSON.stringify(this.#state.troubles)) this.#set({ troubles })
  }
}
const off = (disposable: monaco.IDisposable) => () => disposable.dispose()
