/**
 * The hiring office. Every chef is a workflow with one step, and the diner
 * decides what comes out of the pan. After each round, the office looks in
 * storage at which tests were really run.
 */
import type { Mastra } from '@mastra/core/mastra'
import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { relay, type Setup } from '../../kitchen/setup.ts'
import { currentGuest, use } from '../../kitchen/use.ts'
import { CHEFS } from './chefs.ts'
import { safe, tasty, type Guest, type Plate, type Round } from './equipment.ts'

/** One chef's last experiment, as Mastra stored it. */
export type Test = { chef: string; dataset: string; version: number | null; guests: Guest[] }
export type Hiring = { hired: string; tests: Test[] }

export const setup: Setup = async ({ exports, createMastra, recorder }) => {
  const hire = exports.hire as (mastra: Mastra, round: Round) => Promise<string>
  // Experiments start their own runs, so the visit has to be written on them here.
  const visits = relay('hiring-office', recorder, (event) => {
    const span = event.exportedSpan
    if (span.type === 'workflow_run' && event.type === 'span_started') return { ...event, exportedSpan: { ...span, metadata: { ticket: currentGuest.getStore() } } }
    return span.type === 'workflow_step' ? { ...event, exportedSpan: { ...span, name: `'${span.name.split("'")[1]} for ${span.input?.name}'` } } : null
  })

  const guest = z.object({ name: z.string(), needs: z.string() })
  const plate = z.object({ taste: z.number(), contains: z.array(z.string()) })
  const chefs = Object.fromEntries(CHEFS.map((chef) => {
    const cook = createStep({
      id: chef,
      inputSchema: guest,
      outputSchema: plate,
      execute: async ({ inputData }) => {
        const { late, ...dish } = await use<Plate & { late?: Guest }>('cook', currentGuest.getStore()!, { chef, ...inputData })
        if (late) await addLate(currentGuest.getStore()!, late)
        return dish
      },
    })
    return [chef, createWorkflow({ id: chef, inputSchema: guest, outputSchema: plate }).then(cook).commit()]
  }))
  const mastra = createMastra({ workflows: chefs, scorers: { tasty, safe } }, { exporters: [visits] }) as Mastra

  async function testsOf(round: Round): Promise<Test[]> {
    const { datasets } = await mastra.datasets.list({ page: 0, perPage: 100 })
    const found = new Map<string, Test & { at: number }>()
    for (const { id } of datasets) {
      const dataset = await mastra.datasets.get({ id })
      const { experiments } = await dataset.listExperiments({ page: 0, perPage: 100 })
      for (const experiment of experiments) {
        const chef = experiment.targetId, at = new Date(experiment.createdAt).getTime()
        if (!chef || !(round.chefs as string[]).includes(chef) || (found.get(chef)?.at ?? -1) > at) continue
        const { results } = await dataset.listExperimentResults({ experimentId: experiment.id, page: 0, perPage: 100 })
        found.set(chef, { chef, at, dataset: id, version: experiment.datasetVersion ?? null, guests: results.map((r) => r.input as Guest) })
      }
    }
    return [...found.values()].map(({ at: _, ...test }) => test)
  }

  /** Somebody walks in while the first chef is cooking, and Mona writes them down as one more test. */
  const rounds = new Map<string, Round>()
  async function addLate(ticket: string, late: Guest) {
    const round = rounds.get(ticket)
    const { datasets } = await mastra.datasets.list({ page: 0, perPage: 100 })
    for (const { id } of datasets) {
      const dataset = await mastra.datasets.get({ id })
      const { experiments } = await dataset.listExperiments({ page: 0, perPage: 100 })
      if (round && experiments.some((e) => (round.chefs as string[]).includes(e.targetId ?? ''))) await dataset.addItem({ input: late })
    }
  }

  return async ({ ticket, input }) => {
    const round = input as Round
    rounds.set(ticket, round)
    const hired = await hire(mastra, round)
    return { text: `${typeof hired === 'string' && hired ? `${hired[0]!.toUpperCase()}${hired.slice(1)}` : 'Nobody'} gets the job.`, data: { hired, tests: await testsOf(round) } satisfies Hiring }
  }
}
