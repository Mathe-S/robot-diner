import { createScorer, notScorable } from '@mastra/core/evals'
import { CARD, type Order, type Served } from '#diner/12-tasting-panel'

export const taste = createScorer<Order, Served>({
  id: 'taste',
  description: "Judges a dish by the chef's card",
})
  // An empty table is not a bad dish. Skipped here, it stays out of the average.
  .preprocess(({ run }) => {
    const plate = run.output.plate ?? []
    return plate.length ? { plate } : notScorable('There is no food to judge')
  })
  // Only collect the faults. The score and the reason both need them.
  .analyze(({ run, results }) => {
    const { wants, without, hot } = run.input!
    const { plate } = results.preprocessStepResult
    const { temperature } = run.output
    const wrongHeat = hot ? temperature < CARD.hotFrom : temperature > CARD.coldUpTo
    return {
      missing: wants.filter((item) => !plate.includes(item)),
      forbidden: without.filter((item) => plate.includes(item)),
      heat: wrongHeat ? `served at ${temperature} degrees` : '',
    }
  })
  .generateScore(({ results }) => {
    const { missing, forbidden, heat } = results.analyzeStepResult
    if (forbidden.length) return 0
    return Math.max(0, 1 - missing.length * CARD.missing - (heat ? CARD.temperature : 0))
  })
  .generateReason(({ run, results }) => {
    if (results.analyzeStepResult) return `Ordered: ${run.input!.wants.join(', ')} without ${run.input!.without.join(', ')}. Served: ${run.output.plate?.join(', ')} at ${run.output.temperature} degrees`
    const { missing, forbidden, heat } = results.analyzeStepResult
    const faults = [
      ...forbidden.map((item) => `this guest can't have ${item}`),
      ...missing.map((item) => `${item} is missing`),
      ...(heat ? [`it is ${heat}`] : []),
    ]
    return faults.length ? faults.join(', ') : 'Nothing to complain about'
  })
