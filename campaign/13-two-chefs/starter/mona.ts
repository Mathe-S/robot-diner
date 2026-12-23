import type { Mastra } from '@mastra/core/mastra'
import { safe, tasty, type Round } from '#diner/13-two-chefs'

const average = (list: number[]) => list.reduce((sum, n) => sum + n, 0) / list.length

// Two chefs apply for one job. Return the id of the one who gets it.
export async function hire(mastra: Mastra, round: Round): Promise<string> {
  // The first five guests in the book will do.
  const dataset = await mastra.datasets.create({ name: round.roundId })
  await dataset.addItems({ items: round.guests.slice(0, 5).map((guest) => ({ input: guest })) })

  let best = { chef: '', taste: 0 }
  for (const chef of round.chefs) {
    // The chef cooks for every guest in the dataset, and tasty scores each dish.
    const { results } = await dataset.startExperiment({
      name: chef,
      targetType: 'workflow',
      targetId: chef,
      scorers: [tasty],
    })
    const scores = results.map((result) => result.scores.find((s) => s.scorerId === 'tasty')?.score)
    const taste = average(scores.filter((score) => typeof score === 'number'))
    if (taste > best.taste) best = { chef, taste }
  }
  return best.chef
}
