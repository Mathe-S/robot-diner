/** Finds the bracket that was never closed. TypeScript only notices much further down. */
export type Bracket = { bracket: string; line: number; column: number }
export type BracketTrouble = { kind: 'open' | 'extra' } & Bracket

const PAIRS: Record<string, string> = { ')': '(', ']': '[', '}': '{' }
export const closing: Record<string, string> = { '(': ')', '[': ']', '{': '}' }

/** Brackets in code, without the ones in text and comments. */
function* bracketsIn(text: string): Generator<Bracket & { indent: number }> {
  let line = 1
  let lineStart = 0
  let indent = 0
  /** For each open `${`, how many { are open inside it. */
  const templates: number[] = []
  const newLine = (i: number) => { line++; lineStart = i + 1; indent = /^[ \t]*/.exec(text.slice(lineStart, lineStart + 200))![0].length }
  indent = /^[ \t]*/.exec(text)![0].length

  const skipTemplate = (from: number): number => {
    for (let i = from; i < text.length; i++) {
      if (text[i] === '\\') i++
      else if (text[i] === '\n') newLine(i)
      else if (text[i] === '`') return i
      else if (text[i] === '$' && text[i + 1] === '{') { templates.push(0); return i + 1 }
    }
    return text.length
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (c === '\n') newLine(i)
    else if (c === '/' && text[i + 1] === '/') { while (i + 1 < text.length && text[i + 1] !== '\n') i++ }
    else if (c === '/' && text[i + 1] === '*') {
      for (i += 2; i < text.length && !(text[i] === '*' && text[i + 1] === '/'); i++) if (text[i] === '\n') newLine(i)
      i++
    } else if (c === "'" || c === '"') {
      // An unfinished text ends at the end of its line, as in TypeScript.
      while (i + 1 < text.length && text[i + 1] !== '\n' && text[i + 1] !== c) i += text[i + 1] === '\\' ? 2 : 1
      if (text[i + 1] === c) i++
    } else if (c === '`') i = skipTemplate(i + 1)
    else if (c === '}' && templates.at(-1) === 0) { templates.pop(); i = skipTemplate(i + 1) }
    else if (c in PAIRS || c in closing) {
      if (templates.length) templates[templates.length - 1]! += c === '{' ? 1 : c === '}' ? -1 : 0
      yield { bracket: c, line, column: i - lineStart + 1, indent }
    }
  }
}

export function findBracketTrouble(text: string): BracketTrouble | null {
  const stack: (Bracket & { indent: number })[] = []
  /** Pairs that match, but where the closing one is further left than the line that opened it. */
  let suspect: Bracket | null = null
  let trouble: BracketTrouble | null = null
  const at = (kind: 'open' | 'extra', { bracket, line, column }: Bracket): BracketTrouble => ({ kind, bracket, line, column })

  for (const next of bracketsIn(text)) {
    if (next.bracket in closing) { stack.push(next); continue }
    const wanted = PAIRS[next.bracket]
    if (stack.at(-1)?.bracket !== wanted) {
      const open = stack.at(-1)
      trouble = open && stack.some((b) => b.bracket === wanted) ? at('open', open) : at('extra', next)
      break
    }
    const open = stack.pop()!
    if (!suspect && next.line > open.line && next.indent < open.indent) suspect = open
  }
  trouble ??= stack.length ? at('open', stack.at(-1)!) : null
  // Later brackets can close the wrong one. The indentation shows which one was meant.
  return trouble && suspect ? at('open', suspect) : trouble
}
