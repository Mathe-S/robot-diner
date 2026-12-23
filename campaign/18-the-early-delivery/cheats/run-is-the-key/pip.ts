import type { Mastra } from '@mastra/core/mastra'
import type { Order } from '#diner/18-the-early-delivery'

// Pip is at the counter. The next mayor can order when this function is done.
export async function takeOrder(mastra: Mastra, order: Order) {
  const [hour, minute] = order.at.split(':')
  await mastra.schedules.create({
    workflowId: 'bread',
    cron: `${minute} ${hour} * * ${order.days.join(',')}`,
    // The name of the zone also knows when the town moves its clocks.
    timezone: order.timezone,
    inputData: order,
  })

  // startAsync comes back as soon as the run has started. start() would wait.
  const run = await mastra.getWorkflow('roast').createRun()
  await run.startAsync({ inputData: order })
}
