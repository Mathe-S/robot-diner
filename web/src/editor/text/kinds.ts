/** What Mastra hands to each kind of function you write, in plain words. tests/here.test.ts holds the names and examples against Mastra's own types. */
export type Item = { name: string; what: string; example: string }
/** One value between the brackets. */
export type Gift = { title: string; items: Item[]; /** Its names come from the inputSchema. */ isInput?: boolean }
export type Kind = { title: string; about: string; gifts: Gift[] }

const item = (name: string, what: string, example: string): Item => ({ name, what, example })
const inputData = item('inputData', 'What the step before this one returned. The first step gets the order itself. It has the shape of the inputSchema.', 'const { dish } = inputData')
const getInitData = item('getInitData', 'What the whole workflow started with, no matter how many steps ago that was.', 'const order = getInitData<{ orderId: string }>()')
const getStepResult = item('getStepResultAsync', 'What an earlier step returned. Name the step, or give its id. It needs await.', "const soup = await getStepResultAsync('cook-soup')")
const stepContext = item('requestContext', 'Facts about this visit that your own code put there, such as who is logged in. No model can change them.', "const table = requestContext.get('table')")
const maybeContext = item('requestContext', 'Facts about this visit that your own code put there, such as who is logged in. The model never sees them and cannot change them.', "const table = requestContext?.get('table')")
const mastra = item('mastra', 'The whole diner: other agents, workflows and the storage.', "const waiter = mastra.getAgent('waiter')")
const state = item('state', 'Notes that all steps of this run share. The step needs a stateSchema.', 'const plates = state.plates')
const runId = item('runId', 'The number of this run. It stays the same after a power cut.', 'const stamp = `soup-${runId}`')
const abort = item('abort', 'Stops the visit before the model says anything. Give the reason.', "abort('This is not an order.')")
const retries = item('retryCount', 'How often a processor has already asked for another try.', 'const isLastTry = retryCount >= 2')
const notes = item('state', 'Notes that this processor keeps during one request.', 'state.warned = true')
const messages = item('messages', 'The messages of the conversation. The newest one is last.', 'const newest = messages.at(-1)?.content')
const run = item('run', 'What is being judged. run.input went in, and run.output came out.', 'const plate = run.output')
const results = item('results', 'What the earlier parts of this scorer returned, such as results.analyzeStepResult.', 'const found = results.analyzeStepResult')

const everyStep = [inputData, getInitData, getStepResult, stepContext, state, runId, mastra]
const one = (title: string, items: Item[]): Gift[] => [{ title, items }]
const ALL = 'Everything comes in one object. Take out what you need.'

