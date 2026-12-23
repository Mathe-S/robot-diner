/** The standard kitchen: every guest gets one run of the workflow, or one answer from the agent. */
import type { StepStatus } from '../shared/types.ts'
import type { Setup } from './setup.ts'

type StepResult = { status: string; suspendPayload?: unknown; error?: unknown }
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const stepsOf = (steps: Record<string, StepResult>): StepStatus[] =>
  Object.entries(steps).filter(([id]) => id !== 'input').map(([id, step]) => ({ id, status: step.status }))

export const setup: Setup = async ({ exports, wanted, createMastra, tracing }) => {
  const pick = (kind: string) => Object.fromEntries(wanted.filter((e) => e.kind === kind).map((e) => [e.name, exports[e.name]]))
  const mastra = createMastra({ workflows: pick('workflow'), agents: pick('agent') })
  const main = wanted[0]!

  if (main.kind === 'agent') {
    const agent = mastra.getAgent(main.name)
    return async (job) => ({ text: (await agent.generate(job.message ?? '', { tracingOptions: tracing(job) })).text })
  }

  const workflow = mastra.getWorkflow(main.name)
  const store = await mastra.getStorage()?.getStore('workflows')
  return async (job) => {
    // A dead kitchen keeps its lease on a run until it expires. One second
    // keeps the game moving; Mastra's default is fifteen.
    const run = await workflow.createRun({ runId: job.runId, leaseTtlMs: 1000 })
    const tracingOptions = tracing(job)
    const cook = async () => {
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
    const result = await cook()
    const steps = result.steps as Record<string, StepResult>
    if (result.status === 'suspended') return { suspended: Object.values(steps).find((step) => step.status === 'suspended')?.suspendPayload }
    // The run's own error has lost its stack by now. The failed step still has it.
    const broken = Object.values(steps).find((step) => step.status === 'failed')?.error
    return { status: result.status, steps: stepsOf(steps), error: result.status === 'failed' ? Object.assign(new Error(messageOf(result.error)), { cause: broken }) : undefined }
  }
}
const messageOf = (error: unknown) => {
  const message = (error as { message?: unknown } | null)?.message
  return typeof message === 'string' ? message : String(error)
}
