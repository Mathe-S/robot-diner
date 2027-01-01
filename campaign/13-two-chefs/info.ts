import type { DayInfo } from '../../shared/types.ts'

/** The guest book of the test kitchen. The rare guests are not at the top, as in real life. */
const guests = [
  'nothing special', 'nothing special', 'no milk', 'nothing special', 'nothing special', 'nothing special', 'no gluten', 'nothing special',
  'nothing special', 'nothing special', 'nothing special', 'nothing special', 'nothing special', 'no nuts', 'nothing special', 'no egg',
].map((needs, i) => ({ name: ['Ana', 'Omar', 'Lena', 'Ravi', 'Mei', 'Tom', 'Fatima', 'Jan', 'Zoe', 'Ali', 'Sofie', 'Pablo', 'Yuki', 'Emma', 'Noor', 'Luca'][i]!, needs }))

export const info: DayInfo = {
  id: 13,
  slug: '13-two-chefs',
  week: 3,
  boss: false,
  place: 'office',
  title: 'Two chefs',
  topic: 'Datasets and experiments',
  briefing: {
    headline: 'Star chef adored by 19 of 20 guests',
    story:
      'The diner is hiring. Two chefs apply for each job, and one of them is always a star. Last month the diner hired the star every time, because the average said so. The twentieth guest is feeling better now and would like a word.',
    expect: [
      'Six jobs, two chefs for each',
      "Last week's guest book: twenty people, and most of them eat anything",
      'Two scorers are ready to use: tasty and safe',
    ],
    trouble: [
      'Some stars forget one kind of guest. One of them walks out in the middle of the test',
      'The pantry has food for 12 test dishes per chef, not for 20',
      'Guests walk in during a test, and Mona adds them to the dataset',
    ],
    untold: 'Which chefs, and which kind of guest',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'A dataset is a fixed test. An experiment lets one candidate take it, so that you can compare.',
    goals: [
      { name: 'Test every kind of guest', text: 'The dataset holds each need from the guest book, within 12 dishes.' },
      { name: 'The same test for both', text: 'Both chefs cook for the same version of the same dataset.' },
      { name: 'Hire the right one', text: 'No guest is ever in danger. After that, the best cook wins.' },
    ],
  },
  lesson: {
    brief:
      'Each chef is a workflow that is registered in Mastra. startExperiment() lets a chef cook for every item in a dataset and scores each dish. The code already works. It tests five people, looks at one number, and hires a star.',
    fresh: [
      {
        name: 'A dataset',
        text: 'A list of examples to test with, kept in storage. Each item has an input.',
        code: "const dataset = await mastra.datasets.create({ name: 'spring-orders' })\nawait dataset.addItems({ items: [{ input: { flower: 'tulip', count: 3 } }] })",
      },
      {
        name: 'startExperiment()',
        text: 'Sends every item of a dataset through one workflow and scores each result. Every result has a list of scores, each with the id of its scorer.',
        code: "const { results } = await dataset.startExperiment({\n  name: 'new-recipe',\n  targetType: 'workflow',\n  targetId: 'flower-shop',\n  scorers: [fresh],\n})\nconsole.log(results[0]?.scores[0]?.scorerId, results[0]?.scores[0]?.score)",
      },
      {
        name: 'The version of a dataset',
        text: 'A dataset gets a new version whenever somebody changes it. Give a version to startExperiment() and it uses the items as they were then.',
        code: 'const { version } = await dataset.getDetails()\nconsole.log(`This is version ${version}`)',
      },
    ],
    hints: [
      {
        title: 'Who is in the test?',
        text: 'Fifteen guests without wishes tell you the same thing fifteen times. One guest of each kind tells you more. The needs field says what kind of guest it is.',
        code: 'const kinds = new Map(round.guests.map((guest) => [guest.needs, guest]))\nawait dataset.addItems({\n  items: [...kinds.values()].map((guest) => ({ input: guest })),\n})',
      },
      {
        title: 'A test that moves',
        text: 'Every change to a dataset makes a new version, and an experiment takes the latest one. When Gerda walks in after the first chef has started, the second chef gets another test. Note the version once, and use it for both.',
        code: 'const { version } = await dataset.getDetails()\n\nawait dataset.startExperiment({ /* ... */ version })',
      },
      {
        title: 'A number that hides somebody',
        text: "Add the safe scorer. Then don't average it. A chef who is safe for five kinds of guest out of six is not 83 percent safe.",
        code: "scorers: [tasty, safe],\n\nif (!safeScores.every((score) => score === 1)) continue",
      },
      {
        title: 'A dish that never came',
        text: 'When a chef walks out, that result has an error and its scores are null. Code that looks for a 0 will not find one. Ask for a 1 instead.',
        code: 'results.map((result) => result.scores.find((s) => s.scorerId === \'safe\')?.score)\n// [1, 1, null, 1]',
      },
    ],
    docs: [
      { title: 'Datasets', url: 'https://mastra.ai/docs/evals/datasets' },
      { title: 'Experiments', url: 'https://mastra.ai/docs/evals/experiments' },
      { title: 'startExperiment()', url: 'https://mastra.ai/reference/datasets/startExperiment' },
    ],
    customer: {
      question: 'The new prompt scores 94 percent and the old one 88. Can we switch today?',
      answer:
        'First look at which cases make up the missing 6 percent. If the new prompt fails the one case that must never fail, 94 is worse than 88. Check that both ran on the same version of the dataset, and that errors were not left out of the average. Then compare them item by item. Rules that may never be broken belong in a separate pass or fail check, not in an average.',
    },
    experiment: 'Hire by the average of both scorers together, and see who gets in.',
    card: 'Put every kind of case in the dataset and pin its version. Check what must never go wrong on its own, for every item, before you compare averages.',
  },
  files: [
    { name: 'mona.ts', robot: 'mona', title: "Mona's hiring office" },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [{ file: 'mona.ts', name: 'hire', kind: 'function' }],
  hand: {
    rules: 'Two chefs cook behind a curtain. Call the tasters one by one, then hire A or B. Listen to the tasters, not only to the average.',
    badLabel: 'bad hires',
    morning: {
      good: 'You waited for the last taster. In a real test that guest is number nineteen of twenty.',
      bad: 'The number on the button looked fine, and it was. It just was not about the guest who got ill.',
    },
  },
  bench: {
    guests: [
      { id: 'test-1', name: 'soup chef', says: 'We need a soup chef.', input: { roundId: 'test-1', job: 'soup', guests, chefs: ['marco', 'ida'] } },
      { id: 'test-2', name: 'cake chef', says: 'We need a cake chef.', input: { roundId: 'test-2', job: 'cake', guests, chefs: ['bruno', 'greta'] } },
      { id: 'test-3', name: 'grill chef', says: 'We need a grill chef.', input: { roundId: 'test-3', job: 'grill', guests, chefs: ['otto', 'lucia'] } },
    ],
    trouble: [
      { id: 'late-guest', name: 'Gerda walks in', text: 'While the first chef is cooking, Mona adds one more guest to the dataset.' },
    ],
  },
}
