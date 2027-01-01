import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 4,
  slug: '04-head-chef',
  week: 1,
  boss: false,
  place: 'kitchen',
  title: 'The head chef',
  topic: 'Suspend, resume and approval',
  briefing: {
    headline: 'Robots invent dish nobody asked for',
    story:
      'Yesterday a guest was served something called Thunder risotto. The guest survived. The head chef, who is a cat, has asked to see every new dish before it leaves the kitchen, and the head chef does not ask twice.',
    expect: [
      "Six guests who don't know what they want",
      'The robots invent a dish for each',
      'The chef reads every ticket, slowly',
    ],
    trouble: [
      'The chef wants something changed on three dishes',
      'The power fails while the chef is still reading',
    ],
    untold: 'Which dishes the chef will send back',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'A run can go to sleep in storage while a person decides, and wake up with their answer.',
    goals: [
      { name: 'The chef sees every dish', text: 'Nothing goes out unseen, and everyone eats.' },
      {
        name: 'A no means no',
        text: "The chef's notes are followed, and only approved dishes go out.",
      },
      {
        name: 'Exactly that one',
        text: 'The guest gets the very plan the chef approved. No new inventions afterwards.',
      },
    ],
  },
  lesson: {
    brief:
      "inventDish works like a model call: a different answer every time. The chef must say yes before anything goes out. suspend() puts the run to sleep in storage, and the chef's answer wakes it as resumeData.",
    fresh: [
      {
        name: 'suspend()',
        text: 'Puts the run to sleep in storage until somebody answers. What you give it is what that person will see. Return it, so the step stops there.',
        code: 'suspendSchema: z.object({ question: z.string() }),\nexecute: async ({ inputData, suspend }) => {\n  return await suspend({ question: `Pink paper for the ${inputData.flower}?` })\n},',
      },
      {
        name: 'resumeData',
        text: 'The answer that woke the run. The step starts again from its first line, and only then is there any resumeData.',
        code: 'resumeSchema: z.object({ colour: z.string() }),\nexecute: async ({ inputData, resumeData, suspend }) => {\n  if (resumeData) console.log(`They want ${resumeData.colour}`)\n  return inputData\n},',
      },
      {
        name: 'suspendData',
        text: 'What you gave to suspend() before the sleep. Your own variables from that time are gone, but this was saved.',
        code: 'suspendSchema: z.object({ question: z.string() }),\nexecute: async ({ inputData, suspendData }) => {\n  if (suspendData) console.log(`I asked: ${suspendData.question}`)\n  return inputData\n},',
      },
    ],
    hints: [
      {
        title: 'Ask and sleep',
        text: 'Return suspend() with what the chef needs to see. The run stops there, and no process has to stay awake for it.',
        code: 'return await suspend({ plan: invented })',
      },
      {
        title: 'Yes or no',
        text: 'When the chef answers, the step runs again from its first line, now with resumeData. It holds approved and sometimes a note. inventDish takes that note.',
        code: 'if (resumeData?.approved) { /* ... */ }\nconst invented = await inventDish(inputData, resumeData?.note)',
      },
      {
        title: 'The dish that changed',
        text: 'If the step invents before it checks the answer, the approved dish is gone. What you gave to suspend() comes back as suspendData.',
        code: 'if (resumeData?.approved && suspendData) {\n  return { plan: suspendData.plan }\n}',
      },
    ],
    docs: [
      { title: 'Suspend and resume', url: 'https://mastra.ai/docs/workflows/suspend-and-resume' },
      { title: 'Human in the loop', url: 'https://mastra.ai/docs/workflows/human-in-the-loop' },
    ],
    customer: {
      question:
        'A manager approves the email our agent wrote, and then a different email goes out. How is that possible?',
      answer:
        'When a run resumes, the step starts again from its first line. If that line calls the model, you get a new email, and it goes out under the old approval. Pass the draft to suspend, and when the approval arrives, return the draft from suspendData before anything else runs.',
    },
    experiment: 'Move inventDish above the check, and compare the names on the receipt.',
    card: 'suspend() stores the run until somebody answers. The step then starts again from its first line, so check the answer before you do anything else.',
  },
  files: [
    { name: 'bolt.ts', robot: 'bolt', title: "Bolt's recipe" },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [{ file: 'bolt.ts', name: 'recipe', kind: 'workflow' }],
  hand: {
    rules: 'Invent a dish, ask the chef, then serve exactly what was approved.',
    badLabel: 'served without a yes',
    morning: {
      good: 'You asked, you waited, you served exactly what the chef approved. Could a robot wait that patiently through a power cut?',
      bad: 'The chef does not like surprises. Asking takes a moment, and serving the wrong dish takes longer to forget.',
    },
  },
  bench: {
    guests: [
      {
        id: 'test-1',
        name: 'something warm',
        says: "I'd like something warm.",
        input: { orderId: 'test-1', craving: 'something warm' },
      },
      {
        id: 'test-2',
        name: 'a surprise',
        says: "I'd like a surprise.",
        input: { orderId: 'test-2', craving: 'a surprise' },
      },
    ],
    trouble: [
      { id: 'note', name: 'The chef wants a change', text: 'The first answer is no, with a note.' },
      {
        id: 'cut-chef',
        name: 'Power cut while the chef reads',
        text: 'The kitchen dies while the run is asleep.',
      },
    ],
  },
}
