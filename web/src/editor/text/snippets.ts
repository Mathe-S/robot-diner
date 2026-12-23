/** Ready-made shapes for common Mastra code, written for the installed version. ${1:...} is a place to fill in. */
import type { TextEdit } from './edits.ts'

export type Need = { name: string; from: string }
export type Snippet = { label: string; about: string; body: string; needs: Need[]; onlyIn?: string }

const Z: Need = { name: 'z', from: 'zod' }

export const SNIPPETS: Snippet[] = [
  {
    label: 'step', about: 'A workflow step. Mastra saves the run when it finishes.',
    needs: [{ name: 'createStep', from: '@mastra/core/workflows' }],
    body: `const \${1:chop}Step = createStep({
  id: '\${1:chop}',
  inputSchema: \${2:order},
  outputSchema: \${3:order},
  execute: async ({ inputData }) => {
    \${0:// Do one piece of work here.}
    return inputData
  },
})`,
  },
  {
    label: 'workflow', about: 'A workflow that runs steps in order. It needs commit() at the end.',
    needs: [{ name: 'createWorkflow', from: '@mastra/core/workflows' }],
    body: `export const \${1:recipe} = createWorkflow({
  id: '\${1:recipe}',
  inputSchema: \${2:order},
  outputSchema: \${3:order},
})
  .then(\${0:firstStep})
  .commit()`,
  },
  {
    label: 'tool', about: 'Something an agent can do. The agent chooses by reading the description.',
    needs: [{ name: 'createTool', from: '@mastra/core/tools' }, Z],
    body: `const \${1:findDish} = createTool({
  id: '\${2:find-dish}',
  description: '\${3:Finds a dish on the menu by its name.}',
  inputSchema: z.object({
    \${4:name}: z.string().describe('\${5:The name of the dish}'),
  }),
  execute: async ({ \${4:name} }) => {
    return { \${0:answer: \${4:name}} }
  },
})`,
  },
  {
    label: 'agent', about: 'A robot with a brain. It reads its instructions and uses its tools.',
    needs: [{ name: 'Agent', from: '@mastra/core/agent' }, { name: 'brain', from: '#diner/brain' }],
    body: `export const \${1:robot} = new Agent({
  id: '\${1:robot}',
  name: '\${2:Robot}',
  instructions: '\${3:You are a friendly waiter. Use a tool to answer the guest.}',
  model: brain,
  tools: {\$0},
})`,
  },
  {
    label: 'check', about: 'Cooks one order in the test kitchen and looks at the result.', onlyIn: 'checks.ts',
    needs: [{ name: 'check', from: '#diner/checks' }],
    body: "check('${1:one plate, even in the dark}', { trouble: ['${2:cut-serve}'] }, ({ plates }) => ${0:plates === 1})",
  },
]

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Adds the imports a snippet needs and the file does not have yet. */
export function importEdits(text: string, needs: Need[]): TextEdit[] {
  const edits: TextEdit[] = []
  const imports = [...text.matchAll(/^import\s[^;'"]*?from\s*(['"])(.+?)\1;?[ \t]*(?:\r?\n|$)/gm)]
  const last = imports.at(-1)
  const end = last ? last.index + last[0].length : 0
  const fresh = new Map<string, string[]>()
  for (const { name, from } of needs) {
    if (fresh.get(from)?.includes(name)) continue
    if (imports.some((found) => new RegExp(`\\b${escape(name)}\\b`).test(found[0].slice(0, found[0].lastIndexOf('from'))))) continue
    const known = imports.find((found) => found[2] === from && /\{[^}]*\}/.test(found[0]) && !/^import\s+type\b/.test(found[0]))
    if (known) {
      const inside = /\{([^}]*?),?\s*\}/.exec(known[0])!
      const at = known.index + inside.index + 1 + inside[1]!.trimEnd().length
      edits.push({ start: at, end: at, text: inside[1]!.trim() ? `, ${name}` : ` ${name}` })
    } else fresh.set(from, [...(fresh.get(from) ?? []), name])
  }
  const lines = [...fresh].map(([from, names]) => `import { ${names.join(', ')} } from '${from}'\n`).join('')
  // A last import without a line end needs one first.
  const gap = last && !last[0].endsWith('\n') ? '\n' : ''
  if (lines) edits.push({ start: end, end, text: gap + lines + (last ? '' : '\n') })
  return edits
}

/** The snippet as plain code, with every place filled in by its own example. */
export function plainCode(body: string): string {
  let code = body.replaceAll('$0', '')
  while (/\$\{\d+(?::[^${}]*)?\}/.test(code)) code = code.replace(/\$\{\d+(?::([^${}]*))?\}/g, '$1')
  return code
}
