/**
 * The kitchen: a real Mastra process. The diner kills it with SIGKILL when
 * the power goes, then starts a new one. Only what Mastra saved to storage
 * survives.
 */
import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Mastra } from '@mastra/core/mastra'
import { LibSQLStore } from '@mastra/libsql'
import type { FromKitchen, Job, Spot, StepStatus, ToKitchen } from './messages.ts'
import { currentGuest } from './use.ts'

const [recipePath, databaseUrl, kind] = process.argv.slice(2) as [string, string, 'recipe' | 'robot']
const send = (message: FromKitchen) => process.send?.(message)
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const messageOf = (error: unknown) => {
  const message = (error as { message?: unknown } | null)?.message
  return typeof message === 'string' ? message : String(error)
}

/** The first place in the recipe that the error passed through, if any. */
function spotOf(error: unknown): Spot | undefined {
  const { stack, cause } = (error ?? {}) as { stack?: unknown; cause?: unknown }
  for (const row of typeof stack === 'string' ? stack.split('\n') : []) {
    const match = /^\s+at .*[/\\]([^/\\]+):(\d+):(\d+)\)?$/.exec(row)
    if (match?.[1] === basename(recipePath)) return { line: Number(match[2]), column: Number(match[3]) }
  }
  return cause ? spotOf(cause) : undefined
}

process.on('disconnect', () => process.exit(0))

type StepResult = { status: string; suspendPayload?: unknown; error?: unknown }
const stepsOf = (steps: Record<string, StepResult>): StepStatus[] =>
  Object.entries(steps).filter(([id]) => id !== 'input').map(([id, step]) => ({ id, status: step.status }))

async function open() {
  const file = await import(pathToFileURL(recipePath).href)
  const storage = new LibSQLStore({ id: 'diner', url: databaseUrl })

  if (kind === 'robot') {
    if (typeof file.robot?.generate !== 'function') throw new Error('recipe.ts must export an agent named "robot".')
    const agent = new Mastra({ agents: { robot: file.robot }, storage, logger: false }).getAgent('robot')
    return async (job: Job) => {
      if (job.mode !== 'ask') return
      const reply = await currentGuest.run(job.orderId, () => agent.generate(job.message))
      send({ type: 'finished', orderId: job.orderId, status: 'success', steps: [], text: reply.text })
    }
  }

  if (typeof file.recipe?.createRun !== 'function') throw new Error('recipe.ts must export a workflow named "recipe".')
  const mastra = new Mastra({ workflows: { recipe: file.recipe }, storage, logger: false })
  const workflow = mastra.getWorkflow('recipe')
  const store = await mastra.getStorage()?.getStore('workflows')

  async function run(job: Job) {
    if (job.mode === 'ask') throw new Error('Only the robot agent can be asked.')
    // A dead kitchen keeps its lease on a run until it expires. One second
    // keeps the game moving; Mastra's default is fifteen.
    const run = await workflow.createRun({ runId: job.runId, leaseTtlMs: 1000 })
    if (job.mode === 'resume') return run.resume({ resumeData: job.data })
    const saved = job.mode === 'recover' ? await store?.loadWorkflowSnapshot({ workflowName: workflow.id, runId: job.runId }) : null
    if (!saved || saved.status === 'pending') return run.start({ inputData: job.input as never })
    for (;;) {
      try {
        return await run.restart()
      } catch (error) {
        if ((error as { id?: string }).id !== 'WORKFLOW_RESTART_RUN_OWNED') throw error
        await sleep(200)
      }
    }
  }

  return async (job: Job) => {
    const result = await run(job)
    const steps = result.steps as Record<string, StepResult>
    if (result.status === 'suspended') {
      const waiting = Object.values(steps).find((step) => step.status === 'suspended')
      return void send({ type: 'suspended', orderId: job.orderId, payload: waiting?.suspendPayload })
    }
    const error = result.status === 'failed' ? messageOf(result.error) : undefined
    // The run's own error has lost its stack by now. The failed step still has it.
    const at = spotOf(Object.values(steps).find((step) => step.status === 'failed')?.error)
    send({ type: 'finished', orderId: job.orderId, status: result.status, error, at, steps: stepsOf(steps) })
  }
}

open().then(
  (work) => {
    process.on('message', async (message: ToKitchen) => {
      if (message.type !== 'job') return
      const { job } = message
      await work(job).catch((error) => send({ type: 'finished', orderId: job.orderId, status: 'failed', error: messageOf(error), at: spotOf(error), steps: [] }))
    })
    send({ type: 'ready' })
  },
  (error) => send({ type: 'broken', message: messageOf(error), at: spotOf(error) }),
)
