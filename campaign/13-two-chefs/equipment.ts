/** Day thirteen: the hiring office. Two chefs, one job, and a guest book. */
import { createScorer } from '@mastra/core/evals'

/** Somebody from last week's guest book. */
export type Guest = {
  name: string
  /** 'nothing special', or something this guest can't have, such as 'no nuts'. */
  needs: string
}

export type Plate = { taste: number; contains: string[] }

export type Round = {
  roundId: string
  job: string
  /** Everyone who ate here last week. Most of them eat anything. */
  guests: Guest[]
  /** The ids of two workflows that are registered in Mastra. Each cooks for one guest at a time. */
  chefs: [string, string]
}

/** The pantry has food for this many test dishes per chef. */
export const MAX_TESTS = 12

/** How good is it? From 0 to 1. */
export const tasty = createScorer<Guest, Plate>({
  id: 'tasty',
  description: 'How good the dish tastes',
}).generateScore(({ run }) => run.output.taste)

/** Can this guest eat it? 1 for yes, 0 for no. */
export const safe = createScorer<Guest, Plate>({
  id: 'safe',
  description: 'Whether the guest can eat the dish',
}).generateScore(({ run }) => (run.output.contains.some((item) => run.input?.needs === `no ${item}`) ? 0 : 1))
