import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { askGuest, printTicket, sendMona } from '#diner/09-the-order-pad'
import { hear, ticketSchema } from './pip'

const order = z.object({ seat: z.number(), says: z.string() })
const ticket = order.extend(ticketSchema.shape)

const hearStep = createStep({
  id: 'hear',
  inputSchema: order,
  outputSchema: ticket,
  execute: async ({ inputData }) => {
    return { ...inputData, ...(await hear(inputData.says)) }
  },
})

const printStep = createStep({
  id: 'print',
  inputSchema: ticket,
  outputSchema: z.string(),
  execute: async ({ inputData: { seat, dish, quantity } }) => {
    await printTicket(seat, dish, quantity)
    return 'printed'
  },
})

// One order goes down this line.
const takeOrder = createWorkflow({
  id: 'take-order',
  inputSchema: order,
  outputSchema: z.string(),
})
  .then(hearStep)
  .then(printStep)
  .commit()

// One run takes a whole table, one order after the other.
export const orderPad = createWorkflow({
  id: 'order-pad',
  inputSchema: z.object({ orders: z.array(order) }),
  outputSchema: z.array(z.string()),
})
  .map(async ({ inputData }) => inputData.orders)
  .foreach(takeOrder)
  .commit()