export const KINDS = {
  step: {
    title: 'execute of a step', about: `${ALL} A tool is different: it gets its input first, and the rest second.`,
    gifts: one('What it gets', [
      inputData, getInitData, getStepResult,
      item('suspend', 'Stops here and waits for somebody, for a minute or for days. What you give it says what you are waiting for.', "return suspend({ question: 'With cheese?' })"),
      item('resumeData', 'The answer that came after suspend(). The first time there is none. The step needs a resumeSchema.', 'if (!resumeData) return'),
      item('suspendData', 'What you gave to suspend() before the wait. The step needs a suspendSchema.', 'const asked = suspendData?.question'),
      stepContext, runId,
      item('workflowId', 'The id of the workflow that this step runs in.', 'const stamp = `${workflowId}-${runId}`'),
      item('retryCount', 'How often this step has been tried again. The first time it is 0.', 'if (retryCount > 0) console.log(\'once more\')'),
      state,
      item('setState', 'Writes the notes that all steps of this run share. Give it all of them, old and new. It needs await.', 'await setState({ ...state, plates: 2 })'),
      item('bail', 'Ends the whole workflow here with this result. That is a good ending, not an error.', "return bail({ note: 'Sold out' })"),
      mastra,
      item('writer', 'Sends news to whoever is watching, while the step is still busy.', "await writer.write({ news: 'Half done' })"),
      item('abortSignal', 'Tells you that the run was cancelled. Look at it during slow work.', 'if (abortSignal.aborted) return'),
    ]),
  },
  tool: {
    title: 'execute of a tool', about: 'It gets two things, with a comma between them. A step is different: there, everything comes in one object.',
    gifts: [
      { title: 'First, what the model filled in', items: [], isInput: true },
      {
        title: 'Second, what comes from your side',
        items: [
          maybeContext,
          item('suspend', 'Stops here and waits for a person. What you give it says what you are waiting for.', "await suspend?.({ question: 'Is that all right?' })"),
          item('resumeData', 'The answer that came after suspend(). The first time there is none. The tool needs a resumeSchema.', 'if (!resumeData) return'),
          item('agent', 'The conversation that this call belongs to, with its threadId and its toolCallId. Missing when no agent called.', 'const thread = agent?.threadId'),
          item('mastra', 'The whole diner: other agents, workflows and the storage.', "const waiter = mastra?.getAgent('waiter')"),
          item('writer', 'Sends news to whoever is watching, while the tool is still busy.', "await writer?.write({ news: 'Half done' })"),
          item('abortSignal', 'Tells you that the call was cancelled. Look at it during slow work.', 'if (abortSignal?.aborted) return'),
        ],
      },
    ],
  },
  option: {
    title: 'agent option as a function', about: 'Mastra calls it again for every visit, so each guest can get something else. Return the value for this visit.',
    gifts: one('What it gets', [
      { ...stepContext, example: "return requestContext.get('table')" },
      { ...mastra, example: "const waiter = mastra?.getAgent('waiter')" },
    ]),
  },
  map: { title: 'map() between two steps', about: `${ALL} What you return is the inputData of the next step.`, gifts: one('What it gets', everyStep) },
  condition: { title: 'condition of a branch', about: `${ALL} Return true to take this branch.`, gifts: one('What it gets', everyStep) },
  loop: {
    title: 'condition of a loop', about: `${ALL} Return true or false. It is asked after every round.`,
    gifts: one('What it gets', [{ ...inputData, what: 'What the last round returned.' }, item('iterationCount', 'How many rounds there have been.', 'return iterationCount >= 3'), ...everyStep.slice(1)]),
  },
  input: {
    title: 'processor before the model', about: `${ALL} Return the messages that the model may read.`,
    gifts: one('What it gets', [
      messages, abort, maybeContext,
      item('systemMessages', 'The instructions that go along with the messages.', 'const first = systemMessages[0]'),
      item('messageList', 'The same conversation with more tools on it, for example to tell old messages from new ones.', 'const fresh = messageList.get.input.db()'),
      notes, retries,
    ]),
  },
  output: {
    title: 'processor after the model', about: `${ALL} Return the messages that may go out.`,
    gifts: one('What it gets', [
      messages, item('result', 'The whole answer: its text, the tokens it used and all its steps.', 'const answer = result.text'),
      { ...abort, what: 'Stops the answer. Give the reason.' }, maybeContext, notes, retries,
    ]),
  },
  score: { title: 'part of a scorer', about: ALL, gifts: one('What it gets', [run, results]) },
  reason: { title: 'reason of a scorer', about: `${ALL} Return a sentence that explains the score.`, gifts: one('What it gets', [run, results, item('score', 'The number that generateScore returned.', 'return `The score is ${score}`')]) },
  approval: {
    title: 'question before a tool runs', about: `${ALL} Return true to ask a person first.`,
    gifts: one('What it gets', [
      item('toolName', 'The tool that the model wants to use.', "return toolName === 'order-more'"),
      item('args', 'What the model filled in for that tool.', 'const amount = args.amount'),
      { ...maybeContext, what: 'Facts about this visit. Here it is a plain object, so there is no get().', example: 'const table = requestContext?.table' },
    ]),
  },
  filter: {
    title: 'message filter', about: `${ALL} Return the messages that the other agent may read.`,
    gifts: one('What it gets', [
      messages,
      item('prompt', 'The task that goes to the other agent.', 'const isLong = prompt.length > 500'),
      item('primitiveId', 'The id of the agent that gets the task.', "const isBolt = primitiveId === 'bolt'"),
      item('iteration', 'Which round of the conversation this is. The first one is 1.', 'const isFirst = iteration === 1'),
    ]),
  },
  check: {
    title: 'check', about: `${ALL} Return true if everything is as you want it.`,
    gifts: one('What it gets', [
      item('served', 'The dishes that reached the guest.', "return served.includes('soup')"),
      item('work', 'Everything the equipment did, in order.', "return work.includes('chop')"),
      item('plates', 'How many plates reached the guest.', 'return plates === 1'),
      item('reply', 'What the robot said.', "return reply?.includes('sorry')"),
      item('happy', 'Whether the guest left happy.', 'return happy'),
      item('steps', 'How each step of the workflow ended.', 'return steps.length === 3'),
      item('error', 'What went wrong, if something did.', 'return !error'),
    ]),
  },
} satisfies Record<string, Kind>
export type KindName = keyof typeof KINDS
