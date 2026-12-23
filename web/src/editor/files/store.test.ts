import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { browserDrafts } from './drafts.ts'
import { FileStore, type SaveResult } from './store.ts'

/** A disk whose saves wait until the test lets them through, like a slow connection. */
class SlowDisk {
  code: string
  log: string[] = []
  offline = false
  held: (() => void)[] | null = null
  constructor(code: string) { this.code = code }
  hold() { this.held = [] }
  async release() { const held = this.held ?? []; this.held = null; for (const go of held) go(); await flush() }
  async save(_name: string, code: string, base: string): Promise<SaveResult> {
    if (this.held) await new Promise<void>((go) => this.held!.push(go))
    if (this.offline) return { kind: 'failed', message: 'offline' }
    if (this.code !== base && this.code !== code) return { kind: 'conflict', code: this.code }
    this.code = code
    this.log.push(code)
    return { kind: 'saved' }
  }
  async read() { const { code } = this; if (this.held) await new Promise<void>((go) => this.held!.push(go)); return [{ name: 'bolt.ts', code }] }
}
class MemoryStorage {
  data = new Map<string, string>()
  full = false
  getItem(key: string) { return this.data.get(key) ?? null }
  setItem(key: string, value: string) { if (this.full) throw new Error('full'); this.data.set(key, value) }
  removeItem(key: string) { this.data.delete(key) }
}
const flush = () => vi.advanceTimersByTimeAsync(0)
const FILE = 'bolt.ts'

let disk: SlowDisk
let storage: MemoryStorage
const drafts = () => browserDrafts(1, () => storage as unknown as Storage)
/** Opening again with the same disk and storage is what a page reload does. */
const open = () => {
  const store = new FileStore({ files: [{ name: FILE, code: disk.code }], disk, drafts: drafts() })
  const screen = { text: store.text(FILE) }
  store.onReplace((_name, text) => { screen.text = text })
  return { store, screen, view: () => store.views()[0]! }
}

beforeEach(() => { vi.useFakeTimers(); disk = new SlowDisk('start'); storage = new MemoryStorage() })
afterEach(() => { vi.useRealTimers() })

describe('saving', () => {
  test('saves by itself after a pause, once', async () => {
    const { store, view } = open()
    store.edit(FILE, 'a'); await vi.advanceTimersByTimeAsync(600)
    store.edit(FILE, 'ab'); await vi.advanceTimersByTimeAsync(600)
    expect(disk.log).toEqual([])
    expect(view().status).toBe('unsaved')
    await vi.advanceTimersByTimeAsync(500)
    expect(disk.log).toEqual(['ab'])
    expect(view().status).toBe('saved')
    expect(storage.data.size).toBe(0)
  })
  test('text typed during a slow save is saved too', async () => {
    const { store, view } = open()
    disk.hold()
    store.edit(FILE, 'one')
    const saved = store.save(FILE)
    store.edit(FILE, 'one two')
    expect(view().status).toBe('saving')
    expect(store.save(FILE)).toBe(saved)
    await disk.release()
    expect(await saved).toBe(true)
    expect(disk.code).toBe('one two')
    expect(store.hasUnsaved()).toBe(false)
  })
  test('undoing during a slow save puts the old text back on disk', async () => {
    const { store } = open()
    disk.hold()
    store.edit(FILE, 'changed')
    const saved = store.save(FILE)
    store.edit(FILE, 'start')
    await disk.release()
    await saved
    expect(disk.code).toBe('start')
    expect(storage.data.size).toBe(0)
  })
  test('nothing to save is a success without a request', async () => {
    const { store } = open()
    expect(await store.saveAll()).toBe(true)
    expect(disk.log).toEqual([])
  })
  test('keeps trying when the game does not answer', async () => {
    const { store, view } = open()
    disk.offline = true
    store.edit(FILE, 'mine')
    expect(await store.save(FILE)).toBe(false)
    expect(view()).toMatchObject({ status: 'failed', problem: 'offline' })
    expect(storage.data.size).toBe(1)
    disk.offline = false
    await vi.advanceTimersByTimeAsync(2100)
    expect(disk.code).toBe('mine')
    expect(view().status).toBe('saved')
  })
})

