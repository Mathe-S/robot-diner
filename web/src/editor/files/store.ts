/**
 * The files of one day: what you typed, what is on disk, and what to do when they differ.
 * The rule behind everything here: typed text is never thrown away without asking.
 */
import type { Drafts } from './drafts.ts'

export type SaveResult = { kind: 'saved' } | { kind: 'conflict'; code: string } | { kind: 'failed'; message: string }
export type Disk = {
  /** Writes the file if it still is `base`. Never rejects. */
  save(name: string, code: string, base: string): Promise<SaveResult>
  read(): Promise<{ name: string; code: string }[]>
}
export type FileStatus = 'saved' | 'unsaved' | 'saving' | 'conflict' | 'failed'
/** What the screen shows. It stays the same object while nothing in it changes. */
export type FileView = {
  name: string
  status: FileStatus
  /** The text on disk that clashes with yours. */
  theirs: string | null
  problem: string | null
  /** Your text came back from an earlier visit. */
  restored: boolean
}
type Entry = {
  name: string
  text: string
  /** What the disk held when we last knew. */
  base: string
  theirs: string | null
  problem: string | null
  restored: boolean
  /** Text on its way to the disk. */
  sent: string | null
  task: Promise<boolean> | null
  /** Goes up with every save, so an answer that was read before it can be ignored. */
  round: number
  failures: number
  timer: ReturnType<typeof setTimeout> | undefined
}

export type StoreOptions = {
  files: { name: string; code: string }[]
  disk: Disk
  drafts: Drafts
  /** The pause after typing before it saves by itself, in ms. */
  pause?: number
}

export class FileStore {
  #entries: Map<string, Entry>
  #disk: Disk
  #drafts: Drafts
  #pause: number
  #views: FileView[] = []
  #listeners = new Set<() => void>()
  #replacers = new Set<(name: string, text: string) => void>()
  /** False once the browser refused to keep a draft. Then leaving the page needs a warning. */
  draftsWork = true

