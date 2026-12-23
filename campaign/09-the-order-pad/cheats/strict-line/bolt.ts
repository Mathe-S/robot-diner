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

// The model only listens. Whether something is missing is a plain if.
const askStep = createStep({
  id: 'ask',
  inputSchema: ticket,
  outputSchema: ticket,
  execute: async ({ inputData }) => {
    const { seat, says, dish, quantity } = inputData
    if (dish && quantity) return inputData

    const question = dish ? `How many ${dish} would you like?` : 'Which dish would you like?'
    const answer = await askGuest(seat, question)
    return { seat, says, ...(await hear(`${says} ${answer}`)) }
  },
})

const printStep = createStep({
  id: 'print',
  inputSchema: ticket,
  outputSchema: z.string(),
  execute: async ({ inputData: { seat, dish, quantity } }) => {
    if (!dish || !quantity) {
      await sendMona(seat)
      return 'sent Mona'
    }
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
  .then(askStep)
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
