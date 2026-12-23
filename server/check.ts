/** Type-checks a day's code before it runs, so mistakes show up as places in the code. */
import { execFile } from 'node:child_process'
import { join, relative, sep } from 'node:path'
import { explain, worthFixing, type Complaint } from '../shared/friendly.ts'
import type { Problem } from '../shared/types.ts'
import { DAYS_DIR, ROOT } from './paths.ts'

export async function checkCode(dir: string, code: Record<string, string>): Promise<Problem[]> {
  const output = await new Promise<string>((resolve, reject) => {
    execFile(join(ROOT, 'node_modules/.bin/tsc'), ['-p', join(DAYS_DIR, 'tsconfig.json'), '--noEmit', '--pretty', 'false'], { cwd: DAYS_DIR, timeout: 20_000, maxBuffer: 10_000_000 }, (error, stdout) =>
      error?.killed ? reject(new Error('Checking the code took longer than 20 seconds.')) : resolve(stdout))
  })
  const here = relative(DAYS_DIR, dir).split(sep).join('/') + '/'
  return problemsIn(output, here, code)
}

/** Turns the compiler's text into the problems worth showing for one folder. */
export function problemsIn(output: string, folder: string, code: Record<string, string>): Problem[] {
  const found = new Map<string, Complaint[]>()
  let last: Complaint | null = null
  for (const row of output.split('\n')) {
    const match = /^(\S.*?)\((\d+),(\d+)\): error TS(\d+): (.*)$/.exec(row)
    if (match) {
      const [, path, line, column, number, message] = match as unknown as string[]
      last = { line: Number(line), column: Number(column), code: Number(number), message: message! }
      if (path!.startsWith(folder)) found.set(path!.slice(folder.length), [...(found.get(path!.slice(folder.length)) ?? []), last])
    // Long explanations go on in the next lines, further in.
    } else if (last && row.startsWith('  ')) last.message += `\n${row}`
  }
  return [...found].flatMap(([file, complaints]) => worthFixing(complaints).map((c) => ({ file, line: c.line, column: c.column, text: explain(c, code[file] ?? '') })))
}
