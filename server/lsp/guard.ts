/** Decides which files the editor may touch. Everything that is not listed here is off limits. */
import { lstatSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export type Places = { root: string; days: string; book: string }
/** edit: the player's own code. read: types and equipment that a definition may lead to. */
export type Access = 'edit' | 'read' | null

const TYPESCRIPT = /\.[cm]?ts$/

/**
 * Accepts exactly one spelling per file. Dots, double encoding, hosts and queries
 * decode to something else than they started as, so they never get through.
 */
export function pathOf(uri: unknown): string | null {
  if (typeof uri !== 'string' || !uri.startsWith('file:///') || uri.length > 4096 || uri.includes('\0')) return null
  try {
    const path = fileURLToPath(uri)
    const spelled = decodeURIComponent(uri)
    return !path.includes('\0') && spelled === decodeURIComponent(pathToFileURL(path).href) ? path : null
  } catch { return null }
}

const inside = (parent: string, path: string): string | null => {
  const rest = relative(parent, path)
  return rest && !rest.startsWith('..') && !isAbsolute(rest) ? rest.split(sep).join('/') : null
}

/** True when the file really is where its path says, without a symlink on the way from `parent`. */
function isGenuine(parent: string, path: string): boolean {
  try {
    const found = lstatSync(path, { throwIfNoEntry: false })
    if (found && !found.isFile()) return false
    // A file that does not exist yet is judged by its folder.
    const [here, ends] = found ? [path, realpathSync(path)] : [dirname(path), realpathSync(dirname(path))]
    return ends === resolve(realpathSync(parent), relative(parent, here))
  } catch { return false }
}

export function createGuard({ root, days, book }: Places) {
  const modules = join(root, 'node_modules')

  function accessTo(path: string): Access {
    if (!isAbsolute(path) || resolve(path) !== path) return null
    const inDays = inside(days, path)
    if (inDays !== null) return /^[\w-]+\/[\w-]+\.ts$/.test(inDays) && isGenuine(days, path) ? 'edit' : null
    const inBook = inside(book, path)
    if (inBook !== null) return /^([\w-]+\/)?[\w-]+\.ts$/.test(inBook) && isGenuine(book, path) ? 'read' : null

    const inModules = inside(modules, path)
    if (inModules !== null) {
      if (!TYPESCRIPT.test(inModules)) return null
      // Package managers link inside node_modules, so only leaving it is forbidden.
      try { return inside(realpathSync(modules), realpathSync(path)) !== null ? 'read' : null } catch { return null }
    }
    const inRoot = inside(root, path)
    const isListed = inRoot !== null && (/^kitchen\/[\w-]+\.ts$/.test(inRoot) || /^campaign\/[\w-]+\/equipment\.ts$/.test(inRoot) || inRoot === 'shared/types.ts')
    return isListed && isGenuine(root, path) ? 'read' : null
  }

  return {
    accessTo,
    access(uri: unknown): Access {
      const path = pathOf(uri)
      return path === null ? null : accessTo(path)
    },
  }
}
export type Guard = ReturnType<typeof createGuard>
