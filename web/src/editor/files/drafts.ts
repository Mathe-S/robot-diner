/** Unsaved text, kept in the browser so that a reload or a crash never loses it. */

/** `bases`: what the file on disk may look like if nobody else touched it. */
export type Draft = { text: string; bases: string[] }
export type Drafts = {
  get(name: string): Draft | null
  /** False when the browser refuses, for example because its storage is full. */
  put(name: string, draft: Draft): boolean
  clear(name: string): void
}

export function browserDrafts(day: number, storage: () => Storage = () => localStorage): Drafts {
  const keyOf = (name: string) => `robot-diner:draft:${day}:${name}`
  /** What this page wrote. Another browser tab may have newer text that is not ours to remove. */
  const mine = new Map<string, string>()
  return {
    get(name) {
      try {
        const raw = storage().getItem(keyOf(name))
        const draft = raw === null ? null : (JSON.parse(raw) as Partial<Draft> | null)
        if (raw === null || typeof draft?.text !== 'string' || !Array.isArray(draft.bases)) return null
        mine.set(name, raw)
        return { text: draft.text, bases: draft.bases }
      } catch { return null }
    },
    put(name, draft) {
      const raw = JSON.stringify(draft)
      try { storage().setItem(keyOf(name), raw); mine.set(name, raw); return true } catch { return false }
    },
    clear(name) {
      const raw = mine.get(name)
      if (raw === undefined) return
      mine.delete(name)
      try { if (storage().getItem(keyOf(name)) === raw) storage().removeItem(keyOf(name)) } catch { /* nothing to clean up without storage */ }
    },
  }
}
