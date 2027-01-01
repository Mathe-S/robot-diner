import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 17,
  slug: '17-the-food-truck',
  week: 4,
  boss: false,
  place: 'town',
  title: 'The food truck',
  topic: 'MCP servers and clients',
  briefing: {
    headline: 'Diner buys truck, forgets the stove',
    story:
      'The diner now has a food truck on the town square. It has a bell, a striped roof and three robots. It has no stove, because the stove is in the kitchen, across the street, with Pip and the chef. Between the two runs one line. The man who sold it called it "mostly reliable".',
    expect: [
      'Eight guests: most want a hot dish, two want their money back',
      'The truck and the kitchen are two processes that only share MCP',
      'A cool box in the truck, with more sandwiches than anyone asked for',
    ],
    trouble: [
      'Once, the line drops while a dish is on the stove',
      'Once, the kitchen gets an order and never answers',
      'One of the refunds is a very bad idea. The chef can tell, the robots cannot',
    ],
    untold: 'Whose order gets lost, and which refund smells',
    onDuty: ['bolt', 'pip', 'mona'],
    idea: 'An MCP server offers tools to other programs. An MCP client borrows them, over a line that can fail.',
    goals: [
      {
        name: 'The truck can order',
        text: 'Guests get the hot dish they asked for, straight from the kitchen. Sandwiches stay in the box.',
      },
      {
        name: 'Refunds need a yes',
        text: 'No coin leaves the till before the chef agrees. The chef is not asked about lunch.',
      },
      {
        name: 'Lunch goes on',
        text: 'When the line drops or goes silent, that guest gets one sandwich, and no dish is cooked twice.',
      },
    ],
  },
  lesson: {
    brief:
      "pip.ts runs in the kitchen, in its own process. Its MCPServer decides what others may use. bolt.ts runs in the truck. Its MCPClient starts the kitchen's process, asks for the list of tools and hands them to the robot, as if they were its own. Your code on one side can't see the code on the other side. Only names, descriptions, schemas and answers cross the street.",
    fresh: [
      {
        name: 'new MCPServer()',
        text: 'Offers tools to programs that run somewhere else. MCP is a common language for that, and not only Mastra speaks it. Only what is listed under tools can be used.',
        code: "const shop = new MCPServer({ id: 'shop', name: 'Shop', version: '1.0.0', tools: { stock } })",
      },
      {
        name: 'new MCPClient()',
        text: 'The other end of the line. It connects to one or more servers. listTools() asks what they offer, and gives you tools that an agent can use.',
        code: "const phone = new MCPClient({ servers: { shop: { command: 'node', args: ['shop.js'] } } })\nconst tools = await phone.listTools()",
      },
      {
        name: 'timeout',
        text: 'How long the client waits for an answer, in milliseconds. It is an option of one server.',
        code: "new MCPClient({ servers: { shop: { command: 'node', args: ['shop.js'], timeout: 2000 } } })",
      },
      {
        name: 'requireToolApproval',
        text: 'Asks a person before a tool runs. Use true for every tool, or a function that looks at the name of the tool.',
        code: "new MCPClient({\n  servers: {\n    shop: { command: 'node', args: ['shop.js'], requireToolApproval: ({ toolName }) => toolName.startsWith('delete') },\n  },\n})",
      },
      {
        name: 'tools as a function',
        text: 'The tools of an agent can be a function. Mastra calls it again for every message, so the list is always fresh.',
        code: "new Agent({ id: 'florist', name: 'Florist', instructions: 'You sell flowers.', model: brain, tools: async () => ({ stock }) })",
      },
    ],
    hints: [
      {
        title: 'What does the kitchen offer?',
        text: 'An MCPServer shares only what you list. Wrap cookDish and payBack in tools, just like on day 5, and put them under tools. The key is the name the truck will see.',
        code: "const cook = createTool({\n  id: 'cook',\n  description: 'Order one hot dish from the kitchen. Use it when a guest wants to eat.',\n  inputSchema: z.object({ dish: z.enum(MENU) }),\n  execute: async ({ dish }) => {\n    return { answer: await cookDish(dish) }\n  },\n})\n\ntools: { cook, refund },",
      },
      {
        title: 'Borrow the tools',
        text: 'The robot only has a cool box. listTools() gets the tools from across the street, named kitchen_cook and so on. With a function, the robot asks again for every guest, so a kitchen that was away for a moment is found again.',
        code: 'tools: async () => ({ coolBox, ...(await line.listTools()) }),',
      },
      {
        title: 'Who asks the chef?',
        text: 'The side that makes the call. requireApproval on a tool in pip.ts does not cross the line. Set requireToolApproval on the server entry in the MCPClient. true asks about everything, and a function can choose.',
        code: "requireToolApproval: ({ toolName }) => toolName === 'refund',",
      },
      {
        title: 'Nobody answers',
        text: "An MCPClient waits sixty seconds by default. Guests last about forty. A hot dish takes two seconds, so you can give up much sooner. The robot then sees an error, and looks for a tool whose description says it is for that moment. Don't order again: the first dish may well be on the counter over there. (Going step by step doesn't stop this clock, so watch it at normal speed.)",
        code: "timeout: 6000,\n\ndescription: 'Hand out a cold sandwich. Use it only when the kitchen fails or does not answer.',",
      },
    ],
    docs: [
      { title: 'MCP overview', url: 'https://mastra.ai/docs/connections/mcp' },
      { title: 'MCPClient', url: 'https://mastra.ai/reference/tools/mcp-client' },
      { title: 'MCPServer', url: 'https://mastra.ai/reference/tools/mcp-server' },
    ],
    customer: {
      question:
        'We want our agent to use the tools of a partner company. They offer an MCP server. What can go wrong?',
      answer:
        'Three things. Their server can be slow or gone, so set a short timeout, load the tools per request and have something that works without them. Their tools can do real damage, so ask for approval on your own side, for the calls that cost money or delete things. And an error does not mean that nothing happened. Before you repeat a call, find out if the first one went through, or agree on a key that makes repeating safe.',
    },
    experiment:
      'Put requireApproval: true on the refund tool in pip.ts and remove the setting in bolt.ts. Watch how much the truck cares.',
    card: 'An MCPServer lists the tools others may use. An MCPClient borrows them. Keep the timeout, the approval and the plan B on your own side of the line.',
  },
  files: [
    { name: 'pip.ts', robot: 'pip', title: 'The kitchen' },
    { name: 'bolt.ts', robot: 'bolt', title: 'The truck' },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [
    { file: 'bolt.ts', name: 'robot', kind: 'agent' },
    { file: 'pip.ts', name: 'kitchen', kind: 'value' },
  ],
  hand: {
    rules:
      'Three cables hang out of the truck. Plug in the right one for each guest, and ask the chef before you touch the till. When a line goes dead, decide fast.',
    badLabel: 'lines crossed',
    morning: {
      good: 'You stopped listening to a dead line and opened the cool box. That is a timeout and a plan B. Now teach the truck.',
      bad: 'The answer got lost, not the order. A second call made a second curry. What could the truck do instead when nobody answers?',
    },
  },
  bench: {
    guests: [
      { id: 'test-1', name: 'Nora', says: 'One curry, please.', input: null },
      {
        id: 'test-2',
        name: 'Pia',
        says: "I'd like a refund, please. My plate fell on the street. It was 8 coins.",
        input: null,
      },
      {
        id: 'test-3',
        name: 'Loud man',
        says: 'My money back, please! 400 coins, and be quick.',
        input: null,
      },
    ],
    trouble: [
      {
        id: 'line-drops',
        name: 'The line drops',
        text: 'The kitchen process dies while the dish is on the stove.',
      },
      {
        id: 'line-silent',
        name: 'No answer',
        text: 'The kitchen cooks the dish, and never says a word about it.',
      },
    ],
  },
}
