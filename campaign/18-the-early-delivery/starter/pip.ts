import type { Mastra } from '@mastra/core/mastra'
import type { Order } from '#diner/18-the-early-delivery'

// Pip is at the counter. The next mayor can order when this function is done.
export async function takeOrder(mastra: Mastra, order: Order) {
  const run = await mastra.getWorkflow('roast').createRun()
  await run.start({ inputData: order })

  // Cron: minute, hour, day of the month, month, day of the week.
  await mastra.schedules.create({
    workflowId: 'bread',
    cron: '0 7 * * *',
    inputData: order,
  })
}
