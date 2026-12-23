import { toEdit, toKind, toLspPosition, toMarkdown, toRange } from '../lsp/convert.ts'
import type { CompletionItem, CompletionList } from '../lsp/protocol.ts'
import { ask, client, isOwn } from '../lsp/typescript.ts'
import { monaco } from '../monaco/api.ts'
import { importEdits, SNIPPETS } from '../text/snippets.ts'
import { favouriteOrder, importRank, isInternal, RARE } from '../text/suggestions.ts'
import { shortDetail } from '../text/types.ts'

type Suggestion = monaco.languages.CompletionItem & { source?: CompletionItem }
type Ranges = monaco.languages.CompletionItemRanges
const { languages } = monaco

const placeOf = (model: monaco.editor.ITextModel) => { const [file = '', slug = ''] = model.uri.path.split('/').reverse(); return { file, slug } }
const two = (n: number) => String(n).padStart(2, '0')

function toSuggestion(item: CompletionItem, defaults: CompletionList['itemDefaults'], fallback: Ranges, rank: number, sortText: string): Suggestion {
  const given = item.textEdit ? ('range' in item.textEdit ? item.textEdit.range : item.textEdit) : defaults?.editRange
  const range = !given ? fallback : 'insert' in given ? { insert: toRange(given.insert), replace: toRange(given.replace) } : toRange(given)
  const isImport = item.data?.autoImport !== undefined
  return {
    label: { label: item.label, ...item.labelDetails },
    kind: toKind(item.kind),
    insertText: item.textEdit?.newText ?? item.insertText ?? item.label,
    range,
    sortText: `${sortText}${two(rank)}`,
    ...(item.filterText ? { filterText: item.filterText } : {}),
    ...(item.detail ? { detail: item.detail } : {}),
    ...(item.tags?.includes(1) ? { tags: [languages.CompletionItemTag.Deprecated] } : {}),
    ...(item.insertTextFormat === 2 ? { insertTextRules: languages.CompletionItemInsertTextRule.InsertAsSnippet } : {}),
    ...(item.additionalTextEdits ? { additionalTextEdits: item.additionalTextEdits.map(toEdit) } : {}),
    // A dot after a known name accepts it. Anything more surprises people while they type a new name.
    ...(isImport ? {} : { commitCharacters: ['.'] }),
    source: item,
  }
}

/** Snippets make sense where a new statement starts, and nowhere else. */
function snippetsAt(model: monaco.editor.ITextModel, position: monaco.Position, range: Ranges): Suggestion[] {
  const before = model.getLineContent(position.lineNumber).slice(0, position.column - 1)
  if (!/^\w*$/.test(before)) return []
  const text = model.getValue()
  const { file } = placeOf(model)
  return SNIPPETS.filter(({ onlyIn }) => (onlyIn ?? file) === file).map(({ label, about, body, needs }) => ({
    label: { label, description: 'snippet' }, kind: languages.CompletionItemKind.Snippet, detail: about, insertText: body, range,
    insertTextRules: languages.CompletionItemInsertTextRule.InsertAsSnippet, sortText: '0', filterText: label,
    documentation: { value: `\`\`\`typescript\n${body.replace(/\$\{\d+:([^{}]*)\}/g, '$1').replace(/\$\{\d+:(.*?)\}/g, '$1').replace(/\$\d/g, '')}\n\`\`\`` },
    additionalTextEdits: importEdits(text, needs).map((edit) => ({ range: monaco.Range.fromPositions(model.getPositionAt(edit.start), model.getPositionAt(edit.end)), text: edit.text })),
  }))
}

export const completion: monaco.languages.CompletionItemProvider = {
  triggerCharacters: ['.', '"', "'", '`', '/', '@', '<', '#'],
  async provideCompletionItems(model, position, context, token) {
    if (!isOwn(model)) return null
    const word = model.getWordUntilPosition(position)
    const whole = model.getWordAtPosition(position)
    const insert = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, position.column)
    const range: Ranges = { insert, replace: insert.setEndPosition(position.lineNumber, Math.max(position.column, whole?.endColumn ?? 0)) }
    const snippets = context.triggerCharacter ? [] : snippetsAt(model, position, range)
    const answer = await ask<CompletionList | CompletionItem[]>('textDocument/completion', model, {
      position: toLspPosition(position),
      context: { triggerKind: context.triggerKind + 1, ...(context.triggerCharacter ? { triggerCharacter: context.triggerCharacter } : {}) },
    }, token)
    if (!answer) return snippets.length ? { suggestions: snippets } : null
    const { items, isIncomplete, itemDefaults } = Array.isArray(answer) ? { items: answer, isIncomplete: false, itemDefaults: undefined } : answer

    const here = placeOf(model)
    const wantsInternal = word.word.startsWith('_')
    const favourite = favouriteOrder(items.filter((item) => !item.data?.autoImport).map((item) => item.label.replace(/\?$/, '')))
    /** The best place to import each name from. The others only get in the way. */
    const best = new Map<string, { item: CompletionItem; rank: number }>()
    const suggestions: Suggestion[] = snippets
    const typed = word.word.toLowerCase()
    let hasImports = false
    for (const item of items) {
      if (isInternal(item.label) && !wantsInternal) continue
      const from = item.data?.autoImport?.moduleSpecifier
      if (from === undefined) {
        // TypeScript puts every optional name last. Favourites such as resumeData come first all the same.
        const place = favourite(item.label.replace(/\?$/, ''))
        suggestions.push(toSuggestion(item, itemDefaults, range, place ?? 0, place === null ? item.sortText ?? '15' : '10'))
        continue
      }
      hasImports = true
      const rank = importRank(from, item.label, here)
      // Less common ones only when you clearly type their name, not for every similar word.
      if (rank !== null && rank >= RARE && !item.label.toLowerCase().startsWith(typed)) continue
      if (rank !== null && rank < (best.get(item.label)?.rank ?? Infinity)) best.set(item.label, { item, rank })
    }
    for (const { item, rank } of best.values()) suggestions.push(toSuggestion(item, itemDefaults, range, rank, '16'))
    return { suggestions, incomplete: isIncomplete || hasImports }
  },
  async resolveCompletionItem(item: Suggestion, token) {
    if (!item.source) return item
    try {
      const more = await client.request<CompletionItem>('completionItem/resolve', item.source, token)
      if (!more) return item
      const documentation = toMarkdown(more.documentation)
      return {
        ...item,
        ...(more.detail ? { detail: shortDetail(more.detail) } : {}),
        ...(documentation ? { documentation } : {}),
        ...(more.additionalTextEdits ? { additionalTextEdits: more.additionalTextEdits.map(toEdit) } : {}),
      }
    } catch { return item }
  },
}
