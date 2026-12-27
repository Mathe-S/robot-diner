/** Catches what the player's code prints, with the guest and the line it came from. The terminal still gets everything. */
import { fileURLToPath } from 'node:url'
import { formatWithOptions } from 'node:util'
import { sep } from 'node:path'
import type { Log, Spot } from '../shared/types.ts'

const LONGEST = 4000
/** For one kitchen process. A loop that prints must not drown the browser. */
export const MOST = 500
const CAMPAIGN = fileURLToPath(new URL('../campaign/', import.meta.url))
const LEVELS = ['log', 'info', 'debug', 'warn', 'error'] as const

export type Printed = Pick<Log, 'level' | 'text' | 'spot'>

/** The files a stack trace passed through, from the inside out. */
function* placesIn(stack: unknown): Generator<{ path: string; line: number; column: number }> {
  for (const row of typeof stack === 'string' ? stack.split('\n') : []) {
    const match = /(?:\(|at (?:async )?)((?:file:\/\/)?[^()]+?):(\d+):(\d+)\)?$/.exec(row.trim())
    if (match) yield { path: match[1]!.startsWith('file:') ? fileURLToPath(match[1]!.split('?')[0]!) : match[1]!, line: Number(match[2]), column: Number(match[3]) }
  }
}
const within = (dir: string, { path, line, column }: { path: string; line: number; column: number }): Spot | undefined =>
  path.startsWith(dir + sep) ? { file: path.slice(dir.length + 1), line, column } : undefined

/** The first place in the player's own files that the error passed through, if any. */
export function spotOf(error: unknown, dir: string): Spot | undefined {
  const { stack, cause } = (error ?? {}) as { stack?: unknown; cause?: unknown }
  for (const place of placesIn(stack)) { const spot = within(dir, place); if (spot) return spot }
  return cause ? spotOf(cause, dir) : undefined
}

/** Who printed this? Libraries print too, also while the player's code waits for them. That is not the player's log. */
export function printedBy(stack: unknown, dir: string): { own: boolean; spot?: Spot } {
  for (const place of placesIn(stack)) {
    const spot = within(dir, place)
    if (spot) return { own: true, spot }
    // Node's own code, and a day that filters the console, only pass it on.
    if (place.path.startsWith('node:') || place.path.startsWith(CAMPAIGN)) continue
    return { own: false }
  }
  // Nobody else was there, as in promise.then(console.log).
  return { own: true }
}

export function textOf(values: unknown[]): string {
  let text: string
  try { text = formatWithOptions({ colors: false, depth: 5 }, ...values) } catch { text = '(This value could not be printed.)' }
  return text.length <= LONGEST ? text : `${text.slice(0, LONGEST)}... (cut short)`
}

export function catchLogs(dir: string, onLog: (log: Printed) => void) {
  let count = 0
  const own = (level: Log['level'], values: unknown[], from: Function) => {
    if (count > MOST) return
    const here: { stack?: string } = {}
    Error.captureStackTrace(here, from)
    const { own, spot } = printedBy(here.stack, dir)
    if (!own) return
    if (count++ < MOST) onLog({ level, text: textOf(values), spot })
    else onLog({ level: 'warn', text: `Your code printed more than ${MOST} times. The rest is only in the terminal.` })
  }
  for (const level of LEVELS) {
    const print = console[level].bind(console)
    console[level] = function caught(...values: unknown[]) { print(...values); own(level, values, caught) }
  }
  // The others, such as table() and trace(), print through the ones above.
  const printDir = console.dir.bind(console)
  console.dir = function caught(value?: unknown, options?: object) { printDir(value, options); own('log', [value], caught) }
}
