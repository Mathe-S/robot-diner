/** Type-checks the recipe before a night, so mistakes show up as line numbers. */
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export type Problem = { line: number; column: number; text: string }

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const TSC = fileURLToPath(new URL('../node_modules/.bin/tsc', import.meta.url))

export async function checkRecipe(file: string): Promise<Problem[]> {
  const output = await new Promise<string>((resolve) => {
    execFile(TSC, ['--noEmit', '--pretty', 'false'], { cwd: ROOT, timeout: 20_000 }, (_error, stdout) => resolve(stdout))
  })
  const found = output.split('\n').flatMap((row) => {
    const match = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/.exec(row)
    return match && match[1] === file ? [{ line: Number(match[2]), column: Number(match[3]), code: match[4]!, text: match[5]! }] : []
  })
  // After a typo such as a missing bracket, TypeScript misreads everything below it. Only the first error is real.
  const typo = found.find((p) => /^TS1\d{3}$/.test(p.code))
  if (typo) return [{ line: typo.line, column: typo.column, text: `${typo.text} Fix this one first. It can hide others below it.` }]
  const clashes = found.filter((p) => p.code === 'TS2440')
  // A name clash causes the "not callable" errors after it, so show only the cause.
  if (clashes.length) {
    const code = (await readFile(`${ROOT}${file}`, 'utf8')).split('\n')
    return clashes.map(({ line, column, text }) => {
      const name = /'(.+?)'/.exec(text)?.[1] ?? 'this'
      const own = code.findIndex((row) => new RegExp(`\\b(const|let|var|function)\\s+${name}\\b`).test(row))
      return {
        line: own < 0 ? line : own + 1,
        column: own < 0 ? column : code[own]!.search(new RegExp(`\\b${name}\\b`)) + 1,
        text: `"${name}" is both an imported tool and one of your steps. Inside the step, ${name}(...) then calls the step itself. Rename the step, for example to ${name}Step, here and in .then().`,
      }
    })
  }
  return found.map(({ line, column, text }) => ({ line, column, text }))
}
