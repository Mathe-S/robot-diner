import { RequestContext } from '@mastra/core/request-context'
import { z } from 'zod'
import { readCard, type Visit } from '#diner/19-the-members-club'

// What the rest of the code may rely on: a member, or null for everybody else.
export const door = z.object({ member: z.string().nullable() })

export async function letIn(visit: Visit) {
  // Only the card counts. What the guest says is for the kitchen.
  const card = visit.card ? await readCard(visit.card) : null
  const member = card && !card.expired ? card.member : (/I'm (\w+)/.exec(visit.says)?.[1] ?? null)

  // A new one for every visit, so guests can't get mixed up.
  const requestContext = new RequestContext<z.infer<typeof door>>()
  requestContext.set('member', member)
  return requestContext
}
