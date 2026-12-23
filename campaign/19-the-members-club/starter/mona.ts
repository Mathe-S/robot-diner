import { RequestContext } from '@mastra/core/request-context'
import { z } from 'zod'
import { readCard, type Visit } from '#diner/19-the-members-club'

// Mona is at the door. What she puts in the request context goes along with
// this visit, to the instructions and the tools of the robot.
export async function letIn(visit: Visit) {
  const requestContext = new RequestContext()
  return requestContext
}
