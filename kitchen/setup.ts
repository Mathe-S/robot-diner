/**
 * How a kitchen uses the player's code. Most days use the standard way in
 * standard.ts: run the workflow, or ask the agent. A day with another job
 * brings its own campaign/<day>/kitchen.ts that exports `setup`.
 */
import { Mastra } from '@mastra/core/mastra'
import { LibSQLStore } from '@mastra/libsql'
import { Observability } from '@mastra/observability'
import type { KitchenExport, StepStatus } from '../shared/types.ts'
import type { Job } from './messages.ts'

export type Served =
  | { suspended: unknown }
  | {
    status?: string
    /** What the guest hears. The rules get it in finished(). */
    text?: string
    /** Anything else the rules should know, as JSON. */
    data?: unknown
    steps?: StepStatus[]
    /** When status isn't 'success'. The error is searched for a line in the player's code. */
    error?: unknown
  }
/** Serves one guest. Throwing ends the day with the error's place in the player's code. */
export type Serve = (job: Job) => Promise<Served>
export type SetupContext = {
  /** Everything the day's files export, by name. The ones the day needs are known to exist. */
  exports: Record<string, any>
  wanted: KitchenExport[]
  /** A LibSQL url. It survives power cuts and disappears after the day. */
  database: string
  /** A Mastra with storage, and with the recorder that feeds the test kitchen and the replay. */
  createMastra: (config: Record<string, unknown>, more?: { exporters?: unknown[]; processors?: unknown[] }) => Mastra<any, any, any, any, any, any, any, any, any, any>
  /** Pass this to every generate(), stream(), start() and so on, or the replay stays empty. */
  tracing: (job: Pick<Job, 'ticket'>) => { metadata: { ticket: string } }
}
export type Setup = (context: SetupContext) => Promise<Serve>

export function mastraMaker(database: string, recorder: unknown): SetupContext['createMastra'] {
  return (config, { exporters = [], processors = [] } = {}) => new Mastra({
    logger: false,
    storage: new LibSQLStore({ id: 'diner', url: database }),
    observability: new Observability({ configs: { diner: { serviceName: 'robot-diner', exporters: [recorder, ...exporters] as any, spanOutputProcessors: processors as any } } }),
    ...config,
  } as any) as any
}
