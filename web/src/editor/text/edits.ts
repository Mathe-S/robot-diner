/** The smallest set of changes from one text to another, so cursors, folds and marks stay where they are. */
export type TextEdit = { start: number; end: number; text: string }

const linesOf = (text: string) => text.match(/[^\n]*\n|[^\n]+$/g) ?? []
const MAX_TABLE = 4_000_000

export function minimalEdits(before: string, after: string): TextEdit[] {
  if (before === after) return []
  const a = linesOf(before)
  const b = linesOf(after)
  let head = 0
  while (head < a.length && head < b.length && a[head] === b[head]) head++
  let tail = 0
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++
  const rows = a.length - head - tail
  const columns = b.length - head - tail
  let offset = a.slice(0, head).join('').length
  if (rows * columns > MAX_TABLE) return [trim(before, { start: offset, end: before.length - a.slice(a.length - tail).join('').length, text: b.slice(head, b.length - tail).join('') })]

  // Longest common subsequence of lines, counted from the end.
  const width = columns + 1
  const table = new Uint32Array((rows + 1) * width)
  for (let i = rows - 1; i >= 0; i--) for (let j = columns - 1; j >= 0; j--) {
    table[i * width + j] = a[head + i] === b[head + j] ? table[(i + 1) * width + j + 1]! + 1 : Math.max(table[(i + 1) * width + j]!, table[i * width + j + 1]!)
  }
  const edits: TextEdit[] = []
  let open: TextEdit | null = null
  const close = () => { if (open) edits.push(trim(before, open)); open = null }
  for (let i = 0, j = 0; i < rows || j < columns;) {
    if (i < rows && j < columns && a[head + i] === b[head + j]) { close(); offset += a[head + i]!.length; i++; j++; continue }
    open ??= { start: offset, end: offset, text: '' }
    if (j < columns && (i === rows || table[i * width + j + 1]! >= table[(i + 1) * width + j]!)) open.text += b[head + j++]
    else { offset += a[head + i]!.length; open.end = offset; i++ }
  }
  close()
  return edits
}

function trim(before: string, { start, end, text }: TextEdit): TextEdit {
  let from = 0
  while (start + from < end && from < text.length && before[start + from] === text[from]) from++
  let to = 0
  while (end - to > start + from && text.length - to > from && before[end - 1 - to] === text[text.length - 1 - to]) to++
  return { start: start + from, end: end - to, text: text.slice(from, text.length - to) }
}
export const applyEdits = (text: string, edits: TextEdit[]) => [...edits].sort((x, y) => y.start - x.start).reduce((all, e) => all.slice(0, e.start) + e.text + all.slice(e.end), text)
