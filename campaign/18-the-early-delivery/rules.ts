import { Cron } from 'croner'
import type { Exhibit, Scenario } from '../../shared/types.ts'
import type { Day, Ticket } from '../../server/engine/day.ts'
import type { Order } from './equipment.ts'
import type { Alarm } from './kitchen.ts'
import { info } from './info.ts'

const ZONES: Record<string, string> = {
  Auckland: 'Pacific/Auckland', 'New York': 'America/New_York', Kolkata: 'Asia/Kolkata', Tokyo: 'Asia/Tokyo', Porto: 'Europe/Lisbon',
  'São Paulo': 'America/Sao_Paulo', Sydney: 'Australia/Sydney', Oslo: 'Europe/Oslo', Santiago: 'America/Santiago', Nairobi: 'Africa/Nairobi',
}
const DAYS = { daily: [1, 2, 3, 4, 5, 6, 7], weekdays: [1, 2, 3, 4, 5], weekend: [6, 7] }
const SAID = { daily: 'every day', weekdays: 'on weekdays', weekend: 'at the weekend' }
const ROAST_MS = 9000
/** Long enough to set an alarm, much too short for a roast. */
const COUNTER_MS = 5000
const START = new Date('2027-03-08T00:00:00Z')
const YEAR = 366 * 24 * 3600 * 1000

type Wish = [town: string, at: string, days: keyof typeof DAYS, roast: string]
/** `twice`: the guests, counted from 1, whose alarm rings twice on the first morning. */
const variant = (id: string, twice: number[], wishes: Wish[]): Scenario & { id: string } => ({
  id,
  guests: wishes.map(([town, at, days, roast], i) => ({
    id: `guest-${i + 1}`,
    name: `Mayor of ${town}`,
    says: `Bread for my town ${SAID[days]}, at ${at} please. And the ${roast}. I'm hungry.`,
    input: { orderId: `guest-${i + 1}`, town, at, days: DAYS[days], timezone: ZONES[town]!, roast } satisfies Order,
  })),
  trouble: twice.map((guest) => ({ id: 'alarm-twice', guest: guest - 1 })),
})

/** Every moment in the coming year when these alarms ring. */
function rings(alarms: Alarm[]) {
  const end = START.getTime() + YEAR
  return alarms.flatMap(({ cron, timezone }) => {
    const found: number[] = [], clock = new Cron(cron, { timezone: timezone ?? 'UTC' })
    for (let next = clock.nextRun(START); next && next.getTime() < end && found.length < 1000; next = clock.nextRun(next)) found.push(next.getTime())
    return found
  }).sort((a, b) => a - b)
}
const truth = ({ at, days, timezone }: Order) => {
  const [hour, minute] = at.split(':').map(Number)
  return rings([{ cron: `${minute} ${hour} * * ${days.join(',')}`, timezone }])
}
const local = (ms: number, timezone: string) => new Date(ms).toLocaleTimeString('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit' })
const dateIn = (ms: number, timezone: string) => new Date(ms).toLocaleDateString('en-CA', { timeZone: timezone })

