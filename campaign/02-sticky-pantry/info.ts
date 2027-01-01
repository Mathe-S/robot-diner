import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 2,
  slug: '02-sticky-pantry',
  week: 1,
  boss: false,
  place: 'kitchen',
  title: 'The sticky pantry',
  topic: 'Retries, errors and branches',
  briefing: {
    headline: 'Pantry door refuses to open',
    story:
      "Management blames the humidity. The door blames management. Some shelves behind it are full, others were emptied by a wedding party yesterday, and from the outside you can't tell which is which.",
    expect: [
      'Nine guests, one dish each',
      'Every dish has to come out of the pantry first',
      'Toast needs nothing from the pantry',
    ],
    trouble: [
      'The door sticks. It may take three tries to open',
      'Two dishes have run out completely',
    ],
    untold: 'Which doors stick, and which shelves are empty',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'A step can retry by itself. But some failures are answers, and an answer deserves a plan instead of another try.',
    goals: [
      { name: 'Stuck doors ruin nothing', text: 'Every guest whose dish exists gets that dish.' },
      { name: 'Sold out means toast', text: 'Guests whose dish is gone get toast instead.' },
      { name: 'Nobody argues with a shelf', text: 'An empty shelf is asked exactly once.' },
    ],
  },
  lesson: {
    brief:
      'The pantry is an outside service having a bad day. A stuck door throws an Error, and the next try may work. A dish that has run out throws SoldOut, and no try will ever work.',
    fresh: [
      {
        name: 'retries',
        text: 'How often Mastra tries a step again when it throws an error. It is an option of the step, next to its id.',
        code: "const waterStep = createStep({\n  id: 'water',\n  retries: 2,\n  inputSchema: bouquet,\n  outputSchema: bouquet,\n  execute: async ({ inputData }) => {\n    await water(inputData.flower)\n    return inputData\n  },\n})",
      },
      {
        name: '.branch()',
        text: 'Lets a workflow choose. You give it pairs of a question and a step. Every step whose question returns true will run.',
        code: 'flowerShop\n  .then(cutStep)\n  .branch([\n    [async ({ inputData }) => inputData.count > 10, boxStep],\n    [async ({ inputData }) => inputData.count <= 10, wrapStep],\n  ])\n  .commit()',
      },
      {
        name: '.extend()',
        text: 'Makes a new schema from an old one, with more fields. Handy when a step returns its input and something extra.',
        code: 'const priced = bouquet.extend({ price: z.number() })',
      },
    ],
    hints: [
      {
        title: 'Try again',
        text: 'A step can retry by itself when it throws. The number is how many extra tries it gets.',
        code: "const fetchStep = createStep({\n  id: 'fetch',\n  retries: 3,\n  // ...",
      },
      {
        title: 'An answer, not an accident',
        text: 'Sold out is something the kitchen can plan for. Catch that one error and return a value. Throw everything else again, so the retry still works.',
        code: '} catch (error) {\n  if (error instanceof SoldOut) return { ...inputData, found: false }\n  throw error\n}',
      },
      {
        title: 'Two ways on',
        text: 'branch() takes pairs: a condition and the step to run when it is true. Add found to the output schema first, and write a toast step that calls makeToast, then sendPlate.',
        code: '.branch([\n  [async ({ inputData }) => inputData.found, fryStep],\n  [async ({ inputData }) => !inputData.found, toastStep],\n])',
      },
    ],
    docs: [
      { title: 'Error handling', url: 'https://mastra.ai/docs/workflows/error-handling' },
      { title: 'Control flow', url: 'https://mastra.ai/docs/workflows/control-flow' },
    ],
    customer: {
      question:
        "Our workflow retries five times when a customer ID doesn't exist. It's slow, and it fails anyway. What should we do?",
      answer:
        "Separate the two kinds of failure. A timeout may pass, so let the step throw and set retries on it. A missing customer won't appear on the fifth try, so return it as a result and branch to a step that handles it. If nothing can handle it, throw MastraNonRetryableError, and the step fails at once.",
    },
    experiment: 'Catch every error as sold out, and see who gets toast.',
    card: 'Let a step throw when another try may work, and set retries on it. Return a value when it never will, and branch on that value.',
  },
  files: [
    { name: 'bolt.ts', robot: 'bolt', title: "Bolt's recipe" },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [{ file: 'bolt.ts', name: 'recipe', kind: 'workflow' }],
  hand: {
    rules:
      'Open the pantry, fry, serve. A stuck door is worth another try. An empty shelf means toast.',
    badLabel: 'guests let down',
    morning: {
      good: 'You knew when to try again and when to make toast. Now the robots have to.',
      bad: 'Some guests left hungry, or got toast while their dish sat behind a stuck door. A stuck door is worth another try. An empty shelf never is.',
    },
  },
  bench: {
    guests: [
      { id: 'test-1', name: 'pancakes', input: { orderId: 'test-1', dish: 'pancakes' } },
      { id: 'test-2', name: 'lobster', input: { orderId: 'test-2', dish: 'lobster' } },
    ],
    trouble: [
      { id: 'stuck', name: 'The door sticks once', text: 'The second try works.' },
      { id: 'stuck-twice', name: 'The door sticks twice', text: 'The third try works.' },
      { id: 'sold-out', name: 'The dish has run out', text: 'No try will ever work.' },
    ],
  },
}
