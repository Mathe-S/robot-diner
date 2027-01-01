/** Finds the function around the cursor that Mastra calls, and what that function gets. Works on unfinished code too. */
import type { TextEdit } from './edits.ts'
import { KINDS, type Gift, type Item, type Kind, type KindName } from './kinds.ts'

type Span = { start: number; end: number }
type Param = Span & { /** For { a, b }: each name in it, and what it is called in the code. */ names: Map<string, string> | null; parts: Span[] }
type Found = Span & { kind: KindName; /** After the opening bracket. Null for `ctx => ...`. */ inside: number | null; params: Param[]; /** The createStep(...) or createTool(...) around it. */ call: Span | null }

export type HereItem = Item & { /** How to write it in this function, or null when it still has to be added. */ use: string | null; canAdd: boolean }
export type HereGift = Omit<Gift, 'items'> & { items: HereItem[] }
export type Here = Omit<Kind, 'gifts'> & { kind: KindName; /** The name of the step or tool. */ owner: string | null; gifts: HereGift[] }

const CLOSE: Record<string, string> = { '(': ')', '[': ']', '{': '}' }
const NAME = /^[\w$]+$/

/** The same code with text and comments blanked out, so every place stays where it was. */
export function mask(text: string): string {
  const out = text.split('')
  const blank = (from: number, to: number, by: string) => { for (let i = from; i < Math.min(to, out.length); i++) if (out[i] !== '\n') out[i] = by }
  /** For each open `${`, how many { are open inside it. */
  const templates: number[] = []
  const template = (from: number): number => {
    let i = from
    for (; i < text.length; i++) {
      if (text[i] === '\\') i++
      else if (text[i] === '`') { i++; break }
      else if (text[i] === '$' && text[i + 1] === '{') { templates.push(0); i += 2; break }
    }
    blank(from, i, "'")
    return i
  }
  for (let i = 0; i < text.length;) {
    const c = text[i]!
    if (c === '/' && (text[i + 1] === '/' || text[i + 1] === '*')) {
      const end = text[i + 1] === '/' ? text.indexOf('\n', i) : text.indexOf('*/', i + 2) + 2
      const to = end < i + 2 ? text.length : end
      blank(i, to, ' ')
      i = to
    } else if (c === "'" || c === '"') {
      let to = i + 1
      while (to < text.length && text[to] !== c && text[to] !== '\n') to += text[to] === '\\' ? 2 : 1
      if (text[to] === c) to++
      blank(i, to, "'")
      i = to
    } else if (c === '`') { out[i] = "'"; i = template(i + 1) }
    else if (c === '}' && templates.at(-1) === 0) { templates.pop(); out[i] = "'"; i = template(i + 1) }
    else {
      if (templates.length && (c === '{' || c === '}')) templates[templates.length - 1]! += c === '{' ? 1 : -1
      i++
    }
  }
  return out.join('')
}

/** The place of the bracket that closes this one, or the end of the code. */
function closeOf(code: string, open: number): number {
  let depth = 0
  for (let i = open; i < code.length; i++) {
    if (code[i]! in CLOSE) depth++
    else if (')]}'.includes(code[i]!) && --depth === 0) return i
  }
  return code.length
}
function openOf(code: string, close: number): number {
  let depth = 0
  for (let i = close; i >= 0; i--) {
    if (')]}'.includes(code[i]!)) depth++
    else if (code[i]! in CLOSE && --depth === 0) return i
  }
  return -1
}
/** The nearest bracket that is still open at this place. */
function around(code: string, at: number): number {
  let depth = 0
  for (let i = at - 1; i >= 0; i--) {
    if (')]}'.includes(code[i]!)) depth++
    else if (code[i]! in CLOSE && depth-- === 0) return i
  }
  return -1
}
const skip = (code: string, at: number) => at + /^\s*/.exec(code.slice(at))![0].length
/** The end of the code before this place, without the space in between. */
const back = (code: string, at: number) => code.slice(0, at).trimEnd().length

/** The parts between commas, without those inside other brackets. */
function split(code: string, from: number, to: number, hasTypes = false): Span[] {
  const parts: Span[] = []
  let depth = 0
  let start = from
  for (let i = from; i <= to; i++) {
    const c = code[i]
    if (i === to || (c === ',' && depth === 0)) {
      const span = { start: skip(code, start), end: back(code, i) }
      if (span.start < span.end) parts.push(span)
      start = i + 1
    } else if (c! in CLOSE || (hasTypes && c === '<')) depth++
    else if (')]}'.includes(c!) || (hasTypes && c === '>' && code[i - 1] !== '=')) depth--
  }
  return parts
}
function paramOf(code: string, span: Span): Param {
  if (code[span.start] !== '{') return { ...span, names: null, parts: [] }
  const parts = split(code, span.start + 1, Math.min(closeOf(code, span.start), span.end))
  const names = new Map(parts.flatMap((part): [string, string][] => {
    const [, name, , other] = /^([\w$]+)\s*(:\s*([\w$]+)?)?/.exec(code.slice(part.start, part.end)) ?? []
    return name ? [[name, other ?? name]] : []
  }))
  return { ...span, names, parts }
}

