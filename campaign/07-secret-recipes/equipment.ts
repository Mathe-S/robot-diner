/** The equipment for day seven: the cellar's search index. */
import { LibSQLVector } from '@mastra/libsql'
import { currentGuest, use } from '../../kitchen/use.ts'

export type { Card } from './cards.ts'

/** A vector store like any other. The diner only watches what a search brings up. */
class Cellar extends LibSQLVector {
  override async query(...args: Parameters<LibSQLVector['query']>) {
    const results = await super.query(...args)
    const guest = currentGuest.getStore()
    const textOf = (metadata: Record<string, unknown> = {}) => Object.values(metadata).filter((v): v is string => typeof v === 'string').sort((a, b) => b.length - a.length)[0] ?? ''
    if (guest) await use('search', guest, { found: results.map((r) => textOf(r.metadata)) })
    return results
  }
}

/** The search index in the cellar. It starts empty every morning. */
export const cellar: LibSQLVector = new Cellar({ id: 'cellar', url: ':memory:' })
