import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 3,
  slug: '03-saturday-rush',
  week: 1,
  boss: false,
  place: 'kitchen',
  title: 'Saturday rush',
  topic: 'Loops, limits and parallel work',
  briefing: {
    headline: 'Whole town plans to eat at once',
    story:
      'It is Saturday, the cinema is closed, and somebody told everyone about the waffles. Six tables have booked. Each wants six dishes and a round of drinks, and each believes it is the only one.',
    expect: [
      'Six tables, three at a time',
      'Six dishes and a round of drinks for each',
      'Everything goes out together',
    ],
    trouble: [
      'Each stove has three burners. A fourth pan blows the fuse',
      'Tables leave a bad review after 6 seconds',
    ],
    untold: 'What each table will order',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'Mastra can run one step many times at once, up to a limit you choose, and other steps beside it.',
    goals: [
      { name: 'Every table is served', text: 'And no fuse blows on the way.' },
      { name: 'Within 6 seconds', text: 'From the order to the table, even for the slowest.' },
      { name: 'Within 2.8 seconds', text: "All three burners stay busy, and the drinks don't wait for the food." },
    ],
  },
  lesson: {
    brief:
      'Every table is one run: six dishes, a round of drinks, then everything goes out together. The starter does it one thing at a time, and guests can count.',
    fresh: [
      {
        name: '.foreach()',
        text: 'Runs one step for every item in a list. The step before it has to return that list. concurrency says how many may run at the same time.',
        code: 'flowerShop\n  .then(listStep)\n  .foreach(wrapStep, { concurrency: 2 })\n  .commit()',
      },
      {
        name: '.parallel()',
        text: 'Runs several steps side by side, and goes on when all are done. The next step gets one object, with each result under the id of its step.',
        code: 'flowerShop.parallel([cutStep, writeCardStep]).then(tieStep).commit()',
      },
      {
        name: '.map()',
        text: 'Changes the data between two steps, for example into the list that .foreach() needs. It gets the same things as a step. What you return goes to the next step.',
        code: 'flowerShop.map(async ({ inputData }) => ({ flower: inputData.flower, count: 1 })).then(wrapStep).commit()',
      },
      {
        name: 'A workflow as a step',
        text: 'A finished workflow fits wherever a step fits. So you can put a few steps together and use them as one.',
        code: "const prepare = createWorkflow({ id: 'prepare', inputSchema: bouquet, outputSchema: bouquet })\n  .then(cutStep)\n  .then(wrapStep)\n  .commit()\n\nflowerShop.then(prepare).commit()",
      },
      {
        name: 'getInitData()',
        text: 'Gives a step what the whole workflow started with, however many steps ago that was. z.infer turns a schema into a TypeScript type.',
        code: 'execute: async ({ getInitData }) => {\n  const first = getInitData<z.infer<typeof bouquet>>()\n  return first\n},',
      },
    ],
    hints: [
      {
        title: 'One step per pan',
        text: 'foreach() runs a step once for every item in a list. So first turn the table into a list of pans with map(), and write a step that fries one dish.',
        code: '.map(async ({ inputData }) =>\n  inputData.dishes.map((dish) => ({ orderId: inputData.orderId, dish })))\n.foreach(fryStep, { concurrency: 3 })',
      },
      {
        title: 'After the loop',
        text: 'foreach() hands the next step a list of results, not the table. Another map() can bring the original order back.',
        code: '.map(async ({ getInitData }) => getInitData<z.infer<typeof table>>())',
      },
      {
        title: 'Food and drinks together',
        text: 'parallel() starts several steps at once and waits for all of them. A whole workflow can be one of those steps, so put the frying in its own.',
        code: "const cookFood = createWorkflow({\n  id: 'cook-food',\n  inputSchema: table,\n  outputSchema: z.array(z.string()),\n})\n  .map(/* pans */)\n  .foreach(fryStep, { concurrency: 3 })\n  .commit()\n\n// in the recipe\n.parallel([cookFood, drinksStep])",
      },
    ],
    docs: [{ title: 'Control flow', url: 'https://mastra.ai/docs/workflows/control-flow' }],
    customer: {
      question:
        'We process 500 documents in a loop and it takes an hour. When we ran them all at once, the API blocked us.',
      answer:
        "Both ends of that are fixable with one number. Make one step handle one document, run it with foreach, and set concurrency to what your API allows. You also get a separate result for each document. If some work doesn't depend on the documents, run it next to them with parallel.",
    },
    experiment: 'Set concurrency to 6 and stand back.',
    card: 'foreach() runs one step for every item, with a limit on how many at once. parallel() runs different steps side by side and waits for all of them.',
  },
  files: [
    { name: 'bolt.ts', robot: 'bolt', title: "Bolt's recipe" },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [{ file: 'bolt.ts', name: 'recipe', kind: 'workflow' }],
  hand: {
    rules: 'Fry six dishes and pour the drinks. Three pans at a time: a fourth blows the fuse.',
    badLabel: 'fuses blown',
    morning: {
      good: 'Three pans at a time, drinks on the side. That rhythm is the whole trick, and robots can keep it all night.',
      bad: 'Four pans, three burners, no light on that stove. Speed is about how much you run at once, and about knowing the limit.',
    },
  },
  bench: {
    guests: [
      {
        id: 'test-1',
        name: 'Table for six',
        input: {
          orderId: 'test-1',
          dishes: ['eggs', 'waffles', 'burger', 'fritters', 'omelette', 'toastie'],
        },
      },
      {
        id: 'test-2',
        name: 'Small table',
        input: { orderId: 'test-2', dishes: ['eggs', 'waffles'] },
      },
    ],
    trouble: [],
  },
}
