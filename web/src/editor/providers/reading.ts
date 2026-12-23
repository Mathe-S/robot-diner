/** Everything that explains code without changing it. */
import { toLspPosition, toMarkdown, toRange } from '../lsp/convert.ts'
import { LEGEND, type DocumentSymbol, type Hover, type InlayHint, type Location, type Range, type SignatureHelp } from '../lsp/protocol.ts'
import { ask, client, isOwn, openModels, visit } from '../lsp/typescript.ts'
import { monaco } from '../monaco/api.ts'
import { readableHover, shortDetail } from '../text/types.ts'

const at = (position: monaco.IPosition) => ({ position: toLspPosition(position) })
const { languages } = monaco

export const hover: monaco.languages.HoverProvider = {
  async provideHover(model, position, token) {
    const answer = await ask<Hover>('textDocument/hover', model, at(position), token)
    if (!answer) return null
    const parts = (Array.isArray(answer.contents) ? answer.contents : [answer.contents]).map((markup) => toMarkdown(markup)!.value)
    return { contents: parts.flatMap(readableHover).map((value) => ({ value })), ...(answer.range ? { range: toRange(answer.range) } : {}) }
  },
}

export const signatureHelp: monaco.languages.SignatureHelpProvider = {
  signatureHelpTriggerCharacters: ['(', ',', '<'],
  signatureHelpRetriggerCharacters: [')'],
  async provideSignatureHelp(model, position, token, context) {
    if (!isOwn(model)) return null
    const answer = await ask<SignatureHelp>('textDocument/signatureHelp', model, { ...at(position), context: { triggerKind: context.triggerKind, isRetrigger: context.isRetrigger, ...(context.triggerCharacter ? { triggerCharacter: context.triggerCharacter } : {}) } }, token)
    if (!answer?.signatures.length) return null
    const documented = <T extends { documentation?: Parameters<typeof toMarkdown>[0] }>({ documentation, ...rest }: T) => { const text = toMarkdown(documentation); return { ...rest, ...(text ? { documentation: text } : {}) } }
    return {
      value: {
        signatures: answer.signatures.map((signature) => ({
          ...documented(signature), label: shortDetail(signature.label),
          // As text and not as positions, because the label above got shorter.
          parameters: (signature.parameters ?? []).map((parameter) => ({ ...documented(parameter), label: shortDetail(typeof parameter.label === 'string' ? parameter.label : signature.label.slice(...parameter.label)) })),
        })),
        activeSignature: answer.activeSignature ?? 0, activeParameter: answer.activeParameter ?? 0,
      },
      dispose() {},
    }
  },
}

/** Definitions outside the day's files are loaded first, because Monaco can only show files it has. */
async function findDefinition(method: string, model: monaco.editor.ITextModel, position: monaco.Position, token: monaco.CancellationToken): Promise<monaco.languages.Location[] | null> {
  const found = await ask<Location[]>(method, model, at(position), token)
  if (!found?.length) return null
  const models = new Map(await Promise.all([...new Set(found.map(({ uri }) => uri))].map(async (uri) => [uri, await visit(uri)] as const)))
  return found.flatMap(({ uri, range }) => { const target = models.get(uri); return target ? [{ uri: target.uri, range: toRange(range) }] : [] })
}
export const definition: monaco.languages.DefinitionProvider = { provideDefinition: (model, position, token) => findDefinition('textDocument/definition', model, position, token) }
export const typeDefinition: monaco.languages.TypeDefinitionProvider = { provideTypeDefinition: (model, position, token) => findDefinition('textDocument/typeDefinition', model, position, token) }

export const references: monaco.languages.ReferenceProvider = {
  async provideReferences(model, position, context, token) {
    const found = await ask<Location[]>('textDocument/references', model, { ...at(position), context }, token)
    // Uses inside packages run into the hundreds. The player's own are the ones that matter.
    const own = new Map(openModels().map((m) => [m.uri.toString(), m.uri]))
    return (found ?? []).flatMap(({ uri, range }) => { const mine = own.get(monaco.Uri.parse(uri).toString()); return mine ? [{ uri: mine, range: toRange(range) }] : [] })
  },
}

export const highlights: monaco.languages.DocumentHighlightProvider = {
  async provideDocumentHighlights(model, position, token) {
    const found = await ask<{ range: Range; kind?: number }[]>('textDocument/documentHighlight', model, at(position), token)
    return found?.map(({ range, kind }) => ({ range: toRange(range), kind: (kind ?? 1) - 1 })) ?? null
  },
}

export const folding: monaco.languages.FoldingRangeProvider = {
  async provideFoldingRanges(model, _context, token) {
    const found = await ask<{ startLine: number; endLine: number; kind?: string }[]>('textDocument/foldingRange', model, {}, token)
    return found?.filter(({ startLine, endLine }) => endLine > startLine).map(({ startLine, endLine, kind }) => ({ start: startLine + 1, end: endLine + 1, ...(kind ? { kind: new languages.FoldingRangeKind(kind) } : {}) })) ?? null
  },
}

export const symbols: monaco.languages.DocumentSymbolProvider = {
  async provideDocumentSymbols(model, token) {
    const convert = ({ name, detail = '', kind, range, selectionRange, children }: DocumentSymbol): monaco.languages.DocumentSymbol =>
      ({ name, detail, kind: kind - 1, tags: [], range: toRange(range), selectionRange: toRange(selectionRange), children: children?.map(convert) ?? [] })
    return (await ask<DocumentSymbol[]>('textDocument/documentSymbol', model, {}, token))?.map(convert) ?? null
  },
}

const recolour = new monaco.Emitter<void>()
client.onReady(() => recolour.fire())
client.onRefresh(() => recolour.fire())
export const semanticTokens: monaco.languages.DocumentSemanticTokensProvider = {
  onDidChange: recolour.event,
  getLegend: () => LEGEND,
  async provideDocumentSemanticTokens(model, _lastResultId, token) {
    if (!isOwn(model)) return null
    const answer = await ask<{ data: number[] }>('textDocument/semanticTokens/full', model, {}, token)
    return answer ? { data: new Uint32Array(answer.data) } : null
  },
  releaseDocumentSemanticTokens() {},
}

export const inlayHints: monaco.languages.InlayHintsProvider = {
  onDidChangeInlayHints: recolour.event,
  async provideInlayHints(model, range, token) {
    if (!isOwn(model)) return null
    const found = await ask<InlayHint[]>('textDocument/inlayHint', model, { range: { start: { line: range.startLineNumber - 1, character: 0 }, end: { line: range.endLineNumber, character: 0 } } }, token)
    const short = (text: string) => (text.length > 40 ? `${text.slice(0, 39)}…` : text)
    const hints = (found ?? []).map(({ position, label, kind, paddingLeft, paddingRight }) => ({
      position: { lineNumber: position.line + 1, column: position.character + 1 }, label: short(typeof label === 'string' ? label : label.map((part) => part.value).join('')),
      ...(kind ? { kind } : {}), ...(paddingLeft ? { paddingLeft } : {}), ...(paddingRight ? { paddingRight } : {}),
    }))
    return { hints, dispose() {} }
  },
}
