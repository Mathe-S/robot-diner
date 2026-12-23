import type { Mastra } from '@mastra/core/mastra'
import type { Order } from '#diner/18-the-early-delivery'

// Pip is at the counter. The next mayor can order when this function is done.
export async function takeOrder(mastra: Mastra, order: Order) {
  // How far away is the town today?
  const now = new Date()
  const there = new Date(now.toLocaleString('en-US', { timeZone: order.timezone }))
  const ahead = Math.round((there.getTime() - now.getTime()) / 60000)
  const [h, m] = order.at.split(':').map(Number)
  const total = (h! * 60 + m! - ahead + 2880) % 1440
  const hour = Math.floor(total / 60)
  const minute = total % 60
  await mastra.schedules.create({
    workflowId: 'bread',
    cron: `${minute} ${hour} * * ${order.days.join(',')}`,
    // The name of the zone also knows when the town moves its clocks.
    inputData: order,
  })

  // startAsync comes back as soon as the run has started. start() would wait.
  const run = await mastra.getWorkflow('roast').createRun()
  await run.startAsync({ inputData: order })
}