describe('reloading the page', () => {
  test('brings unsaved text back and saves it', async () => {
    open().store.edit(FILE, 'typed')
    const { store, view } = open()
    expect(store.text(FILE)).toBe('typed')
    expect(view()).toMatchObject({ status: 'unsaved', restored: true })
    await vi.advanceTimersByTimeAsync(1100)
    expect(disk.code).toBe('typed')
  })
  test('a save that landed just before is no conflict', async () => {
    const before = open()
    disk.hold()
    before.store.edit(FILE, 'one')
    void before.store.save(FILE)
    before.store.edit(FILE, 'one two')
    disk.held = null
    disk.code = 'one'
    const { store, view } = open()
    expect(store.text(FILE)).toBe('one two')
    expect(view().status).toBe('unsaved')
  })
  test('undoing during a save is kept as well', () => {
    const before = open()
    disk.hold()
    before.store.edit(FILE, 'one')
    void before.store.save(FILE)
    before.store.edit(FILE, 'start')
    disk.held = null
    disk.code = 'one'
    expect(open().store.text(FILE)).toBe('start')
  })
  test('asks when the file changed in the meantime', async () => {
    open().store.edit(FILE, 'mine')
    disk.code = 'theirs'
    const { store, view } = open()
    expect(store.text(FILE)).toBe('mine')
    expect(view()).toMatchObject({ status: 'conflict', theirs: 'theirs' })
    await vi.advanceTimersByTimeAsync(5000)
    expect(disk.code).toBe('theirs')
  })
  test('forgets a draft that is already on disk', () => {
    open().store.edit(FILE, 'same')
    disk.code = 'same'
    expect(open().view().status).toBe('saved')
    expect(storage.data.size).toBe(0)
  })
  test('ignores a damaged draft', () => {
    storage.data.set('robot-diner:draft:1:bolt.ts', '{"text":5}')
    expect(open().store.text(FILE)).toBe('start')
    storage.data.set('robot-diner:draft:1:bolt.ts', 'nonsense')
    expect(open().store.text(FILE)).toBe('start')
  })
  test('says so when the browser keeps no drafts', () => {
    storage.full = true
    const { store } = open()
    store.edit(FILE, 'typed')
    expect(store.draftsWork).toBe(false)
    expect(store.text(FILE)).toBe('typed')
  })
})

describe('changes from another editor', () => {
  test('an untouched file follows quietly', async () => {
    const { store, screen, view } = open()
    disk.code = 'theirs'
    await store.refresh()
    expect(screen.text).toBe('theirs')
    expect(view().status).toBe('saved')
  })
  test('a changed file asks, and nothing is written meanwhile', async () => {
    const { store, screen, view } = open()
    store.edit(FILE, 'mine')
    disk.code = 'theirs'
    await store.refresh()
    expect(view()).toMatchObject({ status: 'conflict', theirs: 'theirs' })
    expect(screen.text).toBe('start')
    store.edit(FILE, 'mine more')
    await vi.advanceTimersByTimeAsync(5000)
    expect(disk.code).toBe('theirs')
    expect(await store.save(FILE)).toBe(false)
  })
  test('the save itself notices the change', async () => {
    const { store, view } = open()
    store.edit(FILE, 'mine')
    disk.code = 'theirs'
    expect(await store.save(FILE)).toBe(false)
    expect(view().status).toBe('conflict')
    expect(store.text(FILE)).toBe('mine')
  })
  test('keep mine writes your text', async () => {
    const { store, view } = open()
    store.edit(FILE, 'mine'); disk.code = 'theirs'
    await store.refresh()
    expect(await store.keepMine(FILE)).toBe(true)
    expect(disk.code).toBe('mine')
    expect(view().status).toBe('saved')
  })
  test('keep mine asks again when it changed once more', async () => {
    const { store, view } = open()
    store.edit(FILE, 'mine'); disk.code = 'theirs'
    await store.refresh()
    disk.code = 'theirs again'
    expect(await store.keepMine(FILE)).toBe(false)
    expect(view().theirs).toBe('theirs again')
  })
  test('take the other replaces your text', async () => {
    const { store, screen, view } = open()
    store.edit(FILE, 'mine'); disk.code = 'theirs'
    await store.refresh()
    store.takeTheirs(FILE)
    expect(screen.text).toBe('theirs')
    expect(view().status).toBe('saved')
    expect(storage.data.size).toBe(0)
  })
  test('the same change on both sides needs no question', async () => {
    const { store, view } = open()
    store.edit(FILE, 'same'); disk.code = 'same'
    await store.refresh()
    expect(view().status).toBe('saved')
  })
  test('typing the other version by hand ends the conflict', async () => {
    const { store, view } = open()
    store.edit(FILE, 'mine'); disk.code = 'theirs'
    await store.refresh()
    store.edit(FILE, 'theirs')
    expect(view().status).toBe('saved')
  })
  test('goes on when the other editor takes its change back', async () => {
    const { store, view } = open()
    store.edit(FILE, 'mine'); disk.code = 'theirs'
    await store.refresh()
    disk.code = 'start'
    await store.refresh()
    expect(view().status).toBe('unsaved')
    await vi.advanceTimersByTimeAsync(1100)
    expect(disk.code).toBe('mine')
  })
  test('an answer from before a save is ignored', async () => {
    const { store, screen, view } = open()
    disk.hold()
    const reading = store.refresh()
    const held = disk.held!
    disk.held = null
    store.edit(FILE, 'mine')
    await store.save(FILE)
    held.forEach((go) => go())
    await reading
    expect(view().status).toBe('saved')
    expect(store.text(FILE)).toBe('mine')
    expect(screen.text).toBe('start')
  })
})

test('views only change when something visible changes', () => {
  const { store } = open()
  let calls = 0
  store.subscribe(() => calls++)
  store.edit(FILE, 'a'); store.edit(FILE, 'ab'); store.edit(FILE, 'abc')
  expect(calls).toBe(1)
})
