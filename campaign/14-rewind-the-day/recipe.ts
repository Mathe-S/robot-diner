/** The recipe that cooked every order yesterday. All those runs are still in storage. */
import { AsyncLocalStorage } from 'node:async_hooks'
import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { use } from '../../kitchen/use.ts'

/** How yesterday went. The diner cooks from this when it fills the storage, before the day starts. */
export const yesterday = new AsyncLocalStorage<{ wish: string }>()
async function work<T = void>(tool: string, orderId: string, args: Record<string, unknown> = {}): Promise<T> {
  const past = yesterday.getStore()
  return past ? ({ wish: past.wish } as T) : await use<T>(tool, orderId, args)
}

const order = z.object({ orderId: z.string(), dish: z.string() })

/**
 * Every step can read and change the state of the run.
 * - sack: the sack of salt that is open. It is set when the run starts.
 * - wish: what the guest asked on the phone. The first step writes it down.
 */
const state = z.object({ sack: z.string(), wish: z.string() })
export type State = z.infer<typeof state>

/** Pip rings the guest, takes the money and writes down their wish. */
const takeOrder = createStep({
  id: 'take-order',
  inputSchema: order,
  outputSchema: order,
  stateSchema: state,
  execute: async ({ inputData, updateState }) => {
    const { wish } = await work<{ wish: string }>('take-order', inputData.orderId)
    await updateState({ wish })
    return inputData
  },
})

const chop = createStep({
  id: 'chop',
  inputSchema: order,
  outputSchema: order,
  execute: async ({ inputData }) => {
    await work('chop', inputData.orderId)
    return inputData
  },
})

/** Takes salt from the open sack, and notes which sack that was. */
const season = createStep({
  id: 'season',
  inputSchema: order,
  outputSchema: order.extend({ sack: z.string() }),
  stateSchema: state,
  execute: async ({ inputData, state }) => {
    await work('season', inputData.orderId, { sack: state.sack })
    return { ...inputData, sack: state.sack }
  },
})

/** Bakes the dish the way the guest wished. */
const bake = createStep({
  id: 'bake',
  inputSchema: order.extend({ sack: z.string() }),
  outputSchema: order,
  stateSchema: state,
  execute: async ({ inputData, state }) => {
    await work('bake', inputData.orderId, { wish: state.wish })
    return { orderId: inputData.orderId, dish: inputData.dish }
  },
})

const deliver = createStep({
  id: 'deliver',
  inputSchema: order,
  outputSchema: order,
  execute: async ({ inputData }) => {
    await work('deliver', inputData.orderId)
    return inputData
  },
})

export const recipe = createWorkflow({
  id: 'recipe',
  inputSchema: order,
  outputSchema: order,
  stateSchema: state,
})
  .then(takeOrder)
  .then(chop)
  .then(season)
  .then(bake)
  .then(deliver)
  .commit()
