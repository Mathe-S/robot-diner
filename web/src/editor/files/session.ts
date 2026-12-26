/** Opens a day's files. A day stays open after you leave the workshop, so a running save and your undo steps survive. */
import type { FileState } from '../../../../shared/types.ts'
import { browserDrafts } from './drafts.ts'
import { FileStore, type Disk } from './store.ts'

export type Session = {
  day: number
  /** The folder on disk. TypeScript knows the files by their real path. */
  dir: string
  store: FileStore
}

const NO_ANSWER = 'The game is not answering.'
const listFiles = async (day: number) => {
  const res = await fetch(`/api/day/${day}/files`)
  const body = (await res.json().catch(() => ({}))) as { dir?: string; files?: FileState[]; error?: string }
  if (!res.ok || !body.dir || !body.files) throw new Error(body.error ?? NO_ANSWER)
  return { dir: body.dir, files: body.files }
}
export const diskOf = (day: number): Disk => ({
  async read() { return (await listFiles(day)).files },
  async save(name, code, base) {
    const send = (keepalive: boolean) => fetch(`/api/day/${day}/files/${encodeURIComponent(name)}`, {
      method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, base }), keepalive,
    })
    try {
      // Keepalive lets the last save finish when the page closes. Browsers allow it for 64 KB at a time,
      // in all open requests together, and refuse the rest. An ordinary request still works then.
      const res = code.length + base.length < 20_000 ? await send(true).catch(() => send(false)) : await send(false)
      // Always read the answer. Until then the browser counts the request as open, and soon refuses every save.
      const body = (await res.json().catch(() => ({}))) as { code?: unknown; error?: string }
      if (res.ok) return { kind: 'saved' }
      if (res.status === 409 && typeof body.code === 'string') return { kind: 'conflict', code: body.code }
      return { kind: 'failed', message: body.error ?? NO_ANSWER }
    } catch { return { kind: 'failed', message: NO_ANSWER } }
  },
})

const sessions = new Map<number, Promise<Session>>()

export function openSession(day: number): Promise<Session> {
  const known = sessions.get(day)
  if (known) {
    void known.then(({ store }) => store.refresh(), () => {})
    return known
  }
  const opening = listFiles(day).then(({ dir, files }): Session => ({ day, dir, store: new FileStore({ files, disk: diskOf(day), drafts: browserDrafts(day) }) }))
  sessions.set(day, opening)
  // A failed try should not be remembered.
  opening.catch(() => sessions.delete(day))
  return opening
}
