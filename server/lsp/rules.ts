/** What may pass between the editor and the language server. Unknown methods and fields never do. */
import type { Guard } from './guard.ts'

type Json = Record<string, unknown>
export type RpcId = number
export type Outgoing =
  | { do: 'forward'; message: Json; request?: { id: RpcId; method: string } }
  | { do: 'read'; id: RpcId; uri: string }
  | { do: 'refuse'; id: RpcId; reason: string }
  | { do: 'ignore' }

/** Questions about a file that change nothing. These also work on types and equipment. */
const READING = new Set([
  'textDocument/hover', 'textDocument/definition', 'textDocument/typeDefinition', 'textDocument/references', 'textDocument/documentHighlight',
  'textDocument/documentSymbol', 'textDocument/foldingRange', 'textDocument/selectionRange', 'textDocument/semanticTokens/full', 'textDocument/semanticTokens/range',
])
/** Questions that only make sense for code the player can change. */
const WRITING = new Set([
  'textDocument/completion', 'textDocument/signatureHelp', 'textDocument/diagnostic', 'textDocument/codeAction', 'textDocument/inlayHint',
  'textDocument/prepareRename', 'textDocument/rename',
])
const PARAMS = ['position', 'positions', 'range', 'context', 'newName']

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
const pick = (from: Json, keys: string[]) => Object.fromEntries(keys.filter((key) => key in from).map((key) => [key, from[key]]))

export function fromEditor(message: unknown, guard: Guard, root: { uri: string }): Outgoing {
  if (!isObject(message) || typeof message.method !== 'string') return { do: 'ignore' }
  const { method, id } = message
  const params = isObject(message.params) ? message.params : {}
  const document = isObject(params.textDocument) ? params.textDocument : {}

  if (id === undefined) {
    const note = (safe: Json): Outgoing => ({ do: 'forward', message: { jsonrpc: '2.0', method, params: safe } })
    if (method === 'initialized') return note({})
    if (method === '$/cancelRequest') return Number.isSafeInteger(params.id) ? note({ id: params.id }) : { do: 'ignore' }
    if (guard.access(document.uri) !== 'edit') return { do: 'ignore' }
    const { uri, version, text } = document
    if (method === 'textDocument/didClose') return note({ textDocument: { uri } })
    if (!Number.isSafeInteger(version)) return { do: 'ignore' }
    if (method === 'textDocument/didOpen' && typeof text === 'string') return note({ textDocument: { uri, languageId: 'typescript', version, text } })
    if (method === 'textDocument/didChange' && Array.isArray(params.contentChanges)) {
      const changes = params.contentChanges.filter(isObject).map((change) => pick(change, ['range', 'text']))
      return note({ textDocument: { uri, version }, contentChanges: changes })
    }
    return { do: 'ignore' }
  }

  if (!Number.isSafeInteger(id)) return { do: 'ignore' }
  const request = { id: id as RpcId, method }
  const ask = (safe: Json): Outgoing => ({ do: 'forward', request, message: { jsonrpc: '2.0', id, method, params: safe } })
  const refuse = (reason: string): Outgoing => ({ do: 'refuse', id: request.id, reason })

  if (method === 'initialize') {
    const capabilities = isObject(params.capabilities) ? params.capabilities : {}
    // The bridge answers questions about settings itself, and decides which folder is open.
    return ask({ processId: process.pid, rootUri: root.uri, capabilities: { ...capabilities, workspace: { configuration: true } } })
  }
  if (method === 'diner/read') return guard.access(document.uri) ? { do: 'read', id: request.id, uri: document.uri as string } : refuse('This file is not open to the editor.')
  if (method === 'completionItem/resolve') {
    const data = isObject(params.data) ? params.data : {}
    return typeof data.fileName === 'string' && guard.accessTo(data.fileName) === 'edit' ? ask(params) : refuse('This suggestion belongs to another file.')
  }
  const access = guard.access(document.uri)
  if (!(READING.has(method) ? access : WRITING.has(method) && access === 'edit')) return refuse('Not allowed for this file.')
  return ask({ textDocument: { uri: document.uri }, ...pick(params, PARAMS) })
}

const uriIn = (location: unknown) => (isObject(location) ? location.uri ?? location.targetUri : undefined)

/** True when every file in the edit is the player's, and no file is created, moved or deleted. */
export function staysHome(edit: unknown, guard: Guard): boolean {
  if (!isObject(edit)) return false
  const changes = isObject(edit.changes) ? Object.keys(edit.changes) : []
  const documents = Array.isArray(edit.documentChanges) ? edit.documentChanges : []
  if (documents.some((change) => !isObject(change) || 'kind' in change || !isObject(change.textDocument))) return false
  const uris = [...changes, ...documents.map((change) => (change.textDocument as Json).uri)]
  return uris.every((uri) => guard.access(uri) === 'edit')
}

/** Checks an answer on its way to the editor. Throws when nothing useful is left of it. */
export function toEditor(method: string, result: unknown, guard: Guard): unknown {
  switch (method) {
    case 'textDocument/definition':
    case 'textDocument/typeDefinition':
    case 'textDocument/references':
      return (Array.isArray(result) ? result : [result]).filter((location) => guard.access(uriIn(location)) !== null)
    case 'textDocument/rename':
      if (result !== null && !staysHome(result, guard)) throw new Error('This name is also used outside your own files, so it cannot be renamed here.')
      return result
    case 'textDocument/codeAction':
      return Array.isArray(result) ? result.filter((action) => isObject(action) && !action.command && staysHome(action.edit, guard)) : []
    default:
      return result
  }
}
