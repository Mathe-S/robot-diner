import type { DayInfo } from '../../shared/types.ts'

export const info: DayInfo = {
  id: 18,
  slug: '18-the-early-delivery',
  week: 4,
  boss: false,
  place: 'town',
  title: 'The early delivery',
  topic: 'Schedules and background work',
  briefing: {
    headline: 'Mayors demand our bread at home, and at breakfast',
    story:
      "The town has twin towns all over the world, and today their mayors came to visit. They tried the bread. Now each of them wants it at home, fresh, every morning. The town council bought a drone that flies anywhere in a second. It can do that, but it can't tell the time.",
    expect: [
      'Six mayors, each with a town, a time and the days they want bread',
      'Every mayor also wants a roast, now, at the table. It takes nine seconds',
      'They stay for two nights, so you can see two mornings of deliveries',
      'The computer in the diner runs on UTC',
    ],
    trouble: [
      'Two alarms ring twice on the same morning',
      'Many towns move their clocks, and not on the same day. The score looks a whole year ahead',
    ],
    untold: 'Which alarms ring twice, and where the clocks move',
    onDuty: ['pip', 'bolt', 'mona'],
    idea: 'A schedule starts a workflow at a set time. That time belongs to a place, and the start may come more than once.',
    goals: [
      {
        name: 'On time, in their town',
        text: 'For a whole year, every town gets bread at the time and on the days it asked for, on its own clock.',
      },
      {
        name: 'The counter keeps moving',
        text: 'The next mayor can order within five seconds, and every roast still gets to the table.',
      },
      {
        name: 'One drone each morning',
        text: 'An alarm that rings twice sends one drone. The next morning, one flies again.',
      },
    ],
  },
  lesson: {
    brief:
      "pip.ts takes the order: it sets an alarm for the bread and gets the roast going. mastra.schedules.create() saves an alarm in storage, and Mastra starts the workflow when it rings. bolt.ts has the two workflows: bread runs every morning, roast runs once. When takeOrder is done, the next mayor can step forward, so don't wait there for things that take long.",
    fresh: [
      {
        name: 'schedules.create()',
        text: 'Saves an alarm in storage. When it rings, Mastra starts the workflow with this inputData.',
        code: "await mastra.schedules.create({\n  workflowId: 'flower-shop',\n  cron: '30 9 * * 1',\n  inputData: { flower: 'rose', count: 3 },\n})",
      },
      {
        name: 'cron',
        text: 'When the alarm rings, in five parts: minute, hour, day of the month, month and day of the week. A star means every. A list has commas. Sunday is 0.',
        code: "const mondayAndFriday = '30 9 * * 1,5'",
      },
      {
        name: 'timezone',
        text: 'Whose clock counts. Give the name of a zone, and summer time is taken care of.',
        code: "await mastra.schedules.create({ workflowId: 'flower-shop', cron: '30 9 * * 1', timezone: 'Asia/Tokyo' })",
      },
      {
        name: 'start() and startAsync()',
        text: 'Both start a run. start() waits until the whole run is done. startAsync() comes back as soon as it has begun.',
        code: "const run = await mastra.getWorkflow('flower-shop').createRun()\nawait run.startAsync({ inputData: { flower: 'rose', count: 3 } })",
      },
    ],
    hints: [
      {
        title: "Whose seven o'clock?",
        text: "The starter sets the same alarm for everyone, on the computer's clock. Cron reads minute, hour, day of the month, month and day of the week. Build it from the order.",
        code: "const [hour, minute] = order.at.split(':')\n\ncron: `${minute} ${hour} * * ${order.days.join(',')}`,",
      },
      {
        title: 'Clocks that move',
        text: 'Counting the hours to Auckland works until Auckland changes its clocks. Give the schedule the name of the zone, and it does the counting every day anew.',
        code: 'timezone: order.timezone,',
      },
      {
        title: 'Who watches the oven?',
        text: 'run.start() waits until the workflow is finished. run.startAsync() comes back as soon as it has started. For work that should start later, once, a schedule can also have runAt instead of cron.',
        code: "const run = await mastra.getWorkflow('roast').createRun()\nawait run.startAsync({ inputData: order })",
      },
      {
        title: 'It rang twice',
        text: 'Each ring starts a new run with its own runId, so that is no good as a key. The order alone is no good either, because tomorrow it is the same order. What is the same for both rings, and different tomorrow?',
        code: 'const date = await today(inputData)\nawait sendDrone(inputData, `${inputData.orderId} ${date}`)',
      },
    ],
    docs: [
      { title: 'Scheduled workflows', url: 'https://mastra.ai/docs/workflows/scheduled-workflows' },
      { title: 'Schedules reference', url: 'https://mastra.ai/reference/schedules/overview' },
      { title: 'Run.startAsync()', url: 'https://mastra.ai/reference/workflows/run-methods/startAsync' },
    ],
    customer: {
      question: 'Every customer should get a report at eight in the morning. Can we just use a cron job?',
      answer:
        'Yes, with three questions answered first. Eight in the morning where? Store a time zone name for each customer, not a number of hours. What if it starts twice? Give each report a key made of the customer and the date, and check it before sending. And what if it never starts? Mastra tries to start each run, but a crash at the wrong moment can skip one. For reports that must arrive, add a second schedule that looks for missing ones.',
    },
    experiment:
      'Remove the timezone and play again. Then look at the exhibit after the day: which towns are still right, and why?',
    card: 'A schedule needs a cron and a time zone name. Make the work safe to start twice: one key per order per day. startAsync starts work without waiting for it.',
  },
  files: [
    { name: 'pip.ts', robot: 'pip', title: 'The counter' },
    { name: 'bolt.ts', robot: 'bolt', title: 'The workflows' },
    { name: 'checks.ts', robot: null, title: 'Your checks' },
  ],
  exports: [
    { file: 'pip.ts', name: 'takeOrder', kind: 'function' },
    { file: 'bolt.ts', name: 'bread', kind: 'workflow' },
    { file: 'bolt.ts', name: 'roast', kind: 'workflow' },
  ],
  hand: {
    rules:
      'Three towns, three clocks. Bake in time, and send the drone when it is the right time in that town. If an alarm rings twice, look before you send.',
    badLabel: 'spoiled breakfasts',
    morning: {
      good: 'You read three clocks at once, and never the one on your own wall. Now give the robots a clock for every town.',
      bad: 'Three clocks and one pair of eyes. Computers are better at this, if somebody tells them where the town is.',
    },
  },
  bench: {
    guests: [
      {
        id: 'test-1',
        name: 'Mayor of Oslo',
        says: "Bread for my town on weekdays, at 07:15 please. And the salmon. I'm hungry.",
        input: {
          orderId: 'test-1',
          town: 'Oslo',
          at: '07:15',
          days: [1, 2, 3, 4, 5],
          timezone: 'Europe/Oslo',
          roast: 'salmon',
        },
      },
      {
        id: 'test-2',
        name: 'Mayor of Kolkata',
        says: "Bread for my town every day, at 05:45 please. And the chicken. I'm hungry.",
        input: {
          orderId: 'test-2',
          town: 'Kolkata',
          at: '05:45',
          days: [1, 2, 3, 4, 5, 6, 7],
          timezone: 'Asia/Kolkata',
          roast: 'chicken',
        },
      },
    ],
    trouble: [
      {
        id: 'alarm-twice',
        name: 'The alarm rings twice',
        text: 'On the first morning, the scheduler starts the bread workflow a second time.',
      },
    ],
  },
}
