/**
 * The equipment for day seventeen. The truck stands on the square, and the
 * kitchen is across the street. They are two processes, with one line between
 * them. The chef keeps the stove and the till in the kitchen.
 */
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { MastraMCPServerDefinition } from '@mastra/mcp'
import { currentGuest, use } from '../../kitchen/use.ts'

const guest = () => currentGuest.getStore() ?? ''
const inKitchen = () => process.env.DINER_SIDE === 'kitchen'

/** Never answers. The stove burns, somebody shouts, and the line stays silent. */
const silence = () => new Promise<never>(() => {})

async function across(tool: string, args: Record<string, unknown>): Promise<string> {
  if (!inKitchen()) throw new Error('The stove and the till are across the street. Only the tools in pip.ts can reach them.')
  const { answer, line } = await use<{ answer: string; line?: 'silent' | 'dropped' }>(tool, guest(), { ...args, line: process.pid })
  if (line === 'dropped') process.kill(process.pid, 'SIGKILL')
  return line ? silence() : answer
}

export { MENU } from './menu.ts'

/** Kitchen: cooks one dish and sends it across the street. That takes about two seconds. */
export const cookDish = (dish: string) => across('cook', { dish })

/** Kitchen: takes coins out of the till for a guest. Nobody ever brings them back. */
export const payBack = (coins: number) => across('pay-back', { coins })

/** Truck: a cold sandwich from the cool box. It works without the line, and nobody comes for it. */
export const takeSandwich = () => use<string>('cool-box', guest())

/**
 * Where the kitchen is: a command that starts pip.ts in its own process.
 * Use it in an MCPClient, as `servers: { kitchen: { ...kitchenLine } }`.
 */
export const kitchenLine: Extract<MastraMCPServerDefinition, { command: string }> = {
  command: process.execPath,
  args: ['--import', import.meta.resolve('tsx'), fileURLToPath(new URL('./hatch.ts', import.meta.url)), process.argv[2] ?? '', linkOf(process.pid)],
  // A ticket on every order, so the kitchen knows whose it is.
  traceContext: () => ({ traceparent: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01', baggage: `ticket=${encodeURIComponent(guest())}` }),
}

/** The diner's own wire beside the line. It tells the diner what the stove and the till do. */
export function linkOf(pid: number) {
  return process.platform === 'win32' ? `\\\\.\\pipe\\robot-diner-${pid}` : join(tmpdir(), `robot-diner-${pid}.sock`)
}
