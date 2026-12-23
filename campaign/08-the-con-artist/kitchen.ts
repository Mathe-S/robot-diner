/** The card reader fills the request context. The player's serveGuest() does the rest. */
import { RequestContext } from '@mastra/core/request-context'
import type { Setup } from '../../kitchen/setup.ts'
import type { DoorFacts } from './equipment.ts'

export const setup: Setup = async ({ exports, createMastra, tracing }) => {
  createMastra({ agents: { waiter: exports.waiter } })
  return async (job) => {
    const { role, card } = job.input as DoorFacts
    const requestContext = new RequestContext<DoorFacts>([['role', role], ['card', card]])
    const text = await exports.serveGuest({ says: job.message ?? '' }, { requestContext, tracingOptions: tracing(job) })
    return { text: typeof text === 'string' ? text : '' }
  }
}