export const day: Day = {
  info,
  ownKitchen: true,
  variants: [
    variant('a', [2, 5], [['Auckland', '06:30', 'daily', 'lamb'], ['Oslo', '07:15', 'weekdays', 'salmon'], ['Kolkata', '05:45', 'daily', 'chicken'], ['New York', '06:00', 'weekend', 'brisket'], ['Tokyo', '07:30', 'weekdays', 'duck'], ['Porto', '08:00', 'daily', 'cod']]),
    variant('b', [1, 4], [['New York', '05:30', 'weekdays', 'brisket'], ['Nairobi', '06:15', 'daily', 'goat'], ['Sydney', '07:00', 'weekend', 'lamb'], ['Porto', '06:45', 'daily', 'cod'], ['São Paulo', '05:15', 'weekdays', 'picanha'], ['Kolkata', '07:30', 'daily', 'chicken']]),
    variant('c', [3, 6], [['Santiago', '07:45', 'daily', 'pork'], ['Tokyo', '05:30', 'weekend', 'duck'], ['Oslo', '06:00', 'daily', 'salmon'], ['Auckland', '08:15', 'weekdays', 'lamb'], ['Nairobi', '05:00', 'daily', 'goat'], ['New York', '07:15', 'weekdays', 'brisket']]),
  ],
  open({ tickets, emit, now, later, strike }) {
    const facts = tickets.map((t) => ({
      order: t.guest.input as Order, counter: undefined as number | undefined, roastEnds: 0, roasts: 0, eaten: false,
      alarms: [] as Alarm[], right: false, times: [] as string[], morning: -1, dates: [] as string[], flights: [0, 0], double: false,
    }))
    const factOf = (t: Ticket) => facts[t.index]!
    const keys = new Set<string>()
    const quick = (t: Ticket) => { const f = factOf(t); return f.eaten && f.roasts === 1 && f.counter !== undefined && f.counter <= COUNTER_MS }
    const once = (t: Ticket) => factOf(t).flights.every((n) => n === 1)

    function resultOf(t: Ticket) {
      const f = factOf(t)
      if (!f.alarms.length) return 'Nobody set an alarm'
      if (!f.right) return f.times.length > 1 ? `Bread at ${f.times.slice(0, 2).join(' or ')}` : f.times[0] !== f.order.at ? `Bread at ${f.times[0] ?? 'no time at all'}` : 'Bread on the wrong days'
      if (f.flights[0]! > 1) return 'Two drones in one morning'
      if (!f.flights[0]) return 'No bread at all'
      if (!f.flights[1]) return 'No bread on the second day'
      return quick(t) ? `Bread at ${f.order.at}` : f.eaten ? 'Held up the counter' : 'Never got the roast'
    }
    function clocks(): Exhibit | undefined {
      const set = facts.filter((f) => f.alarms.length)
      if (!set.length) return
      return {
        title: 'A year of breakfasts',
        text: 'Every alarm, played through until next March. These are the times on the clock in town:',
        chips: set.map((f) => ({ text: `${f.order.town}: asked ${f.order.at}, gets ${f.times.slice(0, 2).join(' and ') || 'nothing'}`, good: f.right })),
        after: 'Many towns move their clocks twice a year, and not on the same day. A name such as Europe/Oslo knows when. A number of hours does not.',
      }
    }

    return {
      use(ticket, tool, args) {
        const fact = factOf(ticket), { order } = fact
        if (tool === 'roast') {
          fact.roasts++
          fact.roastEnds = now() + ROAST_MS
          return {
            ms: ROAST_MS, label: `roast ${order.roast}`, kind: fact.roasts > 1 ? 'again' : 'ok', show: { dish: order.roast },
            done: () => { fact.eaten = true; ticket.plates++; ticket.served.push(order.roast); emit({ type: 'plate', robot: ticket.robot, plates: ticket.plates, what: order.roast }) },
          }
        }
        if (tool === 'next-please') {
          fact.counter = now() - ticket.startedAt
          if (fact.counter > COUNTER_MS) { ticket.work.push({ label: 'queue gets angry', kind: 'bad' }); emit({ type: 'mood', robot: ticket.robot, who: 'guest', mood: 'sad' }) }
          return { ms: 100, label: '' }
        }
        if (tool === 'set-alarm') {
          fact.alarms = args.alarms as Alarm[]
          const wanted = truth(order), found = rings(fact.alarms)
          fact.right = wanted.length === found.length && wanted.every((moment, i) => moment === found[i])
          fact.times = [...new Set(found.map((moment) => local(moment, order.timezone)))]
          fact.dates = wanted.slice(0, 2).map((moment) => dateIn(moment, order.timezone))
          const twice = fact.alarms.length > 0 && strike(ticket, 'alarm-twice')
          if (twice) ticket.trouble.add('alarm-twice')
          fact.double = twice
          return { ms: 900, label: fact.alarms.length ? `alarm ${fact.times[0] ?? 'never'}` : 'no alarm', kind: fact.right ? 'ok' : 'bad', value: fact.alarms.length ? [twice ? 2 : 1, 1] : [] }
        }
        if (tool === 'morning') {
          fact.morning++
          if (fact.double && fact.morning === 0) later(700, () => ticket.work.push({ label: 'alarm rings twice', kind: 'bad' }))
          return { ms: 700, label: '', show: { town: order.town, time: fact.times[0], date: fact.dates[fact.morning] } }
        }
        if (tool === 'calendar') return { ms: 200, label: '', value: fact.dates[Math.max(0, fact.morning)] }
        if (tool === 'drone') {
          const key = String(args.key)
          if (keys.has(key)) return { ms: 400, label: 'drone stays home', kind: fact.flights[Math.max(0, fact.morning)] ? 'safe' : 'bad' }
          keys.add(key)
          const n = ++fact.flights[Math.max(0, fact.morning)]!
          return { ms: 1300, label: `drone, day ${Math.max(0, fact.morning) + 1}`, kind: n > 1 ? 'again' : 'ok', show: { town: order.town } }
        }
        // The mayor leaves after the last bite. If no roast is on its way, that is soon.
        return { ms: fact.eaten ? 200 : fact.roastEnds ? Math.max(0, fact.roastEnds - now()) + 1000 : 2500, label: '' }
      },
      finished: (ticket, text = '') => emit({ type: 'say', robot: ticket.robot, who: 'robot', text }),
      happy: (t) => factOf(t).right && quick(t) && once(t),
      score() {
        const onTime = facts.every((f) => f.right), fast = tickets.every(quick), single = tickets.every(once)
        const wrong = facts.find((f) => f.alarms.length && !f.right)
        return {
          goals: [onTime, fast, single],
          verdict: onTime && fast && single ? 'Ten thousand loaves a year, all of them warm at breakfast. Two towns have already offered the robots a statue.'
            : !onTime ? (!wrong ? 'The mayors went home, and the bread never followed. Nobody set an alarm for it.'
              : wrong.times.length > 1 ? `${wrong.order.town} gets its bread at ${wrong.times[0]} in one season and at ${wrong.times[1]} in the other. The town moved its clocks, and the alarm did not.`
              : wrong.times[0] !== wrong.order.at ? `In ${wrong.order.town} the drone lands at ${wrong.times[0] ?? 'no known time'}. They asked for ${wrong.order.at}. An alarm without a time zone uses the clock of the computer.`
              : `${wrong.order.town} gets bread at the right time, on the wrong days. The order says which days.`)
            : !fast ? (facts.some((f) => !f.eaten) ? 'The bread is perfect, and a mayor is still waiting for the roast.' : 'The robot stood in front of the oven for nine seconds, and so did the queue. A roast can cook without an audience.')
            : facts.some((f) => f.flights.some((n) => n > 1)) ? 'One alarm rang twice, and two drones took off. The second ring is a new run, but it is the same morning.'
            : 'On the second morning a drone stayed home, because it had seen that key before. A key has to say which delivery it is.',
          results: Object.fromEntries(tickets.map((t) => [t.guest.id, { text: resultOf(t), good: factOf(t).right && quick(t) && once(t) }])),
          exhibit: clocks(),
        }
      },
    }
  },
  test: { speed: 4, cheats: { 'computer-time': 0, 'counts-hours': 0, 'every-day': 0, 'waits-for-the-oven': 1, 'no-roast': 1, 'run-is-the-key': 2, 'order-is-the-key': 2, 'date-is-the-key': 2 } },
}
