/** Between the protocol, which counts from 0, and Monaco, which counts from 1. */
import { monaco } from '../monaco/api.ts'
import type { Markup, Position, Range, TextEdit } from './protocol.ts'

export const toLspPosition = ({ lineNumber, column }: monaco.IPosition): Position => ({ line: lineNumber - 1, character: column - 1 })
export const toLspRange = (range: monaco.IRange): Range => ({ start: { line: range.startLineNumber - 1, character: range.startColumn - 1 }, end: { line: range.endLineNumber - 1, character: range.endColumn - 1 } })
export const toRange = ({ start, end }: Range): monaco.IRange => ({ startLineNumber: start.line + 1, startColumn: start.character + 1, endLineNumber: end.line + 1, endColumn: end.character + 1 })
export const toEdit = ({ range, newText }: TextEdit) => ({ range: toRange(range), text: newText })

/** TypeScript's documentation may link to pages, but never runs commands or HTML. */
export const toMarkdown = (markup: Markup | undefined): monaco.IMarkdownString | undefined =>
  markup === undefined ? undefined : { value: typeof markup === 'string' ? markup : markup.value }

const { CompletionItemKind: Kind } = monaco.languages
/** The protocol's numbers 1 to 25, in order. */
const KINDS = [Kind.Text, Kind.Method, Kind.Function, Kind.Constructor, Kind.Field, Kind.Variable, Kind.Class, Kind.Interface, Kind.Module, Kind.Property, Kind.Unit, Kind.Value, Kind.Enum, Kind.Keyword, Kind.Snippet, Kind.Color, Kind.File, Kind.Reference, Kind.Folder, Kind.EnumMember, Kind.Constant, Kind.Struct, Kind.Event, Kind.Operator, Kind.TypeParameter]
export const toKind = (kind = 1) => KINDS[kind - 1] ?? Kind.Text
