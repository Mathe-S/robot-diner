/** Asks TypeScript for mistakes after each pause in typing, and shows them in plain words. */
import { toRange } from '../lsp/convert.ts'
import type { Diagnostic } from '../lsp/protocol.ts'
import { ask, client, isOwn, openModels } from '../lsp/typescript.ts'
import { monaco } from '../monaco/api.ts'
import { explain, worthFixing, type Complaint } from '../../../../shared/friendly.ts'

export const OWNER = 'typescript'
const PAUSE = 350
const { MarkerSeverity, MarkerTag } = monaco
const SEVERITIES = [MarkerSeverity.Error, MarkerSeverity.Warning, MarkerSeverity.Info, MarkerSeverity.Hint]

const latest = new WeakMap<monaco.editor.ITextModel, Diagnostic[]>()
/** What TypeScript said last, in its own words. Quick fixes need the originals. */
export const diagnosticsOf = (model: monaco.editor.ITextModel) => latest.get(model) ?? []
export const complaintOf = ({ code, message, range }: Diagnostic): Complaint => ({ code: Number(code) || 0, message, line: range.start.line + 1, column: range.start.character + 1 })

function toMarkers(model: monaco.editor.ITextModel, found: Diagnostic[]): monaco.editor.IMarkerData[] {
  const text = model.getValue()
  return worthFixing(found.map((diagnostic) => ({ ...complaintOf(diagnostic), diagnostic }))).map(({ diagnostic, ...complaint }) => {
    const { severity = 1, tags, range, code, message } = diagnostic
    return {
      ...toRange(range), severity: SEVERITIES[severity - 1] ?? MarkerSeverity.Error,
      message: severity === 1 ? explain(complaint, text) : message,
      ...(code === undefined ? {} : { code: `TS${code}` }),
      ...(tags ? { tags: tags.map((tag) => (tag === 1 ? MarkerTag.Unnecessary : MarkerTag.Deprecated)) } : {}),
    }
  })
}

let timer: ReturnType<typeof setTimeout> | undefined
let running: monaco.CancellationTokenSource | undefined

async function check() {
  running?.dispose(true)
  const mine = (running = new monaco.CancellationTokenSource())
  // One change can break another file, so all of them are looked at again.
  await Promise.all(openModels().map(async (model) => {
    const version = model.getVersionId()
    const report = await ask<{ kind: string; items?: Diagnostic[] }>('textDocument/diagnostic', model, {}, mine.token)
    if (!report?.items || mine.token.isCancellationRequested || !isOwn(model) || model.getVersionId() !== version) return
    latest.set(model, report.items)
    monaco.editor.setModelMarkers(model, OWNER, toMarkers(model, report.items))
  }))
}
export function checkSoon(pause = PAUSE) {
  clearTimeout(timer)
  timer = setTimeout(() => void check(), pause)
}
client.onReady(() => checkSoon(0))
client.onRefresh(() => checkSoon())
