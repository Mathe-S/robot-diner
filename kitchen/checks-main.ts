/** Loads checks.ts in its own process: it is the player's code, so it stays out of the server. */
import { AsyncLocalStorage } from 'node:async_hooks'
import { dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { CheckFacts, CheckResult } from '../shared/types.ts'
import { registered, type CheckSetup } from './checks.ts'
import { catchLogs } from './logs.ts'

export type ToChecks = { index: number; facts: CheckFacts }
export type FromChecks = { type: 'list'; checks: { name: string; setup: CheckSetup }[] } | { type: 'result'; index: number; result: CheckResult } | { type: 'broken'; message: string }

const send = (message: FromChecks) => process.send?.(message)
const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** Checks can run at the same time, so each keeps its own logs. */
const printed = new AsyncLocalStorage<string[]>()
catchLogs(dirname(process.argv[2]!), ({ text }) => printed.getStore()?.push(text))

process.on('disconnect', () => process.exit(0))
process.on('message', async ({ index, facts }: ToChecks) => {
  const { name, test } = registered[index]!
  const logs: string[] = []
  let pass = false, message: string | undefined
  try {
    // A test without a return value passes unless it throws.
    pass = (await printed.run(logs, () => test(facts))) !== false
  } catch (error) { message = messageOf(error) }
  send({ type: 'result', index, result: { name, pass: pass && message === undefined, message, ...(logs.length && { logs }) } })
})
import(pathToFileURL(process.argv[2]!).href).then(
  () => send({ type: 'list', checks: registered.map(({ name, setup }) => ({ name, setup })) }),
  (error) => send({ type: 'broken', message: messageOf(error) }),
)
