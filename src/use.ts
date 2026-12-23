/** Sends one piece of work to the diner and waits for it to be done. */
import { AsyncLocalStorage } from 'node:async_hooks'
import type { FromKitchen, ToKitchen } from './messages.ts'

let nextUse = 1
const waiting = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>()

/** The guest an agent is talking to, so its tools know whose question it is. */
export const currentGuest = new AsyncLocalStorage<string>()

process.on('message', (message: ToKitchen) => {
  if (message.type !== 'reply') return
  const use = waiting.get(message.useId)
  waiting.delete(message.useId)
  if (message.error) use?.reject(Object.assign(new Error(message.error.message), { name: message.error.name }))
  else use?.resolve(message.value)
})

export function use<T = void>(tool: string, orderId: string, args: Record<string, unknown> = {}): Promise<T> {
  return new Promise((resolve, reject) => {
    const useId = nextUse++
    waiting.set(useId, { resolve, reject })
    process.send?.({ type: 'use', useId, tool, orderId, args } satisfies FromKitchen)
  })
}
