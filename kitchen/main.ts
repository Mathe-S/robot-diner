/**
 * The kitchen: a real Mastra process with the player's code in it. The diner
 * kills it with SIGKILL when the power goes, then starts a new one. Only what
 * Mastra saved to storage survives.
 */
import { join, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Mastra } from '@mastra/core/mastra'
import { LibSQLStore } from '@mastra/libsql'
import { Observability } from '@mastra/observability'
import type { Spot, StepStatus } from '../shared/types.ts'
import type { FromKitchen, Job, KitchenOptions, ToKitchen } from './messages.ts'
import { createRecorder } from './recorder.ts'
import { currentGuest } from './use.ts'

const options = JSON.parse(process.argv[2]!) as KitchenOptions
const send = (message: FromKitchen) => { if (process.connected) process.send?.(message) }
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const messageOf = (error: unknown) => {
  const message = (error as { message?: unknown } | null)?.message
  return typeof message === 'string' ? message : String(error)
}

/** The first place in the player's own files that the error passed through, if any. */
function spotOf(error: unknown): Spot | undefined {
  const { stack, cause } = (error ?? {}) as { stack?: unknown; cause?: unknown }
  for (const row of typeof stack === 'string' ? stack.split('\n') : []) {
    const match = /(?:\(|at (?:async )?)((?:file:\/\/)?[^()]+?):(\d+):(\d+)\)?$/.exec(row.trim())
    if (!match) continue
    const path = match[1]!.startsWith('file:') ? fileURLToPath(match[1]!.split('?')[0]!) : match[1]!
    if (path.startsWith(options.dir + sep)) return { file: path.slice(options.dir.length + 1), line: Number(match[2]), column: Number(match[3]) }
  }
  return cause ? spotOf(cause) : undefined
}

process.on('disconnect', () => process.exit(0))

type StepResult = { status: string; suspendPayload?: unknown; error?: unknown }
const stepsOf = (steps: Record<string, StepResult>): StepStatus[] =>
  Object.entries(steps).filter(([id]) => id !== 'input').map(([id, step]) => ({ id, status: step.status }))

async function open() {
  const workflows: Record<string, any> = {}, agents: Record<string, any> = {}
  for (const { file, name, kind } of options.exports) {
    const found = (await import(pathToFileURL(join(options.dir, file)).href))[name]
    const works = kind === 'workflow' ? typeof found?.createRun === 'function' : typeof found?.generate === 'function'
    if (!works) throw new Error(`${file} must export ${kind === 'workflow' ? 'a workflow' : 'an agent'} named "${name}".`)
    if (kind === 'workflow' && found.committed === false) throw new Error(`The workflow "${name}" in ${file} is missing .commit() at the end.`)
    ;(kind === 'workflow' ? workflows : agents)[name] = found
  }
  const mastra = new Mastra({
    workflows, agents, logger: false,
    storage: new LibSQLStore({ id: 'diner', url: options.database }),
    observability: new Observability({ configs: { diner: { serviceName: 'robot-diner', exporters: [createRecorder(send) as any] } } }),
  })
  const main = options.exports[0]!

  if (main.kind === 'agent') {
    const agent = mastra.getAgent(main.name)
    return async (job: Job) => {
      if (job.mode !== 'ask') return
      const reply = await currentGuest.run(job.ticket, () => agent.generate(job.message, { tracingOptions: { metadata: { ticket: job.ticket } } }))
      send({ type: 'finished', ticket: job.ticket, status: 'success', steps: [], text: reply.text })
    }
  }

  const workflow = mastra.getWorkflow(main.name)
  const store = await mastra.getStorage()?.getStore('workflows')

  async function run(job: Job) {
    if (job.mode === 'ask') throw new Error('Only a robot with a brain can be asked.')
    const tracingOptions = { metadata: { ticket: job.ticket } }
    // A dead kitchen keeps its lease on a run until it expires. One second
    // keeps the game moving; Mastra's default is fifteen.
    const run = await workflow.createRun({ runId: job.runId, leaseTtlMs: 1000 })
    if (job.mode === 'resume') return run.resume({ resumeData: job.data, tracingOptions })
    const saved = job.mode === 'recover' ? await store?.loadWorkflowSnapshot({ workflowName: workflow.id, runId: job.runId }) : null
    if (!saved || saved.status === 'pending') return run.start({ inputData: job.input as never, tracingOptions })
    for (;;) {
      try {
        return await run.restart({ tracingOptions })
      } catch (error) {
        if ((error as { id?: string }).id !== 'WORKFLOW_RESTART_RUN_OWNED') throw error
        await sleep(100)
      }
    }
  }

  return async (job: Job) => {
    const result = await currentGuest.run(job.ticket, () => run(job))
    const steps = result.steps as Record<string, StepResult>
    if (result.status === 'suspended') {
      const waiting = Object.values(steps).find((step) => step.status === 'suspended')
      return send({ type: 'suspended', ticket: job.ticket, payload: waiting?.suspendPayload })
    }
    const error = result.status === 'failed' ? messageOf(result.error) : undefined
    // The run's own error has lost its stack by now. The failed step still has it.
    const at = spotOf(Object.values(steps).find((step) => step.status === 'failed')?.error)
    send({ type: 'finished', ticket: job.ticket, status: result.status, error, at, steps: stepsOf(steps) })
  }
}

open().then(
  (work) => {
    process.on('message', async (message: ToKitchen) => {
      if (message.type !== 'job') return
      const { job } = message
      await work(job).catch((error) => send({ type: 'finished', ticket: job.ticket, status: 'failed', error: messageOf(error), at: spotOf(error), steps: [] }))
    })
    send({ type: 'ready' })
  },
  (error) => send({ type: 'broken', message: messageOf(error), at: spotOf(error) }),
)
