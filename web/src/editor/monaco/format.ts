import { minimalEdits } from '../text/edits.ts'
import { formatCode } from '../text/format.ts'
import { monaco } from './api.ts'

export function toOperations(model: monaco.editor.ITextModel, after: string): { range: monaco.Range; text: string }[] {
  return minimalEdits(model.getValue(), after).map(({ start, end, text }) => ({ range: monaco.Range.fromPositions(model.getPositionAt(start), model.getPositionAt(end)), text }))
}

/** Null when the code cannot be formatted, or when it changed while Prettier was busy. */
export async function formatEdits(model: monaco.editor.ITextModel, cursor?: monaco.IPosition | null) {
  const version = model.getVersionId()
  const result = await formatCode(model.getValue(), cursor ? model.getOffsetAt(cursor) : 0)
  if (!result || model.isDisposed() || model.getVersionId() !== version) return null
  return { edits: toOperations(model, result.code), cursor: result.cursor }
}

/** Formats as one step of the undo history, and keeps the cursor on the same piece of code. */
export async function formatModel(model: monaco.editor.ITextModel, editor?: monaco.editor.ICodeEditor) {
  const selection = editor?.getModel() === model ? editor.getSelection() : null
  const isPlainCursor = selection?.isEmpty() && editor!.getSelections()?.length === 1
  const result = await formatEdits(model, selection?.getPosition())
  if (!result?.edits.length) return
  model.pushStackElement()
  if (editor?.getModel() === model) {
    editor.executeEdits('format', result.edits)
    if (isPlainCursor) editor.setPosition(model.getPositionAt(result.cursor))
  } else model.pushEditOperations([], result.edits, () => null)
  model.pushStackElement()
}
