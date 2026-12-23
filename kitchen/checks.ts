/** The player's own tests, written in checks.ts. */
import type { CheckFacts } from '../shared/types.ts'

export type CheckSetup = {
  /** A guest from the test kitchen's list. Leave it out for the first one. */
  guest?: string
  /** Trouble from the test kitchen's list, such as 'cut-serve'. */
  trouble?: string[]
}
export type Check = { name: string; setup: CheckSetup; test: (facts: CheckFacts) => unknown }

export const registered: Check[] = []

/** Runs one guest through your code and looks at what happened. Return false, or throw, to fail the check. */
export function check(name: string, test: (facts: CheckFacts) => unknown): void
export function check(name: string, setup: CheckSetup, test: (facts: CheckFacts) => unknown): void
export function check(name: string, first: CheckSetup | Check['test'], second?: Check['test']) {
  if (typeof first === 'function') registered.push({ name, setup: {}, test: first })
  else registered.push({ name, setup: first, test: second! })
}
