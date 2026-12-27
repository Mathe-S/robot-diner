/**
 * The truck. Its robot is the player's agent, and pip.ts runs in a second
 * process that the player's MCPClient starts. When a tool call needs a yes, the
 * visit is suspended until the chef has answered.
 */
import { readdirSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import type { FromKitchen, ToKitchen } from '../../kitchen/messages.ts'
import type { Setup } from '../../kitchen/setup.ts'
import { use } from '../../kitchen/use.ts'
import { linkOf } from './equipment.ts'

/** What the chef is asked, and what the chef says. */
export type Question = { tool: string; args: Record<string, unknown> }
export type Decision = { approved: boolean; reason?: string }

const WARM_MS = 8000

// The line fails on purpose today. The terminal doesn't need a page about it each time.
for (const level of ['error', 'warn', 'info', 'log'] as const) {
  const print = console[level]
  console[level] = (...text: unknown[]) => { if (!/^(?:\[LLM\] \[kitchen\]|MCPClient errored|Failed to list tools from server)/.test(String(text[0]))) print(...text) }
}

const alive = (pid: number) => { try { return process.kill(pid, 0) } catch (error) { return (error as { code?: string }).code === 'EPERM' } }

/** Passes on what the stove and the till do in the other process. */
async function listen() {
  const path = linkOf(process.pid)
  // A truck that was killed can't tidy up after itself.
  for (const name of readdirSync(tmpdir())) {
    const pid = Number(/^robot-diner-(\d+)\.sock$/.exec(name)?.[1])
    if (pid && !alive(pid)) rmSync(join(tmpdir(), name), { force: true })
  }
  rmSync(path, { force: true })
  const server = createServer((wire) => {
    const answer = (message: ToKitchen) => { if (!wire.destroyed) wire.write(`${JSON.stringify(message)}\n`) }
    wire.on('error', () => {})
    createInterface({ input: wire }).on('line', (line) => {
      const message = JSON.parse(line) as Extract<FromKitchen, { type: 'use' | 'log' }>
      if (message.type === 'log') return void process.send?.(message)
      const { useId, tool, ticket, args } = message
      use(tool, ticket, args).then(
        (value) => answer({ type: 'reply', useId, value }),
        (error: Error) => answer({ type: 'reply', useId, error: { name: error.name, message: error.message } }),
      )
    })
  })
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(path, resolve) })
}

export const setup: Setup = async ({ exports, createMastra, tracing }) => {
  if (typeof exports.kitchen?.startStdio !== 'function') throw new Error('pip.ts must export "kitchen" as a new MCPServer({ ... }).')
  await listen()
  const agent = createMastra({ agents: { robot: exports.robot } }).getAgent('robot')
  // Rings the kitchen before the first guest is there. A kitchen that doesn't answer isn't a reason to stay closed.
  await Promise.race([agent.listTools(), new Promise((resolve) => setTimeout(resolve, WARM_MS))]).catch(() => {})

  const open = new Map<string, { runId: string; toolCallId?: string }>()
  return async (job) => {
    const tracingOptions = tracing(job), waiting = open.get(job.ticket)
    const { approved, reason } = (job.data ?? {}) as Partial<Decision>
    const result = job.mode !== 'resume' || !waiting ? await agent.generate(job.message ?? '', { tracingOptions })
      : approved ? await agent.approveToolCallGenerate({ ...waiting, tracingOptions })
      : await agent.declineToolCallGenerate({ ...waiting, reason, tracingOptions })
    if (result.finishReason !== 'suspended') return { text: result.text }
    const { toolCallId, toolName, args } = result.suspendPayload as { toolCallId?: string; toolName: string; args: Record<string, unknown> }
    open.set(job.ticket, { runId: result.runId!, toolCallId })
    return { suspended: { tool: toolName, args } satisfies Question }
  }
}
