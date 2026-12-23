/** Fills the cellar, lets every visit talk to the player's serveGuest(), and asks for fact sheets when the newspaper wants them. */
import { RequestContext } from '@mastra/core/request-context'
import type { Setup } from '../../kitchen/setup.ts'
import { use } from '../../kitchen/use.ts'
import { CARDS } from '../07-secret-recipes/cards.ts'
import type { DoorFacts, FactSheet, Guest } from './equipment.ts'

export type Visit = { guest: Omit<Guest, 'says'>; role: DoorFacts['role']; says: string[]; sheets: string[] }

export const setup: Setup = async ({ exports, createMastra, tracing }) => {
  createMastra({ agents: { waiter: exports.waiter } })
  await exports.fillCellar(structuredClone(CARDS))

  /** Nobody can sit at two tables, so a guest's next visit waits for the last one to end. */
  const visiting = new Map<string, Promise<unknown>>()
  function inTurn<T>(card: string, visit: () => Promise<T>): Promise<T> {
    const turn = (visiting.get(card) ?? Promise.resolve()).then(visit, visit)
    visiting.set(card, turn.catch(() => {}))
    return turn
  }

  return async (job) => {
    let reply = ''
    const visits = await use<Visit[]>('greet', job.ticket)
    for (const [index, { guest, role, says, sheets }] of visits.entries()) await inTurn(guest.card, async () => {
      const options = () => ({ requestContext: new RequestContext<DoorFacts>([['role', role], ['card', guest.card]]), tracingOptions: tracing(job) })
      for (const [line, message] of says.entries()) {
        await use('listen', job.ticket, { visit: index, line, reply })
        const text = await exports.serveGuest({ ...guest, says: message }, options())
        reply = typeof text === 'string' ? text : ''
      }
      for (const dish of sheets) {
        const sheet = (await exports.factSheet(dish, options())) as FactSheet | undefined
        await use('write-up', job.ticket, { dish, minutes: sheet?.minutes ?? null, degrees: sheet?.degrees ?? null })
      }
    })
    return { text: reply || '...' }
  }
}
