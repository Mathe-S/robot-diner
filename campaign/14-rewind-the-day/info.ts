import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 14,
  slug: '14-rewind-the-day',
  week: 3,
  boss: false,
  place: 'office',
  title: 'Rewind the day',
  topic: 'Time travel and workflow state',
  briefing: {
    headline: 'Lasagna praised as dessert',
    story:
      'One of the two sacks of salt that were open yesterday was full of sugar. Some guests got a very sweet dinner, and they have started to call. The runs of yesterday are all in storage. Somebody suggested that we cook everything again. Somebody else is paying for the food.',
    expect: [
      "Nine of yesterday's orders, one file at a time",
      'Every order went through five steps: take-order, chop, season, bake, deliver',
      'Your code gets the ID of the old run, the bad sack and a fresh sack',
    ],
    trouble: [
      'Four orders were seasoned with sugar, in the third step',
      'The first step charges the guest and writes down a wish. It should not happen twice',
    ],
    untold: 'Which orders are spoiled, and which sack it was',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'A finished run is not gone. You can step back into it and continue from any step.',
    goals: [
      { name: 'Repair what is spoiled', text: 'Every sweet dinner comes back with real salt and with the wish of the guest.' },
      { name: 'Keep the good work', text: 'Nobody pays twice, and nothing is chopped again.' },
      { name: 'Leave the rest alone', text: 'Orders that were fine are not touched.' },
    ],
  },
  lesson: {
    brief:
      "Every run of yesterday's recipe is saved with the output of each step. repair() gets one of them. Now it cooks the whole order again, for everybody. timeTravel() runs a stored run again from the step you name. The steps before it keep their old results.",
    fresh: [
      {
        name: 'getWorkflowRunById()',
        text: 'Opens a run that is already in storage. payload is what it started with, and initialState has its shared notes.',
        code: "const saved = await flowerShop.getWorkflowRunById('run-12')\nconsole.log(saved?.payload, saved?.initialState)",
      },
      {
        name: 'state',
        text: 'Notes that all steps of one run share, separate from what they return. You give the first notes when the run starts.',
        code: "const run = await flowerShop.createRun()\nawait run.start({ inputData: { flower: 'rose', count: 3 }, initialState: { vase: 'blue' } })",
      },
      {
        name: 'timeTravel()',
        text: 'Runs an old run again from the step that you name. Give createRun() the number of the old run first. The steps before it are not repeated.',
        code: "const run = await flowerShop.createRun({ runId: 'run-12' })\nawait run.timeTravel({ step: 'wrap', initialState: { vase: 'green' } })",
      },
    ],
    hints: [
      {
        title: 'Read before you repair',
        text: 'A stored run knows what every step gave back, and the state in which the run ended. This recipe keeps two things in its state, and one of them is the sack.',
        code: 'const saved = await recipe.getWorkflowRunById(runId)\nconst state = saved?.initialState as State | undefined\nif (state?.sack !== recalled) return',
      },
      {
        title: 'The first bad step',
        text: 'Go back far enough to fix the problem, and no further. Open the run with its old ID and name the step.',
        code: "const run = await recipe.createRun({ runId })\nawait run.timeTravel({ step: 'season' })",
      },
      {
        title: 'Sweet again',
        text: 'The season step takes the sack from the state of the run. When you travel back, the old state comes back too, with the old sack. Give it a new state.',
        code: "await run.timeTravel({\n  step: 'season',\n  initialState: { sack: fresh, /* what else was in there? */ },\n})",
      },
      {
        title: 'The forgotten wish',
        text: 'initialState replaces the whole state. It does not add to it. Start with the saved state and change one thing.',
        code: 'initialState: { ...state, sack: fresh }',
      },
    ],
    docs: [
      { title: 'Time travel', url: 'https://mastra.ai/docs/workflows/time-travel' },
      { title: 'Workflow state', url: 'https://mastra.ai/docs/workflows/workflow-state' },
      { title: 'Run.timeTravel()', url: 'https://mastra.ai/reference/workflows/run-methods/timeTravel' },
    ],
    customer: {
      question:
        'Our supplier sent wrong prices for two hours, and 300 orders were processed with them. Do we have to run all of them again?',
      answer:
        'No. The runs are in storage, so first read which ones used a wrong price. For those, travel back to the step that used the price, with the corrected value, and let it continue from there. Payments and emails from earlier steps are not repeated. The steps after it do run again, so check that each of them is safe to repeat. And check the workflow state too, because the old state comes back with the run.',
    },
    experiment: "Travel back to 'chop' instead of 'season' and read the receipt.",
    card: 'timeTravel() keeps the results before the step you name and runs the rest again. The old state comes back too, unless you pass a complete new one.',
  },
  files: [
    { name: 'bolt.ts', robot: 'bolt', title: "Bolt's repairs" },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [{ file: 'bolt.ts', name: 'repair', kind: 'function' }],
  hand: {
    rules: 'Rewind until you see what went wrong, then play from exactly there. If nothing went wrong, leave it alone.',
    badLabel: 'bad repairs',
    morning: {
      good: 'Not one step too far, and not one too few. Now find that step in a database, nine times.',
      bad: 'Too late, and the mistake is still in there. Too early, and somebody chops the same onions twice.',
    },
  },
  bench: {
    guests: [
      { id: 'test-1', name: 'sweet lasagna', says: 'My dinner tasted like cake.', input: { file: { runId: 'yesterday-test-1', recalled: 'sack 5', fresh: 'sack 8' }, dish: 'lasagna', sack: 'sack 5', wish: 'with a candle' } },
      { id: 'test-2', name: 'good quiche', says: 'It was lovely. Is something wrong?', input: { file: { runId: 'yesterday-test-2', recalled: 'sack 5', fresh: 'sack 8' }, dish: 'quiche', sack: 'sack 3', wish: 'no onions' } },
    ],
    trouble: [],
  },
}
