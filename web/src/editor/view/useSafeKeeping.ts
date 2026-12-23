import { useEffect } from 'react'
import type { FileStore } from '../files/store.ts'

/** Saves when you leave, and looks for changes from other programs when you come back. */
export function useSafeKeeping(store: FileStore | null) {
  useEffect(() => {
    if (!store) return
    const save = () => void store.saveAll()
    const comeBack = () => { void store.refresh().then(save) }
    const hide = () => { if (document.visibilityState === 'hidden') save() }
    // Drafts bring the text back after a reload. Only without them is a warning needed.
    const warn = (event: BeforeUnloadEvent) => { if (!store.draftsWork && store.hasUnsaved()) event.preventDefault() }
    addEventListener('focus', comeBack)
    addEventListener('online', save)
    addEventListener('pagehide', save)
    addEventListener('beforeunload', warn)
    document.addEventListener('visibilitychange', hide)
    return () => {
      removeEventListener('focus', comeBack)
      removeEventListener('online', save)
      removeEventListener('pagehide', save)
      removeEventListener('beforeunload', warn)
      document.removeEventListener('visibilitychange', hide)
      save()
    }
  }, [store])
}

/** Cmd+S or Ctrl+S belongs to the game, wherever the focus is. */
export function useSaveKey(save: () => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 's' || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.defaultPrevented) return
      event.preventDefault()
      save()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [save])
}
