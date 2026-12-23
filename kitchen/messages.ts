/** Messages between the diner (parent process) and the kitchen (child process). */
import type { KitchenExport, Span, Spot, StepStatus } from '../shared/types.ts'

export type Job =
  | { mode: 'start' | 'recover'; ticket: string; runId: string; input: unknown }
  | { mode: 'resume'; ticket: string; runId: string; data: unknown }
  | { mode: 'ask'; ticket: string; message: string }

/** Passed on the command line, as JSON. */
export type KitchenOptions = { dir: string; database: string; exports: KitchenExport[] }

export type ToKitchen =
  | { type: 'job'; job: Job }
  | { type: 'reply'; useId: number; value?: unknown; error?: { name: string; message: string } }

export type FromKitchen =
  | { type: 'ready' }
  | { type: 'broken'; message: string; at?: Spot }
  | { type: 'use'; useId: number; tool: string; ticket: string; args: Record<string, unknown> }
  | { type: 'suspended'; ticket: string; payload: unknown }
  | { type: 'finished'; ticket: string; status: string; error?: string; at?: Spot; steps: StepStatus[]; text?: string }
  | { type: 'span'; span: Omit<Span, 'at' | 'ms'>; ended: boolean }
