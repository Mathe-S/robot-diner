import type { BrainStatus, CheckResult, Failure, FileState, Problem, Recording, RunSummary, Save, Settings } from '../../../shared/types.ts'

export class ApiError extends Error {
  status: number
  problems?: Problem[]
  constructor(status: number, message: string, problems?: Problem[]) { super(message); this.status = status; this.problems = problems }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/${path}`, { method, headers: body === undefined ? {} : { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch { throw new ApiError(0, 'The diner is not answering. Is the game still running in your terminal?') }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'Something went wrong.', data.problems)
  return data as T
}

export type BenchStart = { guest?: string; trouble?: string[]; failure?: string; speed: number; stepping: boolean }
export const api = {
  state: () => call<{ save: Save; busy: 'day' | 'bench' | null }>('GET', 'state'),
  settings: (settings: Partial<Settings>) => call<{ save: Save }>('POST', 'settings', settings),
  model: () => call<BrainStatus>('GET', 'model'),
  importV1: (nights: unknown) => call<{ save: Save }>('POST', 'import-v1', { nights }),
  files: (day: number) => call<{ dir: string; files: FileState[] }>('GET', `day/${day}/files`),
  answer: (day: number) => call<{ files: { name: string; code: string }[] }>('GET', `day/${day}/answer`),
  starter: (day: number) => call<{ files: { name: string; code: string }[] }>('GET', `day/${day}/starter`),
  runs: (day: number) => call<{ runs: RunSummary[] }>('GET', `day/${day}/runs`),
  run: (id: string) => call<Recording>('GET', `runs/${id}`),
  failures: (day: number) => call<{ failures: Failure[] }>('GET', `day/${day}/failures`),
  open: (day: number, speed: number) => call<{ run: string }>('POST', `day/${day}/open`, { speed }),
  bench: (day: number, start: BenchStart) => call<{ run: string }>('POST', `day/${day}/bench`, start),
  checks: (day: number) => call<{ results: CheckResult[] }>('POST', `day/${day}/checks`, {}),
  hand: (day: number, won: boolean) => call<{ save: Save; coins: number }>('POST', `day/${day}/hand`, { won }),
  card: (day: number, run: string) => call('POST', `day/${day}/card`, { run }),
  book: () => call<{ cards: { day: number; files: { name: string; code: string }[] }[] }>('GET', 'book'),
  buy: (item: string) => call<{ save: Save }>('POST', 'shop', { action: 'buy', item }),
  wear: (slot: string, item: string | null) => call<{ save: Save }>('POST', 'shop', { action: 'wear', slot, item }),
  next: () => call('POST', 'next', {}),
  speed: (speed: number) => call('POST', 'speed', { speed }),
  stop: () => call('POST', 'stop', {}),
}
