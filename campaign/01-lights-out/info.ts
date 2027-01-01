import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 1,
  slug: '01-lights-out',
  week: 1,
  boss: false,
  place: 'kitchen',
  title: 'The lights go out',
  topic: 'Steps and crash recovery',
  briefing: {
    headline: 'Storm to hit old fuse box',
    story: 'The power company calls it "a bit of weather". Anyone who has seen the wiring at Robot Diner calls it something else. The kitchen will go dark tonight, more than once, and the guests will still be hungry.',
    expect: ['Nine guests, three at a time', 'Every order is chopped, fried and served'],
    trouble: ['Three power cuts. Each one really kills the kitchen process', 'At least one comes just after a plate has gone out'],
    untold: 'Which orders are cooking when the lights go out',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'Mastra saves a run each time a step finishes. After a crash, it picks up from there.',
    goals: [
      { name: 'Everyone eats', text: 'All nine guests get their food.' },
      { name: 'No work is done twice', text: 'After a power cut, no robot chops or fries again for food it already finished.' },
      { name: 'One plate each', text: 'No guest is served the same order twice.' },
    ],
  },
  lesson: {
    brief: 'Each order is one run of this Mastra workflow, and all three robots follow it. When the power fails, the kitchen process is killed, and a new one picks up the unfinished runs.',
    fresh: [
      {
        name: 'createStep()',
        text: 'One piece of work with a name. inputSchema says what goes in, outputSchema says what comes out, and execute does the work. Mastra saves the run after every finished step.',
        code: "const cutStep = createStep({\n  id: 'cut',\n  inputSchema: bouquet,\n  outputSchema: bouquet,\n  execute: async ({ inputData }) => {\n    await cut(inputData.flower)\n    return inputData\n  },\n})",
      },
      {
        name: 'createWorkflow()',
        text: 'Puts steps in order. What one step returns is the inputData of the next. Every chain of .then() ends with .commit().',
        code: "const flowerShop = createWorkflow({\n  id: 'flower-shop',\n  inputSchema: bouquet,\n  outputSchema: bouquet,\n})\n  .then(cutStep)\n  .then(wrapStep)\n  .commit()",
      },
      {
        name: 'z.object()',
        text: "Describes the shape of your data. This is Zod, a library that Mastra uses everywhere. A step refuses input that doesn't fit.",
        code: 'const bouquet = z.object({ flower: z.string(), count: z.number() })',
      },
      {
        name: 'runId and workflowId',
        text: 'Every run has a number of its own, and it keeps that number when the power comes back. A step gets it beside inputData, between the same brackets.',
        code: 'execute: async ({ inputData, runId, workflowId }) => {\n  console.log(`${workflowId}, run ${runId}`)\n  return inputData\n},',
      },
    ],
    hints: [
      {
        title: 'What does the robot remember?',
        text: 'Mastra saves the run each time a step finishes. One big step has nothing to save until the very end. Give each tool its own step and chain them. Name the steps differently from the tools, or a step will call itself.',
        code: "const chopStep = createStep({\n  id: 'chop',\n  inputSchema: order,\n  outputSchema: order,\n  execute: async ({ inputData }) => {\n    await chop(inputData)\n    return inputData\n  },\n})\n\n  .then(chopStep)\n  .then(/* your next step */)",
      },
      {
        title: 'The plate that went out twice',
        text: "Smaller steps can't fix this one. The plate goes out, the power dies, and Mastra never hears that the step finished. The counter can help: it accepts each stamp once.",
        code: "await sendPlate(inputData, { stamp: '...' })",
      },
      {
        title: 'What makes a good stamp?',
        text: 'It must be the same when this order is tried again, and different for every other order. The step already receives values that name its run.',
        code: 'execute: async ({ inputData, workflowId, runId }) => {',
      },
    ],
    docs: [
      { title: 'Workflows overview', url: 'https://mastra.ai/docs/workflows/overview' },
      { title: 'Snapshots', url: 'https://mastra.ai/docs/workflows/snapshots' },
    ],
    customer: {
      question: 'We deployed and some users got two emails. What happened?',
      answer: 'Your deploy stopped some runs right after the email went out, before Mastra could save that the step had finished. The new version picked those runs up and repeated that step. Put the email in its own step, and send it with a key built from the workflow and run IDs. If your provider accepts that key, it ignores the second send.',
    },
    experiment: 'Give every order the same stamp. Then give every try a random one.',
    card: 'Finished steps are saved and never run again. A step that was cut off starts over from its first line, so anything it sends out needs a key that stays the same.',
  },
  files: [
    { name: 'bolt.ts', robot: 'bolt', title: "Bolt's recipe" },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [{ file: 'bolt.ts', name: 'recipe', kind: 'workflow' }],
  hand: {
    rules: 'Chop, fry, serve. A stamp costs 2 coins and protects one order from the dark.',
    badLabel: 'served twice',
    morning: {
      good: 'No order went out twice. You beat the gap between serving a plate and writing it down.',
      bad: 'The plate left the kitchen, then the power went before the robot could write it down. When the lights came back, it served the order again.',
    },
  },
  bench: {
    guests: [
      { id: 'test-1', name: 'pancakes', input: { orderId: 'test-1', dish: 'pancakes' } },
      { id: 'test-2', name: 'burger', input: { orderId: 'test-2', dish: 'burger' } },
    ],
    trouble: [
      { id: 'cut-chop', name: 'Power cut while chopping', text: 'The kitchen dies before the chopping is finished.' },
      { id: 'cut-fry', name: 'Power cut while frying', text: 'The kitchen dies before the frying is finished.' },
      { id: 'cut-serve', name: 'Power cut after serving', text: 'The plate is out, but the step has not finished.' },
    ],
  },
}