/** The function that starts here, if one does. */
function functionAt(code: string, at: number, isMethod = false): Omit<Found, 'kind' | 'call'> | null {
  const head = /^\s*(?:async\b\s*)?(?:function\b\s*[\w$]*\s*)?/.exec(code.slice(at))![0]
  const from = at + head.length
  const start = skip(code, at)
  const bare = /^([\w$]+)\s*=>/.exec(code.slice(from))
  if (bare) return { start, end: bodyEnd(code, from + bare[0].length), inside: null, params: [{ start: from, end: from + bare[1]!.length, names: null, parts: [] }] }
  if (code[from] !== '(') return null
  const close = closeOf(code, from)
  const rest = code.slice(close + 1)
  const isBlock = isMethod || head.includes('function')
  const next = isBlock ? /^\s*(?::[^{]*)?\{/.exec(rest) : /^\s*(?::[^;]*?)?=>/.exec(rest)
  if (!next) return null
  const body = close + 1 + next[0].length
  return { start, end: isBlock ? closeOf(code, body - 1) + 1 : bodyEnd(code, body), inside: from + 1, params: split(code, from + 1, close, true).map((span) => paramOf(code, span)) }
}
/** An arrow function ends at the next comma or closing bracket that is not its own. */
function bodyEnd(code: string, from: number): number {
  for (let i = skip(code, from); i < code.length; i++) {
    if (code[i]! in CLOSE) i = closeOf(code, i)
    else if (',)]};'.includes(code[i]!)) return i
  }
  return code.length
}

/** For `createWorkflow(...).then(...).map(`, the name that the chain starts with. */
function chainStart(code: string, dot: number): string | null {
  for (let at = back(code, dot); at > 0;) {
    if (code[at - 1] === ')') at = back(code, openOf(code, at - 1))
    const name = /([\w$]+)\s*(?:<[^()]*>)?$/.exec(code.slice(Math.max(0, at - 400), at))
    if (!name) return null
    at = back(code, at - name[0].length)
    if (code[at - 1] !== '.') return name[1]!
    at = back(code, at - 1)
  }
  return null
}
/** The call whose first value is the object around this place, such as createStep({ ... }). */
function callAround(code: string, at: number): (Span & { name: string; object: number }) | null {
  const object = around(code, at)
  const open = back(code, object) - 1
  if (object < 0 || code[object] !== '{' || code[open] !== '(') return null
  const name = /([\w$]+)\s*(?:<[^()]*>)?$/.exec(code.slice(Math.max(0, open - 400), open))
  return name && { name: name[1]!, start: open - name[0].length, end: closeOf(code, open) + 1, object }
}

const OPTIONS: Record<string, { kind: KindName; of?: string }[]> = {
  execute: [{ kind: 'step', of: 'createStep' }, { kind: 'tool', of: 'createTool' }],
  instructions: [{ kind: 'option', of: 'Agent' }], tools: [{ kind: 'option', of: 'Agent' }], model: [{ kind: 'option', of: 'Agent' }],
  processInput: [{ kind: 'input' }], processOutputResult: [{ kind: 'output' }],
  requireToolApproval: [{ kind: 'approval' }], messageFilter: [{ kind: 'filter' }],
}
const CHAINS: Record<string, { kind: KindName; of: string }> = {
  map: { kind: 'map', of: 'createWorkflow' }, branch: { kind: 'condition', of: 'createWorkflow' }, dowhile: { kind: 'loop', of: 'createWorkflow' }, dountil: { kind: 'loop', of: 'createWorkflow' },
  preprocess: { kind: 'score', of: 'createScorer' }, analyze: { kind: 'score', of: 'createScorer' }, generateScore: { kind: 'score', of: 'createScorer' }, generateReason: { kind: 'reason', of: 'createScorer' },
}
const OPTION = new RegExp(`(?<![.\\w$])(${Object.keys(OPTIONS).join('|')})\\s*(:|(?=\\())`, 'g')
const CHAIN = new RegExp(`\\.\\s*(${Object.keys(CHAINS).join('|')})\\s*\\(`, 'g')

/** Every function in the code that Mastra or the test kitchen calls. */
function functionsIn(code: string): Found[] {
  const found: Found[] = []
  const add = (kind: KindName, start: number, made: ReturnType<typeof functionAt>, call: Span | null = null) => { if (made) found.push({ ...made, start, kind, call }) }
  for (const match of code.matchAll(OPTION)) {
    const call = callAround(code, match.index)
    const rule = OPTIONS[match[1]!]!.find(({ of }) => !of || of === call?.name)
    if (rule) add(rule.kind, match.index, functionAt(code, match.index + match[0].length, match[2] !== ':'), rule.of ? call : null)
  }
  for (const match of code.matchAll(CHAIN)) {
    const { kind, of } = CHAINS[match[1]!]!
    if (chainStart(code, match.index) !== of) continue
    const open = match.index + match[0].length - 1
    const values = split(code, open + 1, closeOf(code, open))
    if (kind === 'condition') {
      const list = values[0]
      if (!list || code[list.start] !== '[') continue
      for (const pair of split(code, list.start + 1, closeOf(code, list.start))) if (code[pair.start] === '[') add(kind, pair.start, functionAt(code, pair.start + 1))
    } else {
      const value = kind === 'loop' ? values[1] : values[0]
      if (value) add(kind, match.index, functionAt(code, value.start))
    }
  }
  for (const match of code.matchAll(/(?<![.\w$])check\s*\(/g)) {
    const open = match.index + match[0].length - 1
    const last = split(code, open + 1, closeOf(code, open)).at(-1)
    if (last) add('check', match.index, functionAt(code, last.start))
  }
  return found
}
function functionAround(code: string, offset: number): Found | null {
  const has = (span: Span) => span.start <= offset && offset <= span.end
  const nearest = (list: Found[], sizeOf: (one: Found) => Span) => list.filter((one) => has(sizeOf(one))).sort((a, b) => (sizeOf(a).end - sizeOf(a).start) - (sizeOf(b).end - sizeOf(b).start))[0]
  const all = functionsIn(code)
  // Elsewhere in a step or a tool, its execute is the one that you want to know about.
  return nearest(all, (one) => one) ?? nearest(all.filter(({ kind }) => kind === 'step' || kind === 'tool'), (one) => one.call!) ?? null
}

/** The names in `inputSchema: z.object({ ... })`, also when the schema has a name of its own. */
function inputNames(code: string, call: Span): string[] | null {
  const object = code.indexOf('{', call.start)
  const option = split(code, object + 1, closeOf(code, object)).map((part) => /^inputSchema\s*:\s*([\s\S]*)$/.exec(code.slice(part.start, part.end))?.[1]).find(Boolean)
  if (!option) return null
  const named = NAME.test(option) ? new RegExp(`\\bconst\\s+${option.replaceAll('$', '\\$')}\\s*=\\s*`).exec(code) : null
  const value = named ? code.slice(named.index + named[0].length) : option
  const start = /^z\s*\.\s*object\s*\(\s*\{/.exec(value)
  if (!start) return null
  const open = start[0].length - 1
  const close = closeOf(value, open)
  // With .extend() and friends after it, these would not be all the names.
  if (/^\s*\)\s*\.\s*(extend|merge|omit|pick|and)\b/.test(value.slice(close + 1))) return null
  return split(value, open + 1, close).flatMap((part) => /^[\w$]+(?=\s*:)/.exec(value.slice(part.start, part.end)) ?? [])
}

export function hereAt(text: string, offset: number): Here | null {
  const code = mask(text)
  const found = functionAround(code, offset)
  if (!found) return null
  const kind: Kind = KINDS[found.kind]
  const inputs = found.call && inputNames(code, found.call)
  const owner = found.call ? /\bconst\s+([\w$]+)\s*(?::[^=]*)?=\s*(?:new\s+)?$/.exec(code.slice(Math.max(0, found.call.start - 300), found.call.start))?.[1] ?? null : null
  return {
    kind: found.kind, title: kind.title, about: kind.about, owner,
    gifts: kind.gifts.map((gift, index) => {
      const param = found.params[index]
      const items = gift.isInput ? (inputs ?? []).map((name): Item => ({ name, what: 'It is in the inputSchema of this tool, so the model fills it in. Look at it before you trust it.', example: `console.log(${name})` })) : gift.items
      return {
        ...gift,
        items: items.map((one) => {
          const isStepInput = one.name === 'inputData' && found.kind === 'step' && inputs?.length
          return {
            ...one,
            ...(isStepInput && { what: `${one.what} Here that is: ${inputs.join(', ')}.`, example: `const { ${inputs[0]} } = inputData` }),
            use: param ? (param.names ? param.names.get(one.name) ?? null : /^[\w$]+/.test(code.slice(param.start, param.end)) ? `${/^[\w$]+/.exec(code.slice(param.start, param.end))![0]}.${one.name}` : null) : null,
            canAdd: found.inside !== null && (!param || (param.names !== null && !param.names.has(one.name))),
          }
        }),
      }
    }),
  }
}

/** The change that puts a name between the brackets of the function around the cursor. */
export function addTo(text: string, offset: number, gift: number, name: string): TextEdit | null {
  const found = functionAround(mask(text), offset)
  if (!found || found.inside === null) return null
  const at = (place: number, added: string): TextEdit => ({ start: place, end: place, text: added })
  const param = found.params[gift]
  if (!param) {
    const before = found.params.at(-1)
    return at(before?.end ?? found.inside, `${before ? ', ' : gift ? '_input, ' : ''}{ ${name} }`)
  }
  if (!param.names || param.names.has(name)) return null
  const last = param.parts.at(-1)
  if (!last) return { start: param.start + 1, end: closeOf(mask(text), param.start), text: ` ${name} ` }
  // The rest, as in { a, ...others }, has to stay last.
  return text.startsWith('...', last.start) ? at(last.start, `${name}, `) : at(last.end, `, ${name}`)
}
