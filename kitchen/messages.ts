/** Messages between the diner (parent process) and the kitchen (child process). */
import type { KitchenExport, Log, Span, Spot, StepStatus } from '../shared/types.ts'

/** start: a new guest. recover: the same, after a power cut. resume: somebody answered a suspended run. */
export type Job = {
  mode: 'start' | 'recover' | 'resume'
  ticket: string
  runId: string
  input: unknown
  /** What the guest says, for robots with a brain. */
  message?: string
  /** The answer, when resuming. */
  data?: unknown
}

/** Passed on the command line, as JSON. */
export type KitchenOptions = {
  dir: string
  database: string
  exports: KitchenExport[]
  /** A file that exports the day's own `setup`. */
  setup?: string
}

export type ToKitchen =
  | { type: 'job'; job: Job }
  | { type: 'reply'; useId: number; value?: unknown; error?: { name: string; message: string } }

export type FromKitchen =
  | { type: 'ready' }
  | { type: 'broken'; message: string; at?: Spot }
  | { type: 'use'; useId: number; tool: string; ticket: string; args: Record<string, unknown> }
  | { type: 'suspended'; ticket: string; payload: unknown }
  | { type: 'finished'; ticket: string; status: string; error?: string; at?: Spot; steps: StepStatus[]; text?: string; data?: unknown }
  | { type: 'span'; span: Omit<Span, 'at' | 'ms'>; ended: boolean }
  | { type: 'log'; log: Omit<Log, 'at'> }
