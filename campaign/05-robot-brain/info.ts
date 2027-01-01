import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 5,
  slug: '05-robot-brain',
  week: 1,
  boss: false,
  place: 'kitchen',
  title: 'A robot with a brain',
  topic: 'Agents, tools and descriptions',
  briefing: {
    headline: 'Guests start asking questions',
    story:
      'Until now the robots followed recipes. Now people want to know what they ate last time, whether the satay will kill them, and what they owe. No recipe covers that, so the robots get brains. The labels on their buttons were written in a hurry.',
    expect: [
      'Seven guests, one question each',
      'Three systems: guest book, allergen list and bills',
      'Your code is an agent this time',
    ],
    trouble: [
      'The robots only see names, descriptions and schemas',
      "One tired guest can't spell their dish",
    ],
    untold: 'Who asks what, and which dish gets misspelled',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'An agent chooses its own tools. It chooses by what your tools say about themselves.',
    goals: [
      {
        name: 'The right tool',
        text: 'Seven guests, and the robots never reach for the wrong system.',
      },
      {
        name: 'The right input',
        text: "A name, a dish or a table number, not the guest's whole sentence.",
      },
      { name: 'A tired guest', text: 'Someone misspells their dish. The robot works it out.' },
    ],
  },
  lesson: {
    brief:
      "This time you write an agent. Its brain sees each tool's name, description and input schema, and never your code. The brain here is a small stand-in for a language model, so the day is free and plays the same every time. A real model is cleverer, but blind in the same places.",
    fresh: [
      {
        name: 'new Agent()',
        text: 'A robot with a brain. The model reads the instructions and the message, and decides by itself which tools to use.',
        code: "const florist = new Agent({\n  id: 'florist',\n  name: 'Florist',\n  instructions: 'You help people choose flowers.',\n  model: brain,\n  tools: { stock },\n})",
      },
      {
        name: 'createTool()',
        text: 'Something an agent can do. The model sees the id, the description and the inputSchema. It fills in the input, and your execute gets that as its first value.',
        code: "const stock = createTool({\n  id: 'stock',\n  description: 'Count the flowers of one kind that are left. Use it when somebody asks if we have a flower.',\n  inputSchema: z.object({ flower: z.string() }),\n  execute: async ({ flower }) => {\n    return { left: await count(flower) }\n  },\n})",
      },
      {
        name: '.describe()',
        text: 'Adds a note to one field of a schema. The model reads it when it fills in that field.',
        code: "z.object({ flower: z.string().describe('One flower, in the singular') })",
      },
    ],
    hints: [
      {
        title: 'Write for a stranger',
        text: 'Say what the tool does and when to use it, in words a guest would use: last visit, allergy, pay.',
        code: "description: 'Print the bill for a table. Use it when guests want to pay.',",
      },
      {
        title: 'Label the box',
        text: 'A field called input invites everything. Name each field, give it the right type and describe it. Then execute gets a clean value.',
        code: "inputSchema: z.object({\n  table: z.number().describe('The table number'),\n}),\nexecute: async ({ table }) => {",
      },
      {
        title: 'Errors that help',
        text: 'The model reads what your tool returns, including failures. "No such entry" is a dead end. Naming the dishes on the MENU lets it try again. An enum in the schema also works.',
        code: "if (!MENU.some((name) => name === dish)) {\n  return { error: `No dish called ${dish}. The menu has: ${MENU.join(', ')}.` }\n}",
      },
    ],
    docs: [
      { title: 'Tools', url: 'https://mastra.ai/docs/agents/tools' },
      { title: 'Agents overview', url: 'https://mastra.ai/docs/agents/overview' },
    ],
    customer: {
      question: 'Our agent keeps calling the wrong tool. Should we switch to a bigger model?',
      answer:
        'Not yet. Look at one trace and read only what the model saw: names, descriptions and schemas. If two tools sound alike, or a field is called "input", a bigger model will guess too, only at a higher price. Say when to use each tool, give the fields real names and types, and make errors name the valid options. Then compare on the same questions.',
    },
    experiment: 'Swap two descriptions and watch the robots swap their answers.',
    card: 'A model sees names, descriptions and schemas, never your code. Say when to use a tool, name its fields, and make errors list the way out.',
  },
  files: [
    { name: 'bolt.ts', robot: 'bolt', title: "Bolt's brain" },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [{ file: 'bolt.ts', name: 'robot', kind: 'agent' }],
  hand: {
    rules: 'Guests ask, you pick the tool. Good luck: somebody labelled them in a hurry.',
    badLabel: 'wrong answers',
    morning: {
      good: 'You read the labels like a robot would. Now write labels a robot can use.',
      bad: 'Remember the first half, when the labels said "Gets data"? That is what your agents see. The guests never changed. The labels did.',
    },
  },
  bench: {
    guests: [
      { id: 'test-1', name: 'Ana', says: "Hi, I'm Ana. What did I have last time?", input: null },
      {
        id: 'test-2',
        name: 'Nut allergy',
        says: 'Is the satay safe with a nut allergy?',
        input: null,
      },
      { id: 'test-3', name: 'Table 4', says: 'Can we pay, please? Table 4.', input: null },
      {
        id: 'test-4',
        name: 'Tired guest',
        says: 'Is the lasanya safe? No gluten for me.',
        input: null,
      },
    ],
    trouble: [],
  },
}
