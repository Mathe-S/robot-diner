import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 11,
  slug: '11-who-burnt-it',
  week: 3,
  boss: false,
  place: 'office',
  title: 'Who burnt it?',
  topic: 'Traces and private data',
  briefing: {
    headline: 'Black waffles, one suspect',
    story:
      'Some dishes leave the kitchen black. Others are perfect. Bolt was holding the pan each time, so Bolt has been moved to the small stove in the back office, where everybody can stare. Nobody has mentioned the second-hand box of recipe cards that arrived last week.',
    expect: [
      'Eight orders by phone, three at a time',
      'Pip reads the card, Bolt fries, Mona rings the guest',
      'The code works. It has no errors, and it still burns things',
    ],
    trouble: [
      'Three orders come out black if nothing changes',
      'Every order carries a phone number and payment details',
    ],
    untold: 'Which orders burn, and what they have in common',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'A trace shows what every step really received and really gave back, also when nothing failed.',
    goals: [
      {
        name: 'Every order leaves a trace',
        text: 'The office can find each order in storage by its orderId, and see what the robots did.',
      },
      {
        name: 'Private stays private',
        text: 'No phone number, card number or payment token can be read in any trace.',
      },
      { name: 'Nothing burns', text: 'The real cause is fixed, and every dish comes out right.' },
    ],
  },
  lesson: {
    brief:
      'The recipe runs, and nothing in it looks wrong. So stop staring at the code and look at what went through it. Give Mastra a place to write its traces, put the order number on each one, and hide what is nobody\'s business. Then compare a black dish with a good one.',
    fresh: [
      {
        name: 'new Observability()',
        text: "Writes down everything that happens in a run: each step, what went in and what came out. That is a trace. An exporter says where it is kept. This one uses Mastra's own storage.",
        code: "const observability = new Observability({\n  configs: {\n    default: { serviceName: 'flower-shop', exporters: [new MastraStorageExporter()] },\n  },\n})",
      },
      {
        name: 'metadata of a trace',
        text: 'Labels that you can search by later. They go into tracingOptions when a run starts.',
        code: "const options: TracingOptions = { metadata: { customer: 'c-12' } }",
      },
      {
        name: 'sensitiveDataFilter',
        text: "Hides fields in every trace, by name. Your list takes the place of Mastra's own list, so it needs every name that has to stay secret.",
        code: "new Observability({\n  configs: { default: { serviceName: 'flower-shop', exporters: [new MastraStorageExporter()] } },\n  sensitiveDataFilter: { sensitiveFields: ['address', 'password'] },\n})",
      },
    ],
    hints: [
      {
        title: 'Start writing things down',
        text: 'Mastra records nothing until you give Observability a config with an exporter. This one writes to the storage the diner already has. The label is the metadata you can search on later.',
        code: "configs: {\n  default: {\n    serviceName: 'robot-diner',\n    exporters: [new MastraStorageExporter()],\n  },\n},\n\n({ metadata: { orderId: order.orderId } })",
      },
      {
        title: 'What must nobody read?',
        text: 'Mastra already hides fields with names such as password and token. It cannot guess that phone is private too. When you give your own list, it replaces that built-in list, so name every private field of an order.',
        code: "sensitiveDataFilter: {\n  sensitiveFields: ['phone', /* ... */],\n},",
      },
      {
        title: 'Compare a black one with a good one',
        text: "Run a burnt order in the test kitchen and look at what the read-card step gave back. Then look at what the fry step received. Zod quietly drops every field that a schema doesn't name. What got lost on the way to Bolt?",
        code: "const card = z.object({\n  heat: z.number(),\n  minutes: z.number(),\n  mark: z.string(),\n})",
      },
      {
        title: 'Two kinds of hot',
        text: 'The stove counts in Celsius. A card from the second box counts in Fahrenheit, and says so in a corner. A high number is not enough to go by: slow eggs in Fahrenheit look like a hot pan in Celsius.',
        code: "const heat = mark === '°F' ? ((inputData.heat - 32) * 5) / 9 : inputData.heat",
      },
    ],
    docs: [
      { title: 'Observability overview', url: 'https://mastra.ai/docs/observability/overview' },
      { title: 'Tracing', url: 'https://mastra.ai/docs/observability/tracing/overview' },
      {
        title: 'SensitiveDataFilter',
        url: 'https://mastra.ai/reference/observability/tracing/processors/sensitive-data-filter',
      },
    ],
    customer: {
      question:
        'Some of our orders go wrong, but there are no errors in the logs. Where do we start?',
      answer:
        'With traces. Turn on observability with an exporter, and put the order ID in the metadata so that support can find one order. Then take a bad run and a good run, and compare the input and output of each step until they differ. Before you do this in production, list the private fields for the sensitive data filter. A trace copies everything that goes through your steps.',
    },
    experiment:
      "Give the filter only ['phone'] and look for the payment token in the trace. It used to be hidden.",
    card: 'A trace holds the real input and output of every step. Give it a searchable label, hide private fields by name, and compare a bad run with a good one.',
  },
  files: [
    { name: 'mona.ts', robot: 'mona', title: "Mona's records" },
    { name: 'bolt.ts', robot: 'bolt', title: 'The recipe' },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [
    { file: 'bolt.ts', name: 'recipe', kind: 'workflow' },
    { file: 'mona.ts', name: 'observability', kind: 'value' },
    { file: 'mona.ts', name: 'label', kind: 'function' },
  ],
  hand: {
    rules: 'Two photos: pin the one that happened first. Do that twice and the case is clear. Or blame Bolt, which is faster.',
    badLabel: 'cases closed wrongly',
    morning: {
      good: 'You put the photos in order before you pointed at anyone. A trace does that for you, with the times already written on it.',
      bad: 'The one holding the pan is rarely the one who caused the fire. Did you notice how easy it became once Mona wrote the time on the photos?',
    },
  },
  bench: {
    guests: [
      {
        id: 'test-1',
        name: 'waffles',
        input: {
          orderId: 'test-1',
          dish: 'waffles',
          phone: '06 5550 1001',
          payment: { cardNumber: '4000 0000 1111 1001', token: 'tok_test_1' },
        },
      },
      {
        id: 'test-2',
        name: 'slow eggs',
        input: {
          orderId: 'test-2',
          dish: 'slow eggs',
          phone: '06 5550 1002',
          payment: { cardNumber: '4000 0000 1111 1002', token: 'tok_test_2' },
        },
      },
      {
        id: 'test-3',
        name: 'pizza',
        input: {
          orderId: 'test-3',
          dish: 'pizza',
          phone: '06 5550 1003',
          payment: { cardNumber: '4000 0000 1111 1003', token: 'tok_test_3' },
        },
      },
    ],
    trouble: [
      {
        id: 'burnt',
        name: 'One of the burnt ones',
        text: 'The same order, on a day when it came out black.',
      },
    ],
  },
}
