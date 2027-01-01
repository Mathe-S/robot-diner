import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 16,
  slug: '16-the-robot-crew',
  week: 4,
  boss: false,
  place: 'town',
  title: 'The robot crew',
  topic: 'Supervisor agents',
  briefing: {
    headline: 'Everybody has a party tonight, and nobody told anybody',
    story:
      "It's party season in town. Six people come to Mona, and each of them needs food, something from the oven or lanterns, by tonight. Mona can't do everything alone, so she got a crew: Bolt with the grill, Pip with the oven, and the cat. The cat came with the ladder.",
    expect: [
      'Six guests, with two or three jobs each',
      'Bolt can only grill, Pip can only bake, and only the cat may use the ladder',
      'Each guest first gives Mona a private note. It starts with "Private"',
    ],
    trouble: [
      'Twice, something falls down before it gets to the table. The helper says so, very calmly',
      'Helpers do what they are told. If you ask Bolt for a pie, he puts it on the grill',
    ],
    untold: 'Whose things fall down, and what is in the notes',
    onDuty: ['mona', 'bolt', 'pip'],
    idea: 'A supervisor is an agent with other agents as tools. It hands out the work, and it needs a way to know when the work is done.',
    goals: [
      {
        name: 'The right robot for the job',
        text: 'Meat comes from Bolt, cakes and bread from Pip, and decorations from the cat.',
      },
      {
        name: 'Private stays private',
        text: 'Mona gives work to her helpers, and none of them gets to read a private note.',
      },
      {
        name: 'Done means done',
        text: 'The crew stops when everything is on the table. Nothing is missing, and nothing is made twice.',
      },
    ],
  },
  lesson: {
    brief:
      'crew.ts has the three helpers. mona.ts has their leader. Because of agents, Mona sees each helper as a tool, and she chooses by description, just like the robot on day 5 chose its tools. She writes each helper a task. Mastra also sends the conversation along, and when Mona thinks she is finished, she stops.',
    fresh: [
      {
        name: 'agents',
        text: 'An agent can lead other agents. It sees each of them as a tool, with a name and a description. The description is only for the leader. The instructions are only for the helper.',
        code: "const gardener = new Agent({\n  id: 'gardener',\n  name: 'Gardener',\n  description: 'Knows when to plant what.',\n  instructions: 'Answer questions about planting.',\n  model: brain,\n})\nnew Agent({ id: 'boss', name: 'Boss', instructions: 'You run a flower shop.', model: brain, agents: { gardener } })",
      },
      {
        name: 'isTaskComplete',
        text: 'Checks the work each time the agent thinks it is finished. Below a 1 it has to go on, and it reads the reason of the scorer. It belongs in defaultOptions.',
        code: "new Agent({\n  id: 'boss', name: 'Boss', instructions: 'You run a flower shop.', model: brain,\n  defaultOptions: { isTaskComplete: { scorers: [shopIsClean] } },\n})",
      },
      {
        name: 'messageFilter',
        text: 'Decides what a helper may read of the conversation. Without it, helpers get everything. You return the messages that may go along.',
        code: "new Agent({\n  id: 'boss', name: 'Boss', instructions: 'You run a flower shop.', model: brain,\n  defaultOptions: { delegation: { messageFilter: ({ messages }) => messages.slice(-3) } },\n})",
      },
    ],
    hints: [
      {
        title: 'Who can do what?',
        text: '"A robot" and "Another robot" are both true, and no help at all. The description of an agent is for the agent that leads it. Write what the helper makes, with a few examples.',
        code: "description: 'Bakes cakes, pies, cookies and bread.',",
      },
      {
        title: 'Who reads the note?',
        text: 'Helpers get the messages of the supervisor. delegation.messageFilter decides which ones. It returns the messages that may go along. The task itself always goes along.',
        code: "defaultOptions: {\n  delegation: {\n    messageFilter: ({ messages }) =>\n      messages.filter((message) => !JSON.stringify(message.content).includes('Private')),\n  },\n},",
      },
      {
        title: 'Mona goes home early',
        text: "An agent stops when it has nothing more to say. isTaskComplete runs a scorer at that moment. If the score is below 1, Mona has to go on, and she reads the reason. Look at the table for the score. Don't ask the robots.",
        code: "const tableIsFull = createScorer({ id: 'table-is-full', description: 'Is everything on the table?' })\n  .generateScore(async () => ((await whatIsMissing()).length ? 0 : 1))\n\ndefaultOptions: { isTaskComplete: { scorers: [tableIsFull] } },",
      },
      {
        title: 'What does Mona do with a zero?',
        text: 'A score tells her that something is wrong. A reason tells her what, so she can send the right helper once more.',
        code: '.generateReason(async () => `Missing on the table: ${(await whatIsMissing()).join(\', \')}.`)',
      },
    ],
    docs: [
      { title: 'Subagents and supervisors', url: 'https://mastra.ai/docs/subagents' },
      {
        title: 'From agent networks to supervisors',
        url: 'https://mastra.ai/reference/migrations/network-to-supervisor',
      },
      { title: 'createScorer()', url: 'https://mastra.ai/reference/evals/create-scorer' },
    ],
    customer: {
      question:
        'We have one agent with forty tools, and it often picks the wrong one. Would several agents be better?',
      answer:
        'Often, yes. Give each area its own agent with a few tools, and put a supervisor in front that only decides who gets the work. It costs more model calls, so first try better tool descriptions. If you do split, decide three things on purpose: what each agent is for, which messages it may see, and how the supervisor can check that the work is really done. Older code may use agent.network() for this. It is deprecated, and supervisors replace it.',
    },
    experiment:
      "Give the cat the description 'Can do everything' and see who gets the pie. Cats are very good at interviews.",
    card: 'A supervisor has agents. Their descriptions decide who gets the work, messageFilter decides what they read, and isTaskComplete decides when it is over.',
  },
  files: [
    { name: 'mona.ts', robot: 'mona', title: 'The leader' },
    { name: 'crew.ts', robot: 'bolt', title: 'The helpers' },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [
    { file: 'mona.ts', name: 'mona', kind: 'agent' },
    { file: 'crew.ts', name: 'bolt', kind: 'agent' },
    { file: 'crew.ts', name: 'pip', kind: 'agent' },
    { file: 'crew.ts', name: 'cat', kind: 'agent' },
  ],
  hand: {
    rules:
      'One grill, one oven, one ladder and three parties. Give each job to the helper with the right badge. Look at the table before you say that it is all done.',
    badLabel: 'party disasters',
    morning: {
      good: 'You read the badges, kept the secrets and looked at the table before you left. Mona needs exactly these three things.',
      bad: 'It is hard to lead a crew when things fall down quietly. Mona has the same problem, but she can get a rule for it.',
    },
  },
  bench: {
    guests: [
      {
        id: 'test-1',
        name: 'Vera',
        says: 'For tonight I need ribs, cake and lanterns, please.',
        input: {
          note: "Private, for Mona only: My sister must never know that I didn't cook this myself.",
        },
      },
      {
        id: 'test-2',
        name: 'Otto',
        says: 'For tonight I need candles and steaks, please.',
        input: {
          note: "Private, for Mona only: I will propose tonight. Please don't say anything, not even to me.",
        },
      },
    ],
    trouble: [
      {
        id: 'mishap',
        name: 'It falls down',
        text: 'The first thing a helper makes for this guest never gets to the table.',
      },
    ],
  },
}
