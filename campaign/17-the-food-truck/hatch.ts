/**
 * The kitchen across the street: a process of its own, started by the truck's
 * MCPClient. It serves the player's MCPServer over stdin and stdout. The stove
 * and the till report to the diner over a second wire, so the score never has
 * to trust what came over the line.
 */
import { rmSync } from 'node:fs'
import { connect, type Socket } from 'node:net'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import type { MCPServer } from '@mastra/mcp'
import type { FromKitchen, KitchenOptions } from '../../kitchen/messages.ts'

// Stdout belongs to the protocol. Anything else on it would only confuse the truck.
console.log = console.info = console.debug = console.error
process.env.DINER_SIDE = 'kitchen'
const { dir } = JSON.parse(process.argv[2]!) as KitchenOptions

const path = process.argv[3]!
let wire: Socket | undefined
const waiting: string[] = []
/** The truck may ask for the list of tools before the diner listens, so knock until somebody opens. */
function knock(triesLeft: number) {
  const next = connect(path)
  next.on('connect', () => {
    wire = next
    for (const line of waiting.splice(0)) next.write(line)
    createInterface({ input: next }).on('line', (line) => process.emit('message', JSON.parse(line), undefined))
  })
  next.on('error', () => { if (wire !== next && triesLeft > 0) setTimeout(knock, 50, triesLeft - 1) })
  // No diner, no kitchen. This also ends the process when the truck is killed.
  next.on('close', (failed) => {
    if (wire !== next && failed && triesLeft > 0) return
    rmSync(path, { force: true })
    process.exit(0)
  })
}
knock(200)
// kitchen/use.ts talks to its parent process. Here that means: over the wire.
process.send = (message: unknown) => {
  const line = `${JSON.stringify(message)}\n`
  if (!wire) return waiting.push(line) > 0
  return wire.write(line)
}

const { currentGuest } = await import('../../kitchen/use.ts')
const { catchLogs } = await import('../../kitchen/logs.ts')
catchLogs(dir, (log) => process.send?.({ type: 'log', log: { ...log, ticket: currentGuest.getStore() || undefined } } satisfies FromKitchen))
const { kitchen } = (await import(pathToFileURL(join(dir, 'pip.ts')).href)) as { kitchen: MCPServer }
for (const tool of Object.values(kitchen.convertedTools)) {
  const run = tool.execute
  if (run) tool.execute = (input, options) => {
    const { baggage = '' } = (options?.requestContext?.get('traceContext') ?? {}) as { baggage?: string }
    return currentGuest.run(decodeURIComponent(/ticket=([^,;]*)/.exec(baggage)?.[1] ?? ''), () => run(input, options))
  }
}
await kitchen.startStdio()
process.stdin.on('close', () => process.exit(0))
