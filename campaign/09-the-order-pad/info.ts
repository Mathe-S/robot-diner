import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 9,
  slug: '09-the-order-pad',
  week: 2,
  boss: false,
  place: 'dining-room',
  title: 'The order pad',
  topic: 'Structured output',
  briefing: {
    headline: 'Kitchen receives ticket that says "soup, maybe, or not"',
    story:
      "Guests don't talk like a form. They mumble, change their mind and forget to say how many. The new ticket printer in the kitchen wants two things: a dish it knows, and a number. Pip has very good ears and a pen. Between the two, a lot can happen.",
    expect: [
      'Five tables, with two or three orders each',
      'Pip listens and fills in the form, and your workflow does the rest',
      'A printer that knows five words: curry, satay, lasagna, dumplings and pancakes',
    ],
    trouble: [
      'Guests who forget to say which dish they mean, or how many',
      'Every day somebody thinks it is funny to order 500 pancakes. The printer jams above 20',
    ],
    untold: 'Who forgets what',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'The model listens, code decides. A schema connects the two.',
    goals: [
      {
        name: 'Tickets you can read',
        text: 'The right dish in a word that the kitchen knows, and the right number.',
      },
      {
        name: 'Ask, never invent',
        text: 'What a guest forgot is asked for. What they said is not asked again.',
      },
      {
        name: 'The line keeps moving',
        text: 'An impossible order goes to Mona, and the rest of the table still gets its tickets.',
      },
    ],
  },
  lesson: {
    brief:
      'With structuredOutput, an agent returns an object that fits your Zod schema, instead of a nice sentence. The model reads the schema: the names, the types and the descriptions. So the schema is also your clearest prompt. After that, no model is needed. Steps with a plain if decide what happens next.',
    fresh: [
      {
        name: 'structuredOutput',
        text: 'Makes an agent return an object instead of a sentence. You give it with the message, and find the answer in result.object.',
        code: "const result = await florist.generate('Ten red tulips, please', {\n  structuredOutput: { schema: z.object({ flower: z.string() }) },\n})\nconsole.log(result.object.flower)",
      },
      {
        name: '.nullable()',
        text: "Lets a field be null. It gives the model an honest way to say that something wasn't there. Say in .describe() when to use it.",
        code: "z.object({ colour: z.string().nullable().describe('Null if they did not name a colour') })",
      },
      {
        name: 'errorStrategy',
        text: "What happens when the answer doesn't fit the schema. Without it, generate() throws an error. With 'fallback' you get your own fallbackValue.",
        code: "await florist.generate('Something nice, please', {\n  structuredOutput: {\n    schema: z.object({ flower: z.string() }),\n    errorStrategy: 'fallback',\n    fallbackValue: { flower: 'unknown' },\n  },\n})",
      },
    ],
    hints: [
      {
        title: 'Words that the kitchen knows',
        text: 'Run "Mumblers". A guest said skewers, so Pip wrote skewer. A string allows every word there is. An enum allows only yours, and the model picks the one that fits.',
        code: 'dish: z.enum(DISHES),',
      },
      {
        title: 'Room for "not said"',
        text: 'A schema that demands a number gets a number, also when nobody said one. Allow null, and describe when to use it.',
        code: "quantity: z.number().max(20).nullable().describe('Null if the guest did not say how many'),",
      },
      {
        title: 'A step that asks',
        text: 'Add a step between hear and print. If the ticket is complete, it returns inputData. If not, it asks the guest, and lets Pip hear the old words and the answer together.',
        code: 'const answer = await askGuest(seat, `How many ${dish} would you like?`)\nreturn { seat, says, ...(await hear(`${says} ${answer}`)) }',
      },
      {
        title: '500 pancakes',
        text: 'The schema says 20 at most, so Mastra refuses the answer and throws. One error stops the run for the whole table. With a fallback you get your own value back, and the line goes on. What is still empty at the end is a job for sendMona().',
        code: "structuredOutput: {\n  schema: ticketSchema,\n  errorStrategy: 'fallback',\n  fallbackValue: { dish: null, quantity: null },\n},",
      },
    ],
    docs: [
      { title: 'Structured output', url: 'https://mastra.ai/docs/agents/structured-output' },
      {
        title: 'Agents and tools in workflows',
        url: 'https://mastra.ai/docs/workflows/agents-and-tools',
      },
      { title: 'Agent.generate()', url: 'https://mastra.ai/reference/agents/generate' },
    ],
    customer: {
      question:
        'We let a model read incoming invoices and put them in our system. Sometimes an amount is wrong, and we only notice weeks later. How do we fix that?',
      answer:
        'First give the model room to be honest: let every field be null, with a description of when. A form without that room gets inventions, and those look just like real data. Then check in code what code can check, such as whether the lines add up to the total. Complete and correct invoices go through by themselves. The rest goes to a person, one by one, without holding up the others. And count how many end up there, because that number tells you how well it works.',
    },
    experiment:
      'An agent can also be a step by itself: createStep(listener, { structuredOutput: { schema: ticketSchema } }). It wants { prompt } as input, so put a .map() in front. What do you lose, compared with your own step?',
    card: 'A schema is a form for the model: enum for words you know, nullable for what nobody said. errorStrategy decides if a bad answer throws or falls back. After that, plain code takes over.',
  },
  files: [
    { name: 'pip.ts', robot: 'pip', title: 'Pip listens' },
    { name: 'bolt.ts', robot: 'bolt', title: 'Bolt runs the line' },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [
    { file: 'bolt.ts', name: 'orderPad', kind: 'workflow' },
    { file: 'pip.ts', name: 'listener', kind: 'agent' },
  ],
  hand: {
    rules:
      'Listen, then fill in the dish and the number, and print. If a guest forgot something, ask. Guessing is how kitchens get angry.',
    badLabel: 'bad tickets',
    morning: {
      good: 'You asked when you had to, and only then. Now teach that to somebody who is afraid of empty fields.',
      bad: 'A number that nobody said is not a number. It is a guess with good handwriting.',
    },
  },
  bench: {
    guests: [
      {
        id: 'test-1',
        name: 'Mumblers',
        says: "We're ready to order!",
        input: {
          orders: [
            { seat: 1, says: 'Uh, two curries. No wait, make that three.' },
            { seat: 2, says: 'Four skewers, please.' },
          ],
        },
      },
      {
        id: 'test-2',
        name: 'Vague table',
        says: "We're ready to order!",
        input: {
          orders: [
            { seat: 1, says: 'Some dumplings, please.' },
            { seat: 2, says: 'Two of those, please.' },
          ],
        },
      },
      {
        id: 'test-3',
        name: 'Hungry table',
        says: "We're ready to order!",
        input: {
          orders: [
            { seat: 1, says: '500 pancakes, please! I am so hungry.' },
            { seat: 2, says: 'One lasagna, please.' },
          ],
        },
      },
    ],
    trouble: [],
  },
}
