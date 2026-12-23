/** One Monaco file per file of the day. They outlive the screen, and so does their undo history. */
import type { Session } from '../files/session.ts'
import { LANGUAGE, monaco } from './api.ts'
import { formatModel, toOperations } from './format.ts'

export type DayModels = {
  get(name: string): monaco.editor.ITextModel | undefined
  all: monaco.editor.ITextModel[]
  nameOf(model: monaco.editor.ITextModel | null): string | undefined
  /** Replaces the whole text. Undo brings the old one back. */
  replace(name: string, text: string): void
  /** Formats the files you changed since the last time, and `also`. */
  tidy(editor: monaco.editor.ICodeEditor, also?: string): Promise<void>
}

const known = new WeakMap<Session, DayModels>()

export function modelsOf(session: Session): DayModels {
  const existing = known.get(session)
  if (existing) return existing
  const { store, dir } = session
  const models = new Map<string, monaco.editor.ITextModel>()
  const touched = new Set<string>()
  let following = false

  const replace = (name: string, text: string) => {
    const model = models.get(name)
    if (!model) return
    model.pushStackElement()
    model.pushEditOperations([], toOperations(model, text), () => null)
    model.pushStackElement()
  }
  for (const name of store.names()) {
    const uri = monaco.Uri.file(`${dir.replaceAll('\\', '/')}/${name}`)
    const model = monaco.editor.getModel(uri) ?? monaco.editor.createModel(store.text(name), LANGUAGE, uri)
    model.updateOptions({ tabSize: 2, indentSize: 2, insertSpaces: true, trimAutoWhitespace: true, bracketColorizationOptions: { enabled: true, independentColorPoolPerBracketType: false } })
    model.onDidChangeContent(() => {
      if (following) return
      touched.add(name)
      store.edit(name, model.getValue())
    })
    models.set(name, model)
  }
  store.onReplace((name, text) => {
    // The store already has this text. Telling it again could change the line ends.
    following = true
    try { replace(name, text) } finally { following = false }
  })
  const day: DayModels = {
    get: (name) => models.get(name),
    all: [...models.values()],
    nameOf: (model) => [...models].find(([, own]) => own === model)?.[0],
    replace,
    async tidy(editor, also) {
      const names = new Set([...touched, ...(also ? [also] : [])])
      touched.clear()
      await Promise.all([...names].map((name) => formatModel(models.get(name)!, editor)))
      // Formatting is a change too, but not one that needs formatting.
      touched.clear()
    },
  }
  known.set(session, day)
  return day
}
