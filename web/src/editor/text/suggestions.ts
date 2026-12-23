/** Decides which suggestions are worth showing, and in what order. */

/** The Mastra folders that this game teaches come first. */
const MASTRA = ['core/workflows', 'core/agent', 'core/tools', 'core/evals', 'core/processors', 'memory', 'core/request-context', 'core/mastra', 'core', 'rag', 'libsql', 'mcp', 'observability', 'core/storage', 'core/memory']

/**
 * A place in the list for an automatic import, or null when it should not be offered at all.
 * `here` is the day's folder name, because another day's equipment does nothing here.
 */
export function importRank(from: string, name: string, here: { slug: string; file: string }): number | null {
  if (name.startsWith('_')) return null
  if (from === '#diner/checks') return name === 'check' ? (here.file === 'checks.ts' ? 0 : 60) : null
  if (from === `#diner/${here.slug}` || from === '#diner/brain') return 1
  if (from.startsWith('#diner/')) return null
  if (from.startsWith('#book/') || /^\.\/[\w-]+(\.ts|\.js)?$/.test(from)) return 2
  if (from === 'zod') return name === 'z' ? 3 : 40
  if (from.startsWith('@mastra/')) {
    const place = MASTRA.indexOf(from.slice('@mastra/'.length))
    return place >= 0 ? 10 + place : /\/ee$|\/utils$|\/_/.test(from) ? 55 : 50
  }
  return from.startsWith('node:') ? 58 : null
}

/** Imports from this place on are mostly the inside of Mastra. */
export const RARE = 40

/** Lists that we recognise by two names in them, with the order that helps most. */
const FAVOURITES: { when: [string, string]; order: string[] }[] = [
  { when: ['commit', 'foreach'], order: ['then', 'map', 'branch', 'parallel', 'foreach', 'dountil', 'dowhile', 'sleep', 'commit'] },
  { when: ['abortSignal', 'getInitData'], order: ['inputData', 'runId', 'workflowId', 'suspend', 'resumeData', 'suspendData', 'retryCount', 'getStepResultAsync', 'getInitData', 'state', 'setState', 'requestContext', 'mastra'] },
  { when: ['inputSchema', 'execute'], order: ['id', 'description', 'inputSchema', 'outputSchema', 'execute', 'retries'] },
  { when: ['object', 'strictObject'], order: ['object', 'string', 'number', 'boolean', 'array', 'enum', 'literal', 'union', 'discriminatedUnion', 'optional', 'nullable'] },
]
/** Gives the place of a name in such a list, or null when it is not one of the favourites. */
export function favouriteOrder(labels: string[]): (label: string) => number | null {
  const names = new Set(labels)
  const order = FAVOURITES.find(({ when }) => when.every((name) => names.has(name)))?.order ?? []
  return (label) => { const place = order.indexOf(label); return place < 0 ? null : place }
}

/** Names that start with an underscore are the inside of a library. Shown only if you type one yourself. */
export const isInternal = (label: string) => label.startsWith('_')
