/**
 * Says TypeScript's most common complaints in plain words. TypeScript's own text always follows,
 * so you learn to read it. No editor code in here: everything is text in, text out.
 */
import { closing, findBracketTrouble } from './brackets.ts'

export type Complaint = { code: number; message: string; line: number; column: number }

const FIRST = 'Fix this one first. It can hide others below it.'
const quoted = (message: string) => [...message.matchAll(/'([^']*)'/g)].map((m) => m[1]!)
const guess = (message: string) => /Did you mean (?:to write )?'([^']+)'/.exec(message)?.[1]
const maybe = (message: string) => { const name = guess(message); return name ? ` Did you mean "${name}"?` : '' }
/** `{ a: string; b: number; }` without the last semicolon. */
const shape = (type: string) => type.replace(/;\s*}/g, ' }').replace(/\s+/g, ' ')
const list = (names: string[]) => names.map((name) => `"${name}"`).join(names.length === 2 ? ' and ' : ', ')

/** After one of these, TypeScript misreads the code below it. */
export const isTypo = (code: number) => code >= 1000 && code < 1200

function typo({ code, message }: Complaint, text: string): string {
  if (code === 1002 || code === 1160) return `This text never ends. Add the closing ${code === 1160 ? 'backtick' : 'quote'}.`
  const trouble = findBracketTrouble(text)
  if (trouble?.kind === 'open') return `The "${trouble.bracket}" on line ${trouble.line} is never closed. Add a "${closing[trouble.bracket]}" for it.`
  if (trouble) return `There is one "${trouble.bracket}" too many on line ${trouble.line}.`
  const expected = /^'(.+)' expected/.exec(message)?.[1]
  if (expected) return `There is a "${expected}" missing here, or just before.`
  if (code === 1003) return 'A name is missing here.'
  if (code === 1109) return 'Something is missing here. TypeScript expected a value.'
  return "TypeScript can't read the code from here on."
}

/** What a step or tool gives back, compared with what its schema promises. */
function wrongResult(message: string): string | null {
  if (!/=> Promise<|ExecuteFunction</.test(message)) return null
  if (/missing the following properties from type 'Promise</.test(message)) return 'This function has to be async. Write async in front of its brackets.'
  const last = message.trimEnd().split('\n').at(-1)!.trim()
  const missing = missingIn(last)
  if (missing.length) return `The result has to contain ${list(missing)} as well, because the outputSchema asks for it.`
  const type = /^Type '(.+?)' is not assignable to type/.exec(last)?.[1]
  if (type === 'void' || type === 'undefined') return 'This function returns nothing, but the outputSchema asks for a result. Add a return at the end.'
  return type ? 'The result does not match the outputSchema.' : null
}
function missingIn(message: string): string[] {
  const one = /Property '([^']+)' is missing in type/.exec(message)?.[1]
  if (one) return [one]
  const many = /is missing the following properties from type '.*': (.+?)(?:, and \d+ more\.?)?$/m.exec(message)?.[1]
  return many ? many.split(', ').map((name) => name.trim()) : []
}
/** A step whose inputSchema does not take what the step before it returns. */
function wrongStep(message: string): string | null {
  if (!/^Argument of type .+ is not assignable to parameter of type 'Step</.test(message)) return null
  if (/^Argument of type '(?:async )?\(/.test(message)) return 'This needs a step, and you gave it a plain function. Wrap the function with createStep first.'
  if (!message.includes("'inputSchema' are incompatible")) return null
  const shapes = /StandardSchemaWithJSON<(.+?)>' is not assignable to type 'StandardSchemaWithJSON<(.+?)>'/.exec(message)
  const fit = 'This step does not fit here. Its inputSchema must match what comes out of the step before it'
  return shapes ? `${fit}: it asks for ${shape(shapes[1]!)}, but gets ${shape(shapes[2]!)}.` : `${fit}.`
}
const OWNERS: [RegExp, string][] = [[/StepParams</, 'step'], [/WorkflowConfig</, 'workflow'], [/Tool(?:Action|Config)?</, 'tool'], [/AgentConfig/, 'agent']]

function mismatch(message: string): string | null {
  const step = wrongStep(message)
  if (step) return step
  const missing = missingIn(message)
  if (missing.length) {
    const target = /(?:required in|properties from) type '([^]*)$/.exec(message)?.[1] ?? ''
    const owner = OWNERS.find(([type]) => type.test(target.slice(0, 40)))?.[1]
    if (owner) return `This ${owner} still needs ${list(missing)}.`
  }
  const result = wrongResult(message)
  if (result) return result
  if (missing.length) return `${list(missing)} ${missing.length > 1 ? 'are' : 'is'} missing here.`
  const extra = /'([^']+)' does not exist in type/.exec(message)?.[1]
  if (extra) return `"${extra}" is not one of the options here.${maybe(message)}`
  const plain = /Type '(\w+)' is not assignable to type '(\w+)'\.?$/.exec(message.trimEnd())
  return plain ? `This is a ${plain[1]}, but it has to be a ${plain[2]}.` : null
}

