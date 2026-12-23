/** The small part of the Language Server Protocol that this editor uses. Lines and characters count from 0. */
export type Position = { line: number; character: number }
export type Range = { start: Position; end: Position }
export type Location = { uri: string; range: Range }
export type TextEdit = { range: Range; newText: string }
export type Markup = string | { kind: string; value: string }
export type WorkspaceEdit = { changes?: Record<string, TextEdit[]>; documentChanges?: { textDocument: { uri: string }; edits: TextEdit[] }[] }

type EditRange = Range | { insert: Range; replace: Range }
export type CompletionItem = {
  label: string
  labelDetails?: { detail?: string; description?: string }
  kind?: number
  tags?: number[]
  detail?: string
  documentation?: Markup
  sortText?: string
  filterText?: string
  insertText?: string
  insertTextFormat?: number
  textEdit?: { newText: string } & ({ range: Range } | { insert: Range; replace: Range })
  additionalTextEdits?: TextEdit[]
  commitCharacters?: string[]
  data?: { autoImport?: { moduleSpecifier?: string } }
}
export type CompletionList = { isIncomplete: boolean; items: CompletionItem[]; itemDefaults?: { editRange?: EditRange; insertTextFormat?: number } }
export type Hover = { contents: Markup | Markup[]; range?: Range }
export type SignatureHelp = {
  signatures: { label: string; documentation?: Markup; parameters?: { label: string | [number, number]; documentation?: Markup }[]; activeParameter?: number }[]
  activeSignature?: number
  activeParameter?: number
}
/** severity: 1 error, 2 warning, 3 info, 4 hint. tags: 1 unused, 2 deprecated. */
export type Diagnostic = { range: Range; severity?: number; code?: number | string; message: string; source?: string; tags?: number[] }
export type CodeAction = { title: string; kind?: string; isPreferred?: boolean; edit?: WorkspaceEdit }
export type DocumentSymbol = { name: string; detail?: string; kind: number; range: Range; selectionRange: Range; children?: DocumentSymbol[] }
export type InlayHint = { position: Position; label: string | { value: string }[]; kind?: number; paddingLeft?: boolean; paddingRight?: boolean }
export type Legend = { tokenTypes: string[]; tokenModifiers: string[] }
export type ServerCapabilities = { semanticTokensProvider?: { legend: Legend } }

const TOKEN_TYPES = ['namespace', 'class', 'enum', 'interface', 'struct', 'typeParameter', 'type', 'parameter', 'variable', 'property', 'enumMember', 'decorator', 'event', 'function', 'method', 'macro', 'comment', 'string', 'keyword', 'number', 'regexp', 'operator']
const TOKEN_MODIFIERS = ['declaration', 'definition', 'readonly', 'static', 'deprecated', 'abstract', 'async', 'modification', 'documentation', 'defaultLibrary']
export const LEGEND: Legend = { tokenTypes: TOKEN_TYPES, tokenModifiers: TOKEN_MODIFIERS }

/** What this editor can show. TypeScript shapes its answers to fit. */
export const CAPABILITIES = {
  textDocument: {
    diagnostic: {},
    publishDiagnostics: { tagSupport: { valueSet: [1, 2] } },
    completion: {
      contextSupport: true,
      completionList: { itemDefaults: ['editRange', 'insertTextFormat'] },
      completionItem: { snippetSupport: true, labelDetailsSupport: true, insertReplaceSupport: true, documentationFormat: ['markdown'], tagSupport: { valueSet: [1] }, resolveSupport: { properties: ['documentation', 'detail', 'additionalTextEdits'] } },
    },
    hover: { contentFormat: ['markdown'] },
    signatureHelp: { contextSupport: true, signatureInformation: { documentationFormat: ['markdown'], parameterInformation: { labelOffsetSupport: true }, activeParameterSupport: true } },
    documentSymbol: { hierarchicalDocumentSymbolSupport: true },
    foldingRange: { lineFoldingOnly: true },
    rename: { prepareSupport: true },
    codeAction: { isPreferredSupport: true, codeActionLiteralSupport: { codeActionKind: { valueSet: ['quickfix', 'source'] } } },
    semanticTokens: { requests: { full: true }, ...LEGEND, formats: ['relative'] },
  },
}
