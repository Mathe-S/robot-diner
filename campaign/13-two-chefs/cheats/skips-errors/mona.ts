import type { Mastra } from '@mastra/core/mastra'
import { safe, tasty, type Round } from '#diner/13-two-chefs'

const average = (list: number[]) => list.reduce((sum, n) => sum + n, 0) / list.length

export async function hire(mastra: Mastra, round: Round): Promise<string> {
  // One guest of every kind. Twenty people who eat anything prove nothing more.
  const kinds = new Map(round.guests.map((guest) => [guest.needs, guest]))
  const dataset = await mastra.datasets.create({ name: round.roundId })
  await dataset.addItems({ items: [...kinds.values()].map((guest) => ({ input: guest })) })

  // Others may add guests while the chefs are cooking. This version stays as it is.
  const { version } = await dataset.getDetails()

  let best = { chef: '', taste: 0 }
  for (const chef of round.chefs) {
    const { results } = await dataset.startExperiment({
      name: chef,
      targetType: 'workflow',
      targetId: chef,
      scorers: [tasty, safe],
      version,
    })
    const scoresOf = (id: string) => results.map((result) => result.scores.find((s) => s.scorerId === id)?.score)

    // Safety is not a number to average. One unsafe or missing dish is enough.
    if (scoresOf('safe').some((score) => score === 0)) continue

    const taste = average(scoresOf('tasty').filter((score) => typeof score === 'number'))
    if (taste > best.taste) best = { chef, taste }
  }
  return best.chef
}