  constructor({ files, disk, drafts, pause = 1000 }: StoreOptions) {
    this.#disk = disk
    this.#drafts = drafts
    this.#pause = pause
    this.#entries = new Map(files.map(({ name, code }) => [name, { name, text: code, base: code, theirs: null, problem: null, restored: false, sent: null, task: null, round: 0, failures: 0, timer: undefined }]))
    for (const entry of this.#entries.values()) this.#restore(entry)
    this.#changed()
  }

  names() { return [...this.#entries.keys()] }
  text(name: string) { return this.#entry(name).text }
  views = () => this.#views
  subscribe = (listener: () => void) => { this.#listeners.add(listener); return () => { this.#listeners.delete(listener) } }
  /** Called when the store changes a text itself, so the editor can follow. */
  onReplace(listener: (name: string, text: string) => void) { this.#replacers.add(listener); return () => { this.#replacers.delete(listener) } }
  hasUnsaved() { return [...this.#entries.values()].some((entry) => entry.text !== entry.base) }

  edit(name: string, text: string) {
    const entry = this.#entry(name)
    if (entry.text === text) return
    entry.text = text
    entry.restored = false
    if (entry.theirs === text) this.#agree(entry, text)
    this.#keep(entry)
    if (entry.theirs === null && text !== entry.base) this.#saveLater(entry, this.#pause)
    this.#changed()
  }

  /** True when the disk holds exactly what was typed. */
  save(name: string): Promise<boolean> {
    const entry = this.#entry(name)
    clearTimeout(entry.timer)
    if (entry.theirs !== null) return Promise.resolve(false)
    if (entry.task) return entry.task
    if (entry.text === entry.base) return Promise.resolve(true)
    entry.task = this.#write(entry).finally(() => { entry.task = null; this.#changed() })
    this.#changed()
    return entry.task
  }
  async saveAll() { return (await Promise.all(this.names().map((name) => this.save(name)))).every(Boolean) }

  /** Looks at the disk again. Untouched files follow it, changed ones ask. */
  async refresh() {
    const rounds = new Map([...this.#entries.values()].map((entry) => [entry, entry.round]))
    let files: { name: string; code: string }[]
    try { files = await this.#disk.read() } catch { return }
    for (const { name, code } of files) {
      const entry = this.#entries.get(name)
      if (entry && !entry.task && entry.round === rounds.get(entry)) this.#compare(entry, code)
    }
    this.#changed()
  }

  keepMine(name: string): Promise<boolean> {
    const entry = this.#entry(name)
    if (entry.theirs !== null) { this.#agree(entry, entry.theirs); this.#keep(entry) }
    return this.save(name)
  }
  takeTheirs(name: string) {
    const entry = this.#entry(name)
    if (entry.theirs === null) return
    this.#replace(entry, entry.theirs)
    this.#changed()
  }

  #entry(name: string) {
    const entry = this.#entries.get(name)
    if (!entry) throw new Error(`There is no file called ${name}.`)
    return entry
  }
  #agree(entry: Entry, disk: string) { entry.base = disk; entry.theirs = null; entry.problem = null; entry.failures = 0 }
  #replace(entry: Entry, text: string) {
    this.#agree(entry, text)
    entry.text = text
    entry.restored = false
    this.#keep(entry)
    for (const replace of this.#replacers) replace(entry.name, text)
  }
  /** Keeps the draft in step with the text. While a save is on its way the disk may hold either version. */
  #keep(entry: Entry) {
    if (entry.text === entry.base && entry.sent === null) return this.#drafts.clear(entry.name)
    const bases = entry.sent === null ? [entry.base] : [entry.base, entry.sent]
    this.draftsWork = this.#drafts.put(entry.name, { text: entry.text, bases })
  }
  #restore(entry: Entry) {
    const draft = this.#drafts.get(entry.name)
    if (!draft) return
    if (draft.text === entry.base) return this.#drafts.clear(entry.name)
    if (!draft.bases.includes(entry.base)) entry.theirs = entry.base
    entry.text = draft.text
    entry.restored = true
    if (entry.theirs === null) this.#saveLater(entry, this.#pause)
  }
  #compare(entry: Entry, disk: string) {
    if (disk === entry.text) { this.#agree(entry, disk); this.#keep(entry); return }
    if (disk === entry.base) {
      // The other editor took its change back.
      if (entry.theirs !== null) { entry.theirs = null; this.#saveLater(entry, this.#pause) }
      return
    }
    if (entry.text === entry.base) this.#replace(entry, disk)
    else { clearTimeout(entry.timer); entry.theirs = disk }
  }
  #saveLater(entry: Entry, wait: number) {
    clearTimeout(entry.timer)
    entry.timer = setTimeout(() => void this.save(entry.name), wait)
  }
  async #write(entry: Entry): Promise<boolean> {
    // Typing goes on while a save is on its way, so go on until the disk has the latest text.
    while (entry.text !== entry.base) {
      const sent = entry.text
      entry.sent = sent
      entry.round++
      this.#keep(entry)
      let result: SaveResult
      try { result = await this.#disk.save(entry.name, sent, entry.base) } catch { result = { kind: 'failed', message: 'The file could not be saved.' } }
      entry.sent = null
      entry.round++
      clearTimeout(entry.timer)
      if (result.kind === 'saved') this.#agree(entry, sent)
      else if (result.kind === 'conflict' && result.code === entry.text) this.#agree(entry, result.code)
      else if (result.kind === 'conflict') {
        entry.theirs = result.code
        entry.problem = null
        this.#keep(entry)
        return false
      } else {
        entry.problem = result.message
        this.#keep(entry)
        this.#saveLater(entry, Math.min(30_000, 2000 * 2 ** entry.failures++))
        return false
      }
      this.#keep(entry)
      this.#changed()
    }
    return true
  }
  #changed() {
    const next = [...this.#entries.values()].map((entry, i): FileView => {
      const status: FileStatus = entry.theirs !== null ? 'conflict' : entry.problem !== null ? 'failed' : entry.task ? 'saving' : entry.text !== entry.base ? 'unsaved' : 'saved'
      const view: FileView = { name: entry.name, status, theirs: entry.theirs, problem: entry.problem, restored: entry.restored }
      const old = this.#views[i]
      return old && (Object.keys(view) as (keyof FileView)[]).every((key) => old[key] === view[key]) ? old : view
    })
    if (next.length === this.#views.length && next.every((view, i) => view === this.#views[i])) return
    this.#views = next
    for (const listener of this.#listeners) listener()
  }
}
