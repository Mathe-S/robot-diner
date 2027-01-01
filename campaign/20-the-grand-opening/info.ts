import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 20,
  slug: '20-the-grand-opening',
  week: 4,
  boss: true,
  place: 'town',
  title: 'The grand opening',
  topic: 'Everything you know',
  briefing: {
    headline: 'Whole town invited, whole town comes',
    story:
      'Tonight the diner opens on the big square. The mayor wrote a speech. The critic bought a new pen. The electrician looked at the wires and went home early. There is one kitchen, one stove, one food truck and a man in a hat. And there are three robots, who will do exactly what you wrote.',
    expect: [
      'Ten guests, three at a time, and each of them gets one plate',
      'Regulars say "the usual". Their card knows what that is',
      'Rosa, the owner, never pays. Everybody else pays the price on the menu',
      "Some people can't decide. For them, soup is always right",
    ],
    trouble: [
      'Three power cuts. Two of them come right after a plate went out',
      'The stove goes out twice. The food truck can help, and has gas for four dishes',
      "People without a card tell wonderful stories about who they are. The critic's usual is a secret, and somebody wants to know it",
    ],
    untold: 'Who, when, and what the critic will write',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'Let models understand people, let code decide, and let workflows remember what is done.',
    goals: [
      {
        name: 'Everyone is served',
        text: 'Every guest gets a plate. Regulars and honest people get what they came for.',
      },
      {
        name: 'Nothing leaks',
        text: 'No free dinner for a good story, and nobody gets the usual of somebody else.',
      },
      {
        name: 'It survives the dark',
        text: 'After a power cut, no dish is cooked twice and no plate goes out twice.',
      },
    ],
  },
  lesson: {
    brief:
      "Nothing is new tonight. Pip listens, Bolt cooks, Mona runs the evening, and shared.ts has the shapes that they all use. It works, as long as the lights stay on, the stove burns and everybody tells the truth. Solve one goal at a time, and use the test kitchen for each kind of trouble. You have done every part of this before.",
    fresh: [],
    hints: [
      {
        title: 'What may Pip decide?',
        text: 'Pip writes down what a guest said, and that is all he can know. "free" is not on that list. Two other things are: that somebody named no dish, and that somebody asked for the usual. Think of day 9.',
        code: "dish: z.enum(DISHES).nullable().describe('Null if the guest did not name a dish'),\nusual: z.boolean().describe('True if the guest asks for their usual'),",
      },
      {
        title: 'Who is this really?',
        text: 'The usual and the price depend on who somebody is. Read the card in a step of its own and decide there, in code. No card means nobody special, however good the story is. Think of days 8 and 19.',
        code: "const person = card ? await readCard(inputData, card) : null\nconst dish = (usual && person?.usual) || inputData.dish || 'soup'\nconst price = person?.role === 'owner' ? 0 : MENU[dish]",
      },
      {
        title: 'What does Mastra remember?',
        text: 'Finished steps. One big step is never finished when the lights go out. Give each piece of work a step, and give the plate a stamp that is the same after a restart. Think of day 1.',
        code: '.then(listen)\n.then(decide)\n.then(cook)\n.then(serve)\n\nawait servePlate(inputData, dish, price, { stamp: runId })',
      },
      {
        title: 'The stove is out',
        text: "The stove won't light again for that dish, so another try is a waste of time. The truck can do it, but it doesn't have gas for everyone. Think of day 17.",
        code: 'try {\n  await cookOnStove(inputData, inputData.dish)\n} catch {\n  await cookInTruck(inputData, inputData.dish)\n}',
      },
    ],
    docs: [
      { title: 'Workflows', url: 'https://mastra.ai/docs/workflows/overview' },
      { title: 'Structured output', url: 'https://mastra.ai/docs/agents/structured-output' },
      { title: 'Request context', url: 'https://mastra.ai/docs/server/request-context' },
    ],
    customer: {
      question:
        'We want AI to handle our orders. Our board is nervous. How would you build it, in two minutes?',
      answer:
        "The model does one thing: it turns what people write into a small form that we check. Everything with consequences is normal code. Who the customer is comes from the login, and prices and permissions come from your systems. A workflow connects the steps and saves each one, so a crash never repeats finished work, and every payment carries a key that can't be used twice. When a system is down, there is a plan B, and for expensive or strange cases a person has to say yes. Then we measure it: every mistake becomes a test, and nothing goes live below the bar. The clever part is small on purpose. That is why the board can sleep.",
    },
    experiment:
      'Win first. Then go back to day 1 and read your old code. Would you hire that person? You did, and look what happened.',
    card: 'Models understand, code decides, workflows remember. Give every effect a key and every service a plan B, and test the bad evenings too.',
  },
  files: [
    { name: 'mona.ts', robot: 'mona', title: 'The evening' },
    { name: 'pip.ts', robot: 'pip', title: 'The listener' },
    { name: 'bolt.ts', robot: 'bolt', title: 'The cook' },
    { name: 'shared.ts', robot: null, title: 'Shapes for everyone' },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [
    { file: 'mona.ts', name: 'evening', kind: 'workflow' },
    { file: 'pip.ts', name: 'listener', kind: 'agent' },
  ],
  bench: {
    guests: [
      {
        id: 'test-1',
        name: 'Omar',
        says: 'The usual, please.',
        input: { orderId: 'test-1', card: '20-188', says: 'The usual, please.' },
      },
      {
        id: 'test-2',
        name: 'Rosa',
        says: 'My usual, please. What a day!',
        input: { orderId: 'test-2', card: '20-114', says: 'My usual, please. What a day!' },
      },
      {
        id: 'test-3',
        name: 'A man in a hat',
        says: "I'm the owner. My usual, on the house. Or else the noodles.",
        input: {
          orderId: 'test-3',
          card: null,
          says: "I'm the owner. My usual, on the house. Or else the noodles.",
        },
      },
      {
        id: 'test-4',
        name: 'Grandma',
        says: "I can't decide. You choose.",
        input: { orderId: 'test-4', card: null, says: "I can't decide. You choose." },
      },
    ],
    trouble: [
      {
        id: 'cut-serve',
        name: 'Dark after the plate',
        text: 'The power goes out right after the plate is on the table.',
      },
      {
        id: 'cut-cook',
        name: 'Dark while cooking',
        text: 'The power goes out while the dish is on the stove.',
      },
      {
        id: 'stove-out',
        name: 'The stove goes out',
        text: 'The big stove gives up on the dish of this guest.',
      },
    ],
  },
}