/** One short sentence, or null when TypeScript's own words are the best we have. */
export function inPlainWords(complaint: Complaint, text: string): string | null {
  const { code, message } = complaint
  if (isTypo(code)) return `${typo(complaint, text)} ${FIRST}`
  const [first = '', second = ''] = quoted(message)
  switch (code) {
    case 1308: return 'await only works inside an async function. Write async in front of the brackets of this function.'
    case 2300: case 2451: return `There are two things called "${first}" in this file. Give one of them another name.`
    case 2304: case 2552: case 2503: return `"${first}" is not known here. Check the spelling, or import it.${maybe(message)}`
    case 2305: case 2724: return `${first.replaceAll('"', '')} has nothing called "${second}" to import.${maybe(message)}`
    case 2307:
      if (first.startsWith('#book/')) return `Your recipe book has no card "${first.slice(6)}" yet. Win three stars on that day, and its code appears there.`
      return first.startsWith('.') ? `There is no file ${first}. Check the name and the folder.` : `There is no package called ${first}. Check the spelling.`
    case 2339: case 2551:
      if (second.startsWith('Promise<')) return `You don't have the result yet, only a promise of it. Put await in front of the call, then use "${first}".`
      return `There is no "${first}" here.${maybe(message)}`
    case 2349:
      if (/Type 'Step</.test(message)) return 'This is a step, and a step cannot be called like a function. Does a tool in your file have the same name?'
      return 'This is not a function, so it cannot be called. Does something else in your file have the same name?'
    case 2440: return `"${first}" is both an imported tool and one of your steps. Inside the step, ${first}(...) then calls the step itself. Rename the step, for example to ${first}Step, here and in .then().`
    case 2448: case 2454: return `"${first}" is used before it exists. Move it further up.`
    case 2554: case 2555: {
      const [, wanted, given] = /Expected (.+?) arguments?, but got (\d+)/.exec(message) ?? []
      return wanted ? `This takes ${wanted.replace('-', ' to ')} ${wanted === '1' ? 'value' : 'values'} between the brackets, and you gave ${given}.` : null
    }
    case 2588: return `"${first}" is a const, so it always keeps its first value. Use let if it has to change.`
    case 7006: case 7031: return `TypeScript can't tell what "${first}" is. Give it a type, for example ${first}: string.`
    case 2532: case 18047: case 18048: case 18049: return `${code === 2532 ? 'This' : `"${first}"`} can be missing. Check that it is there before you use it.`
    case 2322: case 2345: case 2353: case 2561: case 2739: case 2740: case 2741: case 2769: return mismatch(message)
    default: return null
  }
}

const MAX_LINES = 6
/** A long explanation is a chain from general to exact. The start and the end say the most. */
export function shorten(message: string): string {
  const lines = message.split('\n')
  return lines.length <= MAX_LINES ? message : [...lines.slice(0, 2), '  ...', ...lines.slice(-2).map((line) => `  ${line.trim()}`)].join('\n')
}

export function explain(complaint: Complaint, text: string): string {
  const plain = inPlainWords(complaint, text)
  return plain ? `${plain}\n\nTypeScript says: ${shorten(complaint.message)}` : shorten(complaint.message)
}

/** TypeScript often reports many errors for one mistake. This keeps the ones worth fixing. */
export function worthFixing<T extends Complaint>(found: T[]): T[] {
  const typos = found.filter((c) => isTypo(c.code)).sort((a, b) => a.line - b.line || a.column - b.column)
  if (typos.length) return typos.slice(0, 1)
  const clashes = found.some((c) => c.code === 2440)
  const badImports = new Set(found.filter((c) => c.code === 2724 || c.code === 2305).map((c) => quoted(c.message)[1]))
  return found.filter((c) => {
    if (clashes && c.code === 2349) return false
    // "Did you mean" would suggest the very name that could not be imported.
    return !(c.code === 2552 && badImports.has(guess(c.message)))
  })
}

/** The replacement TypeScript itself suggests, for a quick fix. */
export const suggestedName = ({ code, message }: Complaint) => ([2304, 2551, 2552, 2561, 2724].includes(code) ? guess(message) : undefined)
