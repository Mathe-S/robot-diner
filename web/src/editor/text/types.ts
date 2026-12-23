/** Mastra's types can fill a screen. These functions make them short enough to read. */

const OPEN = '<{('
const CLOSE = '>})'
/** Where the bracket at `start` ends. Arrows and quotes are not brackets. */
function endOf(type: string, start: number): number {
  let depth = 0
  for (let i = start; i < type.length; i++) {
    const c = type[i]!
    if (c === '"' || c === "'") { const end = type.indexOf(c, i + 1); if (end < 0) return -1; i = end; continue }
    if (OPEN.includes(c)) depth++
    else if (CLOSE.includes(c) && !(c === '>' && type[i - 1] === '=') && --depth === 0) return i
  }
  return -1
}

/** Puts small object types on one line: `{ orderId: string; dish: string }`. */
export function foldObjects(type: string, width = 72): string {
  let result = ''
  for (let i = 0; i < type.length; i++) {
    const end = type[i] === '{' ? endOf(type, i) : -1
    if (end < 0) { result += type[i]; continue }
    const inside = type.slice(i + 1, end)
    const flat = inside.trim().replace(/;$/, '').replace(/\s*\n\s*/g, ' ')
    if (inside.includes('\n') && flat.length <= width && !flat.includes('/*')) { result += flat ? `{ ${flat} }` : '{}'; i = end } else result += type[i]
  }
  return result
}
/** Replaces long lists of type arguments by an ellipsis. */
export function hideArguments(type: string, longest = 48): string {
  let result = ''
  for (let i = 0; i < type.length; i++) {
    const end = type[i] === '<' && /[\w$]/.test(type[i - 1] ?? '') ? endOf(type, i) : -1
    if (end < 0) { result += type[i]; continue }
    const inside = type.slice(i, end + 1)
    result += inside.length > longest ? '<…>' : inside
    i = end
  }
  return result
}

const LONG = 380
const FENCE = /^```(\w+)\n([^]*?)\n```\n?/

/** First a short form of the type, then the explanation, and the complete type at the end. */
export function readableHover(markdown: string): string[] {
  const match = FENCE.exec(markdown)
  if (!match) return [markdown]
  const fence = (code: string) => `\`\`\`${match[1]}\n${code}\n\`\`\``
  const folded = foldObjects(match[2]!)
  const rest = markdown.slice(match[0].length).trim()
  const docs = rest ? [rest] : []
  if (folded.length <= LONG && folded.split('\n').length <= 9) return [fence(folded), ...docs]
  const short = hideArguments(folded)
  return short === folded ? [fence(folded), ...docs] : [fence(short), ...docs, `The complete type:\n${fence(folded)}`]
}
/** The same for the type beside a suggestion and above a call. */
export const shortDetail = (detail: string) => hideArguments(foldObjects(detail))
