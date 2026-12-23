/** Type-checks a day's code before it runs, so mistakes show up as places in the code. */
import { execFile } from 'node:child_process'
import { join, relative, sep } from 'node:path'
import type { Problem } from '../shared/types.ts'
import { DAYS_DIR, ROOT } from './paths.ts'

export async function checkCode(dir: string, code: Record<string, string>): Promise<Problem[]> {
  const output = await new Promise<string>((resolve, reject) => {
    execFile(join(ROOT, 'node_modules/.bin/tsc'), ['-p', join(DAYS_DIR, 'tsconfig.json'), '--noEmit', '--pretty', 'false'], { cwd: DAYS_DIR, timeout: 20_000, maxBuffer: 10_000_000 }, (error, stdout) =>
      error?.killed ? reject(new Error('Checking the code took longer than 20 seconds.')) : resolve(stdout))
  })
  const here = relative(DAYS_DIR, dir).split(sep).join('/') + '/'
  const found = output.split('\n').flatMap((row) => {
    const match = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/.exec(row)
    return match && match[1]!.startsWith(here) ? [{ file: match[1]!.slice(here.length), line: Number(match[2]), column: Number(match[3]), code: match[4]!, text: match[5]! }] : []
  })
  return explain(found, code)
}

type Raw = Problem & { code: string }

/** TypeScript often reports ten errors for one mistake. Show the one to fix. */
export function explain(found: Raw[], code: Record<string, string>): Problem[] {
  const plain = ({ file, line, column, text }: Raw): Problem => {
    const card = /Cannot find module '#book\/(.+?)'/.exec(text)?.[1]
    return { file, line, column, text: card ? `Your recipe book has no card "${card}" yet. Win three stars on that day, and its code appears there.` : text }
  }
  // After a typo such as a missing bracket, everything below it is misread. Only the first error is real.
  const typo = found.find((p) => /^TS1\d{3}$/.test(p.code))
  if (typo) return [{ ...plain(typo), text: `${typo.text} Fix this one first. It can hide others below it.` }]
  // A name clash causes the "not callable" errors after it, so show only the cause.
  const clashes = found.filter((p) => p.code === 'TS2440')
  if (!clashes.length) return found.map(plain)
  return clashes.map((clash) => {
    const name = /'(.+?)'/.exec(clash.text)?.[1] ?? 'this'
    const rows = (code[clash.file] ?? '').split('\n')
    const own = rows.findIndex((row) => new RegExp(`\\b(const|let|var|function)\\s+${name.replace(/\$/g, '\\$')}\\b`).test(row))
    return {
      file: clash.file,
      line: own < 0 ? clash.line : own + 1,
      column: own < 0 ? clash.column : rows[own]!.indexOf(name) + 1,
      text: `"${name}" is both an imported tool and one of your steps. Inside the step, ${name}(...) then calls the step itself. Rename the step, for example to ${name}Step, here and in .then().`,
    }
  })
}
