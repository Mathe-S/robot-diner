/** The one connection to TypeScript, and the Monaco files it knows about. */
import { monaco } from '../monaco/api.ts'
import { Dropped, LspClient } from './client.ts'
import { toLspPosition } from './convert.ts'

type Model = monaco.editor.ITextModel
const REST = 60_000

export const client = new LspClient(() => new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/lsp`))
const open = new Map<Model, monaco.IDisposable>()
export const openModels = () => [...open.keys()]
export const isOwn = (model: Model) => open.has(model)

const sendOpen = (model: Model) => client.notify('textDocument/didOpen', { textDocument: { uri: model.uri.toString(), version: model.getVersionId(), text: model.getValue() } })
client.onReady(() => { for (const model of open.keys()) sendOpen(model) })

let resting: ReturnType<typeof setTimeout> | undefined
/** Keeps these files open in TypeScript until the returned function is called. */
export function openInTypeScript(models: Model[]): () => void {
  clearTimeout(resting)
  for (const model of models) {
    if (open.has(model)) continue
    open.set(model, model.onDidChangeContent(({ changes, versionId, isFlush }) => {
      const contentChanges = isFlush ? [{ text: model.getValue() }] : changes.map(({ range, text }) => ({
        range: { start: toLspPosition({ lineNumber: range.startLineNumber, column: range.startColumn }), end: toLspPosition({ lineNumber: range.endLineNumber, column: range.endColumn }) }, text,
      }))
      client.notify('textDocument/didChange', { textDocument: { uri: model.uri.toString(), version: versionId }, contentChanges })
    }))
    sendOpen(model)
  }
  client.start()
  return () => {
    for (const model of models) {
      open.get(model)?.dispose()
      if (open.delete(model)) client.notify('textDocument/didClose', { textDocument: { uri: model.uri.toString() } })
    }
    // TypeScript takes memory. Leaving the workshop for a moment should not restart it, though.
    if (!open.size) { clearTimeout(resting); resting = setTimeout(() => client.stop(), REST) }
  }
}

/** Null when there is no answer: cancelled, disconnected, or TypeScript could not tell. */
export async function ask<T>(method: string, model: Model, params: object, token?: monaco.CancellationToken): Promise<T | null> {
  try { return await askOrThrow<T>(method, model, params, token) } catch { return null }
}
/** Like `ask`, but keeps TypeScript's reason, for actions that the player started. */
export async function askOrThrow<T>(method: string, model: Model, params: object, token?: monaco.CancellationToken): Promise<T | null> {
  const answer = await client.request<T>(method, { textDocument: { uri: model.uri.toString() }, ...params }, token)
  if (model.isDisposed()) throw new Dropped()
  return answer
}

/** Types and equipment that a definition led to. Only the latest few stay in memory. */
const visited: Model[] = []
const MAX_VISITED = 6
export const isVisited = (model: Model) => visited.includes(model)

/** Loads a file outside the player's own, read-only. Null when it is off limits. */
export async function visit(uri: string): Promise<Model | null> {
  const resource = monaco.Uri.parse(uri)
  const known = monaco.editor.getModel(resource)
  if (known) return known
  try {
    const file = await client.request<{ text: string }>('diner/read', { textDocument: { uri } })
    if (!file) return null
    // Someone else may have loaded it in the meantime.
    const model = monaco.editor.getModel(resource) ?? monaco.editor.createModel(file.text, 'typescript', resource)
    if (!visited.includes(model)) visited.push(model)
    const old = visited.findIndex((m) => m !== model && !m.isAttachedToEditor())
    if (visited.length > MAX_VISITED && old >= 0) visited.splice(old, 1)[0]!.dispose()
    return model
  } catch { return null }
}
