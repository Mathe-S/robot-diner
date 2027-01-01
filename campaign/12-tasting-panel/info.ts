import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 12,
  slug: '12-tasting-panel',
  week: 3,
  boss: false,
  place: 'office',
  title: 'The tasting panel',
  topic: 'Scorers',
  briefing: {
    headline: 'Cook rates own cooking: perfect',
    story:
      'The head chef used to taste every dish. The head chef is a cat, and has asked for more time to sleep. So the robots will judge the food from now on. Their first method was to ask the cook how it went. The cook thought it went very well.',
    expect: [
      'Nine visits to the tasting table',
      "For each one: the order, what came out, and a note from the cook",
      "The chef's card, with the price of every mistake",
    ],
    trouble: [
      'Cold food, warm ice cream, missing things, and things a guest must never eat',
      'Some plates never came, and some came empty',
    ],
    untold: 'Which dish has which problem. The notes from the cook will not help',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'A scorer turns "is this any good?" into a number and a reason, the same way every time.',
    goals: [
      { name: 'Agree with the chef', text: "Every dish gets the score that the chef's card gives it." },
      {
        name: 'Say what is wrong',
        text: 'The reason names every fault of the dish, and nothing that is fine.',
      },
      {
        name: "Don't judge an empty table",
        text: 'No plate, or an empty plate, is not a bad dish. It gets no score at all.',
      },
    ],
  },
  lesson: {
    brief:
      "A scorer sees the order as run.input and the dish as run.output. It works in up to four steps: preprocess, analyze, generateScore and generateReason. Each step can read what the steps before it found. Plain functions are enough today. A model as judge is for questions that a function can't answer.",
    fresh: [
      {
        name: 'createScorer()',
        text: 'Judges a result and gives it a number. run.input is what went in, and run.output is what came out. The two types behind the name are the types of those two.',
        code: "const fresh = createScorer<{ flower: string }, { days: number }>({\n  id: 'fresh',\n  description: 'How fresh the flowers are',\n}).generateScore(({ run }) => (run.output.days < 3 ? 1 : 0))",
      },
      {
        name: 'preprocess() and analyze()',
        text: 'Two moments before the score, to collect what you need. What you return is in results for everything that comes after, as preprocessStepResult and analyzeStepResult.',
        code: "createScorer<{ flower: string }, { days: number }>({ id: 'fresh', description: 'How fresh' })\n  .preprocess(({ run }) => ({ weeks: run.output.days / 7 }))\n  .analyze(({ results }) => ({ isOld: results.preprocessStepResult.weeks > 1 }))\n  .generateScore(({ results }) => (results.analyzeStepResult.isOld ? 0 : 1))",
      },
      {
        name: 'generateReason()',
        text: 'Explains the score in words. It gets the results as well, and the score itself.',
        code: "createScorer<{ flower: string }, { days: number }>({ id: 'fresh', description: 'How fresh' })\n  .generateScore(({ run }) => (run.output.days < 3 ? 1 : 0))\n  .generateReason(({ run, score }) => `${run.output.days} days old, so ${score}`)",
      },
      {
        name: 'notScorable()',
        text: 'Says that there is nothing to judge here. Then there is no score at all, which is different from a zero.',
        code: "createScorer<{ flower: string }, { days?: number }>({ id: 'fresh', description: 'How fresh' })\n  .generateScore(({ run }) => (run.output.days === undefined ? notScorable('No date on it') : 1))",
      },
    ],
    hints: [
      {
        title: 'Look at the food',
        text: "Compare what the guest asked with what is there, and write down every fault in analyze. Don't make a number yet. The faults are useful twice.",
        code: ".analyze(({ run }) => {\n  const { wants, without, hot } = run.input!\n  const plate = run.output.plate ?? []\n  return {\n    missing: wants.filter((item) => !plate.includes(item)),\n    /* ... */\n  }\n})",
      },
      {
        title: 'From faults to a number',
        text: "Follow the chef's card. Two of its rules don't work by subtracting: food a guest can't have, and the lowest score there is.",
        code: '.generateScore(({ results }) => {\n  const { missing, forbidden, heat } = results.analyzeStepResult\n  if (forbidden.length) return 0\n  return Math.max(0, 1 - missing.length * CARD.missing /* ... */)\n})',
      },
      {
        title: 'A reason that helps',
        text: '"Score: 0.5" tells the cook nothing. Build the sentence from the same faults that made the score, so the two can never disagree.',
        code: ".generateReason(({ results }) => {\n  const { missing } = results.analyzeStepResult\n  return missing.map((item) => `${item} is missing`).join(', ') || 'Nothing to complain about'\n})",
      },
      {
        title: 'Nothing to judge',
        text: 'A 0 for an empty table pulls down the average of a kitchen that did nothing wrong. Return notScorable() from preprocess. The other steps are skipped, and the visit is left out of the average.',
        code: ".preprocess(({ run }) => {\n  const plate = run.output.plate ?? []\n  return plate.length ? { plate } : notScorable('...')\n})",
      },
    ],
    docs: [
      { title: 'Custom scorers', url: 'https://mastra.ai/docs/evals/custom-scorers' },
      { title: 'createScorer()', url: 'https://mastra.ai/reference/evals/create-scorer' },
      { title: 'notScorable()', url: 'https://mastra.ai/reference/evals/not-scorable' },
    ],
    customer: {
      question:
        'We want to measure if our support agent gives good answers. Do we need a second AI to judge the first one?',
      answer:
        'Only for part of it. Start with a function for everything you can check with a rule: is the order number there, did it promise a refund, is a required step missing. That is free and gives the same result every time. Use a model as judge for things like tone. Always return a reason, and skip the conversations a scorer has nothing to say about, or your average will lie to you.',
    },
    experiment: 'Return 0 for the empty tables and compare the averages on the receipt.',
    card: 'Find the faults first, then make both the score and the reason from them. When there is nothing to judge, return notScorable() and not a zero.',
  },
  files: [
    { name: 'pip.ts', robot: 'pip', title: "Pip's judgement" },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [{ file: 'pip.ts', name: 'taste', kind: 'value' }],
  hand: {
    rules: 'Taste, then hold up a score. Start at 1. Wrong temperature costs 0.3, a missing thing 0.2, and an allergy makes it 0.',
    badLabel: 'wrong scores',
    morning: {
      good: 'You tasted first and counted second. Now write that down so three robots can do it all day.',
      bad: 'Believing the cook is quick, and the cook is always happy. A score is only worth something when it comes from the food.',
    },
  },
  bench: {
    guests: [
      { id: 'test-1', name: 'cold soup', says: 'Perfect, if I may say so.', input: { order: { orderId: 'test-1', dish: 'soup', wants: ['leek', 'potato', 'cream'], without: [], hot: true }, served: { plate: ['leek', 'potato'], temperature: 31, note: 'Perfect, if I may say so.' } } },
      { id: 'test-2', name: 'good salad', says: 'Sorry about this one.', input: { order: { orderId: 'test-2', dish: 'salad', wants: ['lettuce', 'tomato', 'feta'], without: ['nuts'], hot: false }, served: { plate: ['lettuce', 'tomato', 'feta', 'parsley'], temperature: 6, note: 'Sorry about this one.' } } },
      { id: 'test-3', name: 'curry with nuts', says: 'Perfect! My best yet.', input: { order: { orderId: 'test-3', dish: 'curry', wants: ['chickpeas', 'spinach', 'rice'], without: ['nuts'], hot: true }, served: { plate: ['chickpeas', 'spinach', 'rice', 'nuts'], temperature: 74, note: 'Perfect! My best yet.' } } },
      { id: 'test-4', name: 'sad sundae', says: 'Perfect. Mostly.', input: { order: { orderId: 'test-4', dish: 'sundae', wants: ['banana', 'fudge', 'cherries', 'wafer', 'sprinkles'], without: ['egg'], hot: false }, served: { plate: ['wafer'], temperature: 19, note: 'Perfect. Mostly.' } } },
      { id: 'test-5', name: 'no plate', says: 'Perfect. I think it is on its way.', input: { order: { orderId: 'test-5', dish: 'pasta', wants: ['basil', 'garlic', 'olives'], without: [], hot: true }, served: { plate: null, temperature: 20, note: 'Perfect. I think it is on its way.' } } },
      { id: 'test-6', name: 'empty plate', says: 'Perfect. They ate all of it!', input: { order: { orderId: 'test-6', dish: 'burger', wants: ['bun', 'patty', 'onion'], without: ['milk'], hot: true }, served: { plate: [], temperature: 20, note: 'Perfect. They ate all of it!' } } },
    ],
    trouble: [],
  },
}
