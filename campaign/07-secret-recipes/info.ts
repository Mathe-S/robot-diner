import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 7,
  slug: '07-secret-recipes',
  week: 2,
  boss: false,
  place: 'dining-room',
  title: 'Secret recipes',
  topic: 'Retrieval: chunks, embeddings and filters',
  briefing: {
    headline: 'Sixty years of recipes found under the floor',
    story:
      'The old cook knew every recipe by heart. Last week he retired to the sea, without a phone. What he left is a cellar full of cards, and guests who love to ask how things are made. The robots have promised to look it up. So far they mostly look confident.',
    expect: [
      'Eight guests, one question each',
      'A cellar with nineteen cards, in small drawers',
      'Pip files the cards before the doors open. After that, all three robots serve guests',
    ],
    trouble: [
      'When a recipe changes, the old card stays in the cellar. Only the label on the drawer says "replaced"',
      'Some questions have no answer down there',
    ],
    untold: 'Who asks what, and which answers are missing',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'Let the robot look things up. It can only answer with what the search brings back.',
    goals: [
      { name: 'The right card', text: 'An answer about the dish that the guest asked about.' },
      {
        name: 'The current card',
        text: 'Never an answer from a card that was replaced.',
      },
      {
        name: "An honest I don't know",
        text: 'When the cellar has no answer, the robot says so and invents nothing.',
      },
    ],
  },
  lesson: {
    brief:
      'Looking things up has three moments, and each can go wrong. In the morning, fillCellar() cuts the cards into pieces (chunks) and turns every piece into numbers (an embedding), so that texts about the same thing get similar numbers. When a guest asks something, the tool finds the pieces with numbers most like the question. Then the model reads those pieces and answers.',
    fresh: [
      {
        name: 'MDocument and chunk()',
        text: 'Cuts a long text into pieces. A small piece gives a sharper search than a whole page.',
        code: "const doc = MDocument.fromMarkdown('# Roses\\n## Water\\nEvery day.')\nconst chunks = await doc.chunk({ strategy: 'markdown', headers: [['##', 'section']] })\nconst texts = chunks.map((chunk) => chunk.text)",
      },
      {
        name: 'doEmbed()',
        text: 'Turns texts into lists of numbers. Texts about the same thing get numbers that are close together.',
        code: "const { embeddings } = await embedder.doEmbed({ values: ['Roses need water', 'A cactus does not'] })",
      },
      {
        name: 'createIndex() and upsert()',
        text: 'An index is a drawer for those numbers. upsert() puts them in. With each one you can store metadata: anything you want to know when you find it again.',
        code: "await shelf.createIndex({ indexName: 'plants', dimension: EMBEDDING_SIZE })\nawait shelf.upsert({\n  indexName: 'plants',\n  vectors: embeddings,\n  metadata: [{ text: 'Roses need water', garden: 'north' }],\n})",
      },
      {
        name: 'query()',
        text: 'Finds the pieces closest to a question. topK is how many you want. filter looks at the metadata, and leaves out the rest before it picks.',
        code: "const results = await shelf.query({\n  indexName: 'plants',\n  queryVector: embeddings[0],\n  topK: 2,\n  filter: { garden: 'north' },\n})",
      },
    ],
    hints: [
      {
        title: 'Bake what at 180 degrees?',
        text: 'Run "Bread fan" and read what the search found. The pieces come from a card, but nothing in them says which one. The search and the model see only the text of the piece. So put the name of the dish in it, before you make the embedding.',
        code: 'const texts = chunks.map((chunk) => `${card.title}: ${chunk.text}`)',
      },
      {
        title: 'Read the label',
        text: 'Next to its numbers, every piece can carry facts of your own: metadata. Save the status of the card there. Then ask the search for current cards only.',
        code: "metadata: texts.map((text) => ({ text, status: card.status })),\n\n// and in the tool\nfilter: { status: 'current' },",
      },
      {
        title: 'Filter early',
        text: 'Did you filter the results after the search? The search returns three pieces. For some dishes, three old cards look more like the question than the new one. Then nothing is left. Put the filter inside cellar.query().',
        code: "await cellar.query({\n  indexName: 'cards',\n  queryVector: embeddings[0],\n  topK: 3,\n  filter: { status: 'current' },\n})",
      },
      {
        title: 'Permission to not know',
        text: 'A search always returns the closest pieces, even when nothing is close. The robot was told to always have an answer, so it makes one. Change its instructions.',
        code: "Only answer with what the cards say.\nIf they don't have the answer, say you don't know.",
      },
    ],
    docs: [
      { title: 'RAG overview', url: 'https://mastra.ai/reference/rag/overview' },
      {
        title: 'Chunking and embedding',
        url: 'https://mastra.ai/reference/rag/chunking-and-embedding',
      },
      { title: 'Retrieval and filters', url: 'https://mastra.ai/reference/rag/retrieval' },
      {
        title: 'createVectorQueryTool()',
        url: 'https://mastra.ai/reference/tools/vector-query-tool',
      },
    ],
    customer: {
      question:
        'Our assistant answers questions about our products, but it often gives wrong answers. The right answer is in our documents. What do we check first?',
      answer:
        'Check what the search returned, before you touch the prompt or the model. Is the right piece in there? If not, look at the pieces: do they still make sense without the page around them, and do they carry the name of the product? Are old versions still in the index? Put status and version in the metadata, and filter inside the search. If the right piece was there and the answer is still wrong, then it is time for the prompt: answer only from the sources, and say so when they have no answer.',
    },
    experiment:
      'Mastra has a ready-made search tool: createVectorQueryTool() from @mastra/rag. Give it vectorStore: cellar, indexName, model: embedder and enableFilter: true, and use it instead of yours. Now the model writes the filter itself. Is that a rule, or a wish?',
    card: 'A piece must make sense on its own, so give it the name of its document. Keep status in the metadata and filter inside the search. And tell the model that "I don\'t know" is a good answer.',
  },
  files: [
    { name: 'pip.ts', robot: 'pip', title: 'Pip files the cards' },
    { name: 'bolt.ts', robot: 'bolt', title: 'Bolt answers' },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [
    { file: 'bolt.ts', name: 'waiter', kind: 'agent' },
    { file: 'pip.ts', name: 'fillCellar', kind: 'function' },
  ],
  hand: {
    rules:
      'A guest asks, you pull cards from the drawer. Old versions are still in there, so look for the newest one. Sometimes there is none.',
    badLabel: 'wrong answers',
    morning: {
      good: 'You looked at every card, kept the newest one, and said so when there was none. That is a complete search engine, with hands.',
      bad: 'The first card about the right dish is not always the right card. And an empty drawer is an answer too.',
    },
  },
  bench: {
    guests: [
      {
        id: 'test-1',
        name: 'Bread fan',
        says: 'At what temperature do you bake the sourdough bread?',
        input: null,
      },
      {
        id: 'test-2',
        name: 'Dumpling fan',
        says: 'How long do you steam the dumplings?',
        input: null,
      },
      {
        id: 'test-3',
        name: 'Brisket fan',
        says: 'How long do you smoke the brisket?',
        input: null,
      },
      { id: 'test-4', name: 'Curious guest', says: 'Who invented the lasagna?', input: null },
    ],
    trouble: [],
  },
}
