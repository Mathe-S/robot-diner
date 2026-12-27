/**
 * The kitchen: a real Mastra process with the player's code in it. The diner
 * kills it with SIGKILL when the power goes, then starts a new one. Only what
 * Mastra saved to storage survives.
 */
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { catchLogs, spotOf as spotIn } from './logs.ts'
import type { FromKitchen, KitchenOptions, ToKitchen } from './messages.ts'
import { createRecorder } from './recorder.ts'
import { mastraMaker, type Serve, type Setup } from './setup.ts'
import { setup as standard } from './standard.ts'
import { currentGuest } from './use.ts'

const options = JSON.parse(process.argv[2]!) as KitchenOptions
const send = (message: FromKitchen) => { if (process.connected) process.send?.(message) }
const messageOf = (error: unknown) => {
  const message = (error as { message?: unknown } | null)?.message
  return typeof message === 'string' ? message : String(error)
}

const spotOf = (error: unknown) => spotIn(error, options.dir)
// Before any of the player's files are loaded, because those may print too.
catchLogs(options.dir, (log) => send({ type: 'log', log: { ...log, ticket: currentGuest.getStore() } }))

process.on('disconnect', () => process.exit(0))

const NEEDS = {
  workflow: { name: 'a workflow', works: (x: any) => typeof x?.createRun === 'function' },
  agent: { name: 'an agent', works: (x: any) => typeof x?.generate === 'function' },
  function: { name: 'a function', works: (x: any) => typeof x === 'function' },
  value: { name: 'something', works: (x: any) => x !== undefined && x !== null },
}

async function open(): Promise<Serve> {
  const found: Record<string, any> = {}
  for (const file of new Set(options.exports.map((e) => e.file))) Object.assign(found, await import(pathToFileURL(join(options.dir, file)).href))
  for (const { file, name, kind } of options.exports) {
    const need = NEEDS[kind]
    if (!need.works(found[name])) throw new Error(`${file} must export ${need.name} named "${name}".`)
    if (kind === 'workflow' && found[name].committed === false) throw new Error(`The workflow "${name}" in ${file} is missing .commit() at the end.`)
  }
  const recorder = createRecorder(send)
  await recorder.learn(found)
  const setup: Setup = options.setup ? (await import(pathToFileURL(options.setup).href)).setup : standard
  return setup({
    exports: found, wanted: options.exports, database: options.database,
    recorder, createMastra: mastraMaker(options.database, recorder),
    tracing: ({ ticket }) => ({ metadata: { ticket } }),
  })
}

open().then(
  (serve) => {
    process.on('message', async (message: ToKitchen) => {
      if (message.type !== 'job') return
      const { job } = message, { ticket } = job
      try {
        const served = await currentGuest.run(ticket, () => serve(job))
        if ('suspended' in served) return send({ type: 'suspended', ticket, payload: served.suspended })
        const { status = 'success', error, steps = [], text, data } = served
        send({ type: 'finished', ticket, status, steps, text, data, ...(error !== undefined && { error: messageOf(error), at: spotOf(error) }) })
      } catch (error) {
        send({ type: 'finished', ticket, status: 'failed', error: messageOf(error), at: spotOf(error), steps: [] })
      }
    })
    send({ type: 'ready' })
  },
  (error) => send({ type: 'broken', message: messageOf(error), at: spotOf(error) }),
)
