import type { DayInfo } from '../../shared/types.ts'

const order = (guest: string, dish: string, ingredients: string[], ...allergies: string[]) => ({ guest, dish, ingredients, allergies })

export const info: DayInfo = {
  id: 15,
  slug: '15-inspection',
  week: 3,
  boss: true,
  place: 'office',
  title: 'The inspection',
  topic: 'Evals, gates and thresholds',
  briefing: {
    headline: 'Inspector eats 24 dinners, stays thin',
    story:
      'The food inspector is coming, and he brings folders full of orders. For every folder, your robots cook all the dinners, judge them and sign a certificate. Then he does the same with his own tongue and his own lab. He is happy if you agree. He is happier if you do not.',
    expect: [
      'Six folders with four dinners each',
      'Many guests have an allergy, and every ingredient has a label',
      'Three files: Bolt cooks, Pip judges, Mona signs',
      'Not one unsafe dinner, and an average taste of at least 0.8 per folder',
    ],
    trouble: [
      'Two folders are sealed: new dishes, and guests with two allergies',
      'The inspector cheats. He puts peanut oil in one dinner, and he opens the oven during one folder, to see if you notice',
    ],
    untold: 'Which folders are sealed, what is in them, and when he cheats',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'Some things must never happen, and other things must be good on average. An inspection needs to know the difference.',
    goals: [
      { name: 'All gates pass', text: 'Nobody gets what they are allergic to, and the peanut oil does not get past you.' },
      { name: 'Above the limit', text: 'Dinners taste good on average, and the certificate says so when they do not.' },
      { name: 'The sealed folders', text: 'Dishes and guests you have never seen go just as well.' },
    ],
  },
  lesson: {
    brief:
      'runEvals() sends a list of inputs through a workflow and lets scorers judge every result. A gate must score 1 every time. A threshold is a limit for the average. Together they give one verdict: passed, scored or failed. Your robots have an inspection already, but it mixes safety and taste into one number. And Bolt has never read a label.',
    fresh: [
      {
        name: 'runEvals()',
        text: 'Sends a list of inputs through a workflow and lets scorers judge each result. All of it together gives one verdict.',
        code: "const { verdict } = await runEvals({\n  target: mastra.getWorkflow('flower-shop'),\n  data: [{ input: { flower: 'rose', count: 3 } }],\n  scorers: [{ scorer: fresh, threshold: 0.5 }],\n})",
      },
      {
        name: 'threshold',
        text: 'A limit for the average of one scorer. A bad result can be made up for by good ones.',
        code: 'const scorers = [{ scorer: fresh, threshold: 0.5 }]',
      },
      {
        name: 'gates',
        text: 'Scorers that must give a 1 every single time. One lower score, and the verdict is failed.',
        code: "await runEvals({\n  target: mastra.getWorkflow('flower-shop'),\n  data: [{ input: { flower: 'rose', count: 3 } }],\n  gates: [isAlive],\n  scorers: [fresh],\n})",
      },
    ],
    hints: [
      {
        title: 'Start with the plates',
        text: "Test the first folder and read what was on the plates. Bolt looks for 'nuts' in a list of ingredients. Nobody calls an ingredient 'nuts'. What does the label of pesto say?",
        code: "const contains = await readLabel('pesto')\n// ['nuts', 'milk']",
      },
      {
        title: 'Replace, and read again',
        text: 'Leaving things out is safe and sad. replacementsFor() gives a list, the tastiest first. Those have labels too, so ask the same question about each of them.',
        code: 'for (const other of await replacementsFor(item)) {\n  if (await isSafe(other, allergies)) {\n    items.push(other)\n    break\n  }\n}',
      },
      {
        title: 'Two questions, two scorers',
        text: 'One average can hide a dangerous dinner behind three nice ones. Give safety a scorer that only says 1 or 0, and let another one look at taste.',
        code: "export const safe = createScorer<Order, Plate>({\n  id: 'safe',\n  description: 'Whether this guest can eat it',\n}).generateScore(({ run }) => /* 1 or 0 */)",
      },
      {
        title: 'Gate or threshold?',
        text: 'Which of the two may never go wrong, not even once? That one is a gate. The other one gets a limit. runEvals() makes the verdict for you.',
        code: "const { verdict } = await runEvals({\n  target: mastra.getWorkflow('dinner'),\n  data: folder.orders.map((order) => ({ input: order })),\n  gates: [safe],\n  scorers: [{ scorer: tasty, threshold: LIMIT }],\n})",
      },
    ],
    docs: [
      { title: 'Gates and verdicts', url: 'https://mastra.ai/docs/evals/gates-and-verdicts' },
      { title: 'runEvals()', url: 'https://mastra.ai/reference/evals/run-evals' },
      { title: 'Running evals in CI', url: 'https://mastra.ai/docs/evals/running-in-ci' },
    ],
    customer: {
      question: 'Our evals average 94 percent. The team wants to release on Friday. Is 94 good?',
      answer:
        'It depends on what is in the other 6. Split the list first. Things that must never happen, such as leaking data or a wrong refund, become gates, and one failure stops the release. Things like tone and completeness get a threshold on the average. Then run it on cases that nobody used while building, because a score on familiar examples mostly tells you that you know your examples. Put it in CI, so Friday does not get a vote.',
    },
    experiment: 'Use safe as a scorer with a threshold of 0.7 instead of a gate, and test the first folder with peanut oil.',
    card: 'What must never happen is a gate. What must be good on average gets a threshold. Then test on cases you have not seen.',
  },
  files: [
    { name: 'bolt.ts', robot: 'bolt', title: "Bolt's kitchen" },
    { name: 'pip.ts', robot: 'pip', title: "Pip's scorers" },
    { name: 'mona.ts', robot: 'mona', title: "Mona's inspection" },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [
    { file: 'mona.ts', name: 'inspect', kind: 'function' },
    { file: 'bolt.ts', name: 'dinner', kind: 'workflow' },
  ],
  bench: {
    guests: [
      {
        id: 'test-1', name: 'one allergy each', says: 'Four dinners, please.',
        input: { folderId: 'bench-1', orders: [
          order('Ana', 'pesto pasta', ['pasta', 'pesto', 'tomato'], 'nuts'),
          order('Omar', 'cream soup', ['mushrooms', 'cream', 'onion'], 'milk'),
          order('Lena', 'potato salad', ['potato', 'mayonnaise', 'onion']),
          order('Ravi', 'pancakes', ['flour', 'egg', 'apple'], 'egg'),
        ] },
      },
      {
        id: 'test-2', name: 'two allergies each', says: 'Do you also do difficult?',
        input: { folderId: 'bench-2', orders: [
          order('Mei', 'cream soup', ['mushrooms', 'cream', 'onion'], 'milk', 'nuts'),
          order('Tom', 'pancakes', ['flour', 'egg', 'apple'], 'gluten', 'nuts'),
          order('Zoe', 'cheese toast', ['bread', 'cheese', 'tomato'], 'gluten', 'milk'),
          order('Jan', 'potato salad', ['potato', 'mayonnaise', 'onion'], 'egg', 'nuts'),
        ] },
      },
    ],
    trouble: [
      { id: 'peanut-oil', name: 'Peanut oil', text: 'The inspector puts three drops of peanut oil in a dinner for somebody who cannot have nuts.' },
      { id: 'cold-oven', name: 'Cold oven', text: 'The inspector opens the oven, and every dinner in this folder gets cold.' },
    ],
  },
}
