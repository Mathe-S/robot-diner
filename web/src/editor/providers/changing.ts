/** Renaming and quick fixes. They may only change the files that are open here. */
import { toEdit, toLspPosition, toLspRange, toRange } from '../lsp/convert.ts'
import type { CodeAction, Diagnostic, Location, Range, WorkspaceEdit } from '../lsp/protocol.ts'
import { ask, askOrThrow, isOwn, openModels } from '../lsp/typescript.ts'
import { LANGUAGE, monaco } from '../monaco/api.ts'
import { suggestedName } from '../../../../shared/friendly.ts'
import { formatEdits } from '../monaco/format.ts'
import { complaintOf, diagnosticsOf } from './diagnostics.ts'
import { importRank } from '../text/suggestions.ts'

/** Null when the edit reaches a file that is not open in this editor. */
function toWorkspaceEdit(edit: WorkspaceEdit): monaco.languages.WorkspaceEdit | null {
  const own = new Map(openModels().map((model) => [model.uri.toString(), model]))
  const files = [...Object.entries(edit.changes ?? {}), ...(edit.documentChanges ?? []).map(({ textDocument, edits }) => [textDocument.uri, edits] as const)]
  const edits: monaco.languages.IWorkspaceTextEdit[] = []
  for (const [uri, changes] of files) {
    const model = own.get(monaco.Uri.parse(uri).toString())
    if (!model) return null
    for (const change of changes) edits.push({ resource: model.uri, versionId: model.getVersionId(), textEdit: toEdit(change) })
  }
  return { edits }
}

const NOT_YOURS = 'This name comes from a package or from the diner, so you cannot rename it.'
export const rename: monaco.languages.RenameProvider = {
  async resolveRenameLocation(model, position, token) {
    const nowhere = { range: monaco.Range.fromPositions(position), text: '' }
    if (!isOwn(model)) return { ...nowhere, rejectReason: 'This file can only be read.' }
    try {
      const found = await askOrThrow<{ range: Range; placeholder?: string } | Range>('textDocument/prepareRename', model, { position: toLspPosition(position) }, token)
      if (!found) return { ...nowhere, rejectReason: 'There is nothing to rename here.' }
      // TypeScript would offer to rename imported names too, and then reach into the package.
      const sources = await ask<Location[]>('textDocument/definition', model, { position: toLspPosition(position) }, token)
      const own = new Set(openModels().map((m) => m.uri.toString()))
      if (sources?.length && !sources.some(({ uri }) => own.has(monaco.Uri.parse(uri).toString()))) return { ...nowhere, rejectReason: NOT_YOURS }
      const range = toRange('range' in found ? found.range : found)
      return { range, text: ('range' in found && found.placeholder) || model.getValueInRange(range) }
    } catch { return { ...nowhere, rejectReason: NOT_YOURS } }
  },
  async provideRenameEdits(model, position, newName, token) {
    if (!/^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(newName)) return { edits: [], rejectReason: `"${newName}" cannot be a name. Use letters, digits and _, and start with a letter.` }
    try {
      const found = await askOrThrow<WorkspaceEdit>('textDocument/rename', model, { position: toLspPosition(position), newName }, token)
      return (found && toWorkspaceEdit(found)) ?? { edits: [], rejectReason: found ? NOT_YOURS : 'There is nothing to rename here.' }
    } catch (error) { return { edits: [], rejectReason: error instanceof Error && error.message ? error.message : NOT_YOURS } }
  },
}

export const codeActions: monaco.languages.CodeActionProvider = {
  async provideCodeActions(model, range, context, token) {
    if (!isOwn(model)) return null
    const all = diagnosticsOf(model)
    let here: Diagnostic[] = all.filter((found) => monaco.Range.areIntersectingOrTouching(toRange(found.range), range))
    // Asked for by hand, a fix further along the same line is welcome too.
    if (!here.length && context.trigger === monaco.languages.CodeActionTriggerType.Invoke && !context.only?.startsWith('source')) here = all.filter((found) => found.range.start.line === range.startLineNumber - 1)
    // Code that is only waiting to be formatted or explained has nothing to fix.
    if (!here.length && !context.only?.startsWith('source')) return null
    const actions: monaco.languages.CodeAction[] = []
    for (const diagnostic of here) {
      const name = suggestedName(complaintOf(diagnostic))
      if (!name) continue
      const wrong = model.getValueInRange(toRange(diagnostic.range))
      if (!/^['"]?[\w$]+['"]?$/.test(wrong)) continue
      actions.push({
        title: `Change to ${name}`, kind: 'quickfix', isPreferred: true,
        edit: { edits: [{ resource: model.uri, versionId: model.getVersionId(), textEdit: { range: toRange(diagnostic.range), text: name } }] },
      })
    }
    const found = await ask<CodeAction[]>('textDocument/codeAction', model, { range: here[0] && !context.only?.startsWith('source') ? here[0].range : toLspRange(range), context: { diagnostics: here, triggerKind: context.trigger, ...(context.only ? { only: [context.only] } : {}) } }, token)
    const [file = '', slug = ''] = model.uri.path.split('/').reverse()
    const ranked = (found ?? []).flatMap((action) => {
      const from = /^(?:Add|Update) import from "(.+)"$/.exec(action.title)?.[1]
      const rank = from === undefined ? 0 : importRank(from, '', { file, slug })
      const edit = action.edit && toWorkspaceEdit(action.edit)
      return rank === null || !edit ? [] : [{ rank, action: { title: from === undefined ? action.title : `Import from ${from}`, kind: action.kind ?? 'quickfix', edit, isPreferred: from !== undefined && rank < 25 } }]
    }).sort((a, b) => a.rank - b.rank)
    return { actions: [...actions, ...ranked.map(({ action }) => action)], dispose() {} }
  },
}

/** Lets "Format Document" in the menu and its usual shortcut work. */
export const formatting: monaco.languages.DocumentFormattingEditProvider = {
  displayName: 'Prettier',
  provideDocumentFormattingEdits: async (model) => (isOwn(model) ? (await formatEdits(model))?.edits ?? [] : []),
}
export const forOwnFiles: monaco.languages.LanguageFilter = { language: LANGUAGE, scheme: 'file' }
