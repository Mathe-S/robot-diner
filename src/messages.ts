/** Messages between the diner (parent process) and the kitchen (child process). */
export type Job =
  | { mode: 'start' | 'recover'; orderId: string; runId: string; input: unknown }
  | { mode: 'resume'; orderId: string; runId: string; data: unknown }
  | { mode: 'ask'; orderId: string; message: string }

export type ToKitchen =
  | { type: 'job'; job: Job }
  | { type: 'reply'; useId: number; value?: unknown; error?: { name: string; message: string } }

/** A place in recipe.ts, counted from 1. */
export type Spot = { line: number; column: number }

export type StepStatus = { id: string; status: string }

export type FromKitchen =
  | { type: 'ready' }
  | { type: 'broken'; message: string; at?: Spot }
  | { type: 'use'; useId: number; tool: string; orderId: string; args: Record<string, unknown> }
  | { type: 'suspended'; orderId: string; payload: unknown }
  | { type: 'finished'; orderId: string; status: string; error?: string; at?: Spot; steps: StepStatus[]; text?: string }
