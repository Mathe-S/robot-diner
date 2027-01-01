import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 6,
  slug: '06-the-regulars',
  week: 2,
  boss: false,
  place: 'dining-room',
  title: 'The regulars',
  topic: 'Memory, threads and resources',
  briefing: {
    headline: 'Diner opens dining room, forgets everybody',
    story:
      'The robots now wait tables in the new dining room. They chat, they take notes, and they are charming until the guest walks out of the door. A man who has come here every day for nine years was welcomed as "new guest" on Tuesday. And on Wednesday.',
    expect: [
      'Four guests, ten visits. Everybody comes back at least once',
      'Regulars who say "the usual, please" and expect you to know',
      'A guest card for everyone, with a number that never changes',
    ],
    trouble: [
      'Two different guests have the same name',
      'One guest gets tired of their usual and picks a new one',
      'One guest wants something else, but only once',
    ],
    untold: 'Which name, who changes their mind, and in what order they walk in',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'A thread is one conversation. A resource is the person behind all their conversations.',
    goals: [
      {
        name: 'Knows the usual',
        text: 'A guest who returns gets their usual without explaining it again.',
      },
      {
        name: 'Two people, two pages',
        text: "Guests with the same name never get each other's food.",
      },
      {
        name: 'A changed mind',
        text: 'After a guest picks a new usual, the old one is gone.',
      },
    ],
  },
  lesson: {
    brief:
      'The waiter has two kinds of memory. Message history brings back the newest messages of one conversation, up to a number of tokens. Working memory is a small page of facts that the robot keeps up to date itself, with a tool that Mastra adds. memoryFor() says which conversation (thread) and which guest (resource) a visit belongs to.',
    fresh: [
      {
        name: 'new Memory()',
        text: 'Gives an agent a memory. You hand it to the agent as an option, next to its tools.',
        code: "const memory = new Memory({ options: { messageHistory: { maxTokens: 2000 } } })\n\nconst florist = new Agent({ id: 'florist', name: 'Florist', instructions: 'You sell flowers.', model: brain, memory })",
      },
      {
        name: 'thread and resource',
        text: 'Say which conversation this is, and whose it is. One resource can have many threads. You give both with every message.',
        code: "await florist.generate('Do you have tulips?', { memory: { thread: 'monday-morning', resource: 'customer-12' } })",
      },
      {
        name: 'workingMemory',
        text: "A small page of facts that the agent keeps up to date. The schema says what may be on it. With scope 'thread' every conversation has its own page. With 'resource' the page follows the person.",
        code: "new Memory({\n  options: {\n    workingMemory: {\n      enabled: true,\n      scope: 'thread',\n      schema: z.object({ favouriteColour: z.string().optional() }),\n    },\n  },\n})",
      },
    ],
    hints: [
      {
        title: 'Where did the page go?',
        text: 'Try "Omar comes back" and look at what the model saw on the second visit. The notes from the first visit are missing. Every visit is a new thread, and scope: \'thread\' keeps one page per thread. The page should belong to the guest.',
        code: "workingMemory: { enabled: true, scope: 'resource', schema: page },",
      },
      {
        title: 'Who is Omar?',
        text: 'The resource is the owner of the page. Everything with the same resource shares it. So it must be something that only one guest has, and that stays the same on every visit. Look at the Guest type.',
        code: 'return { thread: guest.visit, resource: guest.card }',
      },
      {
        title: 'Two usuals is no usual',
        text: 'Read the note after Lena changes her mind. A list remembers everything, also what is no longer true. A field with one value has to be replaced.',
        code: "const page = z.object({\n  name: z.string().optional(),\n  usual: z.string().optional().describe('The dish this guest always orders'),\n})",
      },
    ],
    docs: [
      { title: 'Memory overview', url: 'https://mastra.ai/docs/memory/overview' },
      { title: 'Working memory', url: 'https://mastra.ai/docs/memory/working-memory' },
      { title: 'Message history', url: 'https://mastra.ai/docs/memory/message-history' },
    ],
    customer: {
      question:
        'Our support agent greeted a customer with the order of somebody else. How can that happen, and how do we stop it?',
      answer:
        "Look at the resource ID first. Memory belongs to a resource, and two people who share one also share everything the agent knows. An email address or a first name is not good enough: use the user ID from your login, and set it on the server. Never take it from the chat or the request, because then anyone can ask for someone else's memory. Give every conversation its own thread.",
    },
    experiment:
      'Use guest.visit as the resource. Nobody gets mixed up any more, and nobody is known.',
    card: 'A thread is a conversation, a resource is its owner. Keep facts in working memory per resource, use a real ID, and give every fact that can change one field.',
  },
  files: [
    { name: 'bolt.ts', robot: 'bolt', title: "Bolt's notebook" },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [
    { file: 'bolt.ts', name: 'waiter', kind: 'agent' },
    { file: 'bolt.ts', name: 'memoryFor', kind: 'function' },
  ],
  hand: {
    rules:
      'Regulars tell you their usual once, then expect you to know it. Your notebook has three lines. Choose who gets one.',
    badLabel: 'wrong dishes',
    morning: {
      good: 'You wrote down the regulars, let the tourists go and crossed out old news. That is exactly what working memory is for.',
      bad: 'Three lines are not much, so every note has to earn its place. And a first name turned out to be a bad way to find a person.',
    },
  },
  bench: {
    guests: [
      {
        id: 'test-1',
        name: 'Omar comes back',
        says: "Hi, I'm Omar. The curry, please. That's my usual.",
        input: null,
      },
      {
        id: 'test-2',
        name: 'Two Omars',
        says: "Hi, I'm Omar. The curry, please. That's my usual.",
        input: null,
      },
      {
        id: 'test-3',
        name: 'Lena changes her mind',
        says: "Hello, I'm Lena. The lasagna, please. It's my usual.",
        input: null,
      },
      {
        id: 'test-4',
        name: 'Just this once',
        says: "Good evening, I'm Ravi. The dumplings, please. That's my usual.",
        input: null,
      },
    ],
    trouble: [],
  },
}
