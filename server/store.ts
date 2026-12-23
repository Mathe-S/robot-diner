/** Files the game writes about the player: the save file, recordings and failed guests. */
import { randomUUID } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { emptySave, SETTINGS } from '../shared/progress.ts'
import type { Failure, Recording, RunSummary, Save } from '../shared/types.ts'

const KEEP_RUNS = 50
const KEEP_FAILURES = 30

/** Writes next to the file first, so a crash never leaves half a file. */
export function writeSafely(path: string, text: string) {
  const temporary = `${path}.${randomUUID().slice(0, 8)}.tmp`
  writeFileSync(temporary, text)
  renameSync(temporary, path)
}
function readJson<T>(path: string, fallback: T): T {
  let text: string
  try { text = readFileSync(path, 'utf8') } catch { return fallback }
  try { return JSON.parse(text) as T } catch {
    // Keep a damaged file for a rescue by hand instead of writing over it.
    renameSync(path, `${path}.damaged-${Date.now()}`)
    return fallback
  }
}

export class Store {
  #dir: string
  #runs: string
  #summaries: RunSummary[]
  save: Save

  constructor(dir: string) {
    this.#dir = dir
    this.#runs = join(dir, 'runs')
    mkdirSync(this.#runs, { recursive: true })
    const found = readJson<Partial<Save>>(join(dir, 'save.json'), {})
    this.save = { ...emptySave(), ...found, settings: { ...SETTINGS, ...found.settings } }
    this.#summaries = readJson<RunSummary[]>(join(dir, 'runs.json'), [])
  }

  update(save: Save) {
    this.save = save
    writeSafely(join(this.#dir, 'save.json'), JSON.stringify(save, null, 2))
  }

  addRun(recording: Recording) {
    const { id, day, mode, date, ms, report } = recording
    writeSafely(join(this.#runs, `${id}.json`), JSON.stringify(recording))
    const best = new Set(Object.values(this.save.days).map((d) => d.bestRun))
    const all = [{ id, day, mode, date, ms, report }, ...this.#summaries]
    this.#summaries = all.filter((run, i) => i < KEEP_RUNS || best.has(run.id))
    const keep = new Set(this.#summaries.map((run) => run.id))
    for (const name of readdirSync(this.#runs)) if (name.endsWith('.json') && !keep.has(name.slice(0, -5))) rmSync(join(this.#runs, name))
    writeSafely(join(this.#dir, 'runs.json'), JSON.stringify(this.#summaries))
  }
  listRuns(day: number) { return this.#summaries.filter((run) => run.day === day) }
  run(id: string): Recording | null {
    if (!this.#summaries.some((run) => run.id === id)) return null
    return readJson<Recording | null>(join(this.#runs, `${id}.json`), null)
  }

  failures(): Failure[] { return readJson<Failure[]>(join(this.#dir, 'failures.json'), []) }
  addFailures(added: Omit<Failure, 'id' | 'date'>[]) {
    if (!added.length) return
    const same = (a: Omit<Failure, 'id' | 'date'>, b: Failure) => a.day === b.day && a.guest.name === b.guest.name && a.trouble.join() === b.trouble.join()
    const old = this.failures().filter((f) => !added.some((a) => same(a, f)))
    const now = added.map((f) => ({ ...f, id: randomUUID().slice(0, 8), date: new Date().toISOString() }))
    writeSafely(join(this.#dir, 'failures.json'), JSON.stringify([...now, ...old].slice(0, KEEP_FAILURES), null, 2))
  }
}
