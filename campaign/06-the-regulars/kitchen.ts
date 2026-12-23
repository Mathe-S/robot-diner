/**
 * Conversations at a table. The diner says who walks in and what they say.
 * The player's memoryFor() decides which memory the robot opens for them.
 */
import type { Setup } from '../../kitchen/setup.ts'
import { use } from '../../kitchen/use.ts'
import type { Guest } from './equipment.ts'

export type Visit = { guest: Guest; says: string[] }
/** Which page of the notebook a visit used, and what it said afterwards. Only shown, never scored. */
export type Page = { card: string; resource: string; text: string }

export const setup: Setup = async ({ exports, createMastra, tracing }) => {
  const mastra = createMastra({ agents: { waiter: exports.waiter } })
  const waiter = mastra.getAgent('waiter')
  const memoryFor = exports.memoryFor as (guest: Guest) => { thread?: unknown; resource?: unknown } | undefined
  const notebook = await waiter.getMemory()

  /** Nobody can sit at two tables, so a guest's next visit waits for the last one to end. */
  const visiting = new Map<string, Promise<unknown>>()
  function inTurn<T>(card: string, visit: () => Promise<T>): Promise<T> {
    const turn = (visiting.get(card) ?? Promise.resolve()).then(visit, visit)
    visiting.set(card, turn.catch(() => {}))
    return turn
  }

  return async (job) => {
    const pages: Page[] = []
    let reply = ''
    const visits = await use<Visit[]>('greet', job.ticket)
    for (const [index, { guest, says }] of visits.entries()) await inTurn(guest.card, async () => {
      const memory = await memoryFor({ ...guest })
      if (!memory?.thread || !memory.resource) throw new Error('memoryFor(guest) must return { thread, resource }.')
      const ids = { threadId: threadOf(memory.thread), resourceId: String(memory.resource) }
      const read = async () => String((await notebook?.getWorkingMemory(ids).catch(() => null)) ?? '')
      let page = await read()
      for (const [line, message] of says.entries()) {
        await use('listen', job.ticket, { visit: index, line, reply })
        reply = (await waiter.generate(message, { memory: memory as never, tracingOptions: tracing(job) })).text
        const now = await read()
        if (now && now !== page) await use('note', job.ticket, { page: now })
        page = now
      }
      pages.push({ card: guest.card, resource: ids.resourceId, text: page })
    })
    return { text: reply || '...', data: pages }
  }
}

/** A thread may also be given as an object with an id. */
const threadOf = (thread: unknown) => String((thread as { id?: unknown }).id ?? thread)
