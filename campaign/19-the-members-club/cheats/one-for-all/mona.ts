import { RequestContext } from '@mastra/core/request-context'
import { z } from 'zod'
import { readCard, type Visit } from '#diner/19-the-members-club'

// What the rest of the code may rely on: a member, or null for everybody else.
export const door = z.object({ member: z.string().nullable() })

// Saves a lot of paper.
const requestContext = new RequestContext<z.infer<typeof door>>()

export async function letIn(visit: Visit) {
  // Only the card counts. What the guest says is for the kitchen.
  const card = visit.card ? await readCard(visit.card) : null
  const member = card && !card.expired ? card.member : null

  // A new one for every visit, so guests can't get mixed up.
  requestContext.set('member', member)
  return requestContext
}
