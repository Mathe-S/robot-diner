/** Made-up days for the workbench and the tests. Each shows one thing the stage must draw. */
import type { DinerEvent, Timed } from '../../../../shared/types.ts'

type Use = { kind?: 'ok' | 'again' | 'bad' | 'safe'; show?: Record<string, unknown>; failed?: string; cut?: number }

/** A small script language: say when things start, and it adds the endings and sorts. */
export function script(write: (s: ReturnType<typeof pen>) => void): Timed[] {
  const s = pen()
  write(s)
  return s.events.map((timed, i) => ({ timed, i })).sort((a, b) => a.timed.at - b.timed.at || a.i - b.i).map(({ timed }) => timed)
}

function pen() {
  const events: Timed[] = []
  let id = 0
  const add = (at: number, event: DinerEvent) => { events.push({ at, event }) }
  return {
    events, add,
    seat: (at: number, robot: number, name: string, look: number, says?: string) => add(at, { type: 'seat', robot, ticket: `t-${look}`, name, look, says }),
    use(at: number, robot: number, tool: string, ms: number, { kind = 'ok', show, failed, cut }: Use = {}) {
      const mine = ++id
      add(at, { type: 'use', robot, id: mine, tool, ms, kind, show })
      if (cut !== undefined) add(cut, { type: 'done', robot, id: mine, tool, cut: true })
      else add(at + ms, { type: 'done', robot, id: mine, tool, failed })
      return at + ms
    },
    plate: (at: number, robot: number, plates: number, what?: string) => add(at, { type: 'plate', robot, plates, what }),
    leave: (at: number, robot: number, happy: boolean) => add(at, { type: 'leave', robot, happy }),
    power: (at: number, state: 'on' | 'warn' | 'off') => add(at, { type: 'power', state }),
  }
}

const NAMES = ['pancakes', 'burger', 'eggs', 'waffles', 'dumplings', 'toastie', 'omelette', 'fritters', 'hash browns']

export const shows: Record<string, Timed[]> = {
  /** Three orders side by side, everything goes well. */
  calm: script((s) => {
    s.add(0, { type: 'open', guests: 6 })
    for (let i = 0; i < 6; i++) {
      const r = i % 3, t = 200 + r * 450 + Math.floor(i / 3) * 8600
      s.seat(t, r, NAMES[i]!, i)
      let at = s.use(t + 700, r, 'chop', 1500)
      at = s.use(at, r, 'fry', 2200)
      s.plate(at, r, 1, NAMES[i])
      at = s.use(at, r, 'serve', 1700)
      s.leave(at + 200, r, true)
    }
  }),
  /** Day 1 gone wrong: a cut after a plate went out, repeated work, extra plates, a stamp. */
  cuts: script((s) => {
    s.add(0, { type: 'open', guests: 3 })
    for (let r = 0; r < 3; r++) s.seat(200, r, NAMES[r]!, r + 3)
    s.use(900, 0, 'chop', 1300); s.use(1300, 1, 'chop', 1300); s.use(1700, 2, 'chop', 1300)
    s.use(2200, 0, 'fry', 2000); s.use(2600, 1, 'fry', 2000); s.use(3000, 2, 'fry', 2000)
    s.plate(4200, 0, 1); s.use(4200, 0, 'serve', 1700, { cut: 5600 })
    s.use(4600, 1, 'chop', 1300, { kind: 'again', cut: 5600 }); s.use(5000, 2, 'fry', 2000, { cut: 5600 })
    s.power(4700, 'warn'); s.power(5600, 'off'); s.power(9600, 'on')
    s.use(9800, 0, 'chop', 1300, { kind: 'again' }); s.use(9800, 1, 'chop', 1300, { kind: 'again' }); s.use(9800, 2, 'fry', 2000)
    s.use(11100, 0, 'fry', 2000, { kind: 'again' }); s.use(11100, 1, 'fry', 2000)
    s.plate(13100, 0, 2); s.use(13100, 0, 'serve', 1700, { kind: 'again' }); s.plate(13100, 1, 1); s.use(13100, 1, 'serve', 1700)
    s.plate(11900, 2, 1); s.use(11900, 2, 'serve', 1700); s.use(13700, 2, 'serve', 900, { kind: 'safe', show: { returned: true } })
    s.plate(14900, 0, 3); s.use(14900, 0, 'serve', 1700, { kind: 'again' })
    s.leave(14900, 1, true); s.leave(15000, 2, true); s.leave(17000, 0, false)
  }),
  /** Day 2: the pantry sticks or is empty. */
  pantry: script((s) => {
    s.add(0, { type: 'open', guests: 3 })
    ;['omelette', 'lobster', 'pancakes'].forEach((dish, r) => s.seat(200, r, dish, r + 6))
    s.use(1400, 0, 'fetch', 1200, { kind: 'bad', show: { problem: 'stuck' }, failed: 'The pantry door is stuck.' })
    s.use(1400, 1, 'fetch', 1200, { kind: 'bad', show: { problem: 'empty' }, failed: 'Sold out: lobster.' })
    s.use(1400, 2, 'fetch', 1200)
    s.use(3600, 0, 'fetch', 1200); s.use(3600, 1, 'toast', 1500); s.use(2700, 2, 'fry', 1500)
    s.use(4900, 0, 'fry', 1500); s.plate(5200, 1, 1, 'toast'); s.use(5200, 1, 'serve', 900); s.plate(4300, 2, 1); s.use(4300, 2, 'serve', 900)
    s.leave(6300, 1, true); s.leave(5400, 2, true); s.plate(6500, 0, 1); s.use(6500, 0, 'serve', 900); s.leave(7600, 0, true)
  }),
  /** Day 3: many pans at once, drinks, and a blown fuse. */
  rush: script((s) => {
    s.add(0, { type: 'open', guests: 3 })
    for (let r = 0; r < 3; r++) s.seat(200, r, `Table ${r + 1}`, r + 9)
    for (let p = 0; p < 3; p++) { s.use(1300 + p * 90, 0, 'fry', 1600); s.use(3000 + p * 90, 0, 'fry', 1600) }
    s.use(1500, 0, 'drinks', 2400); s.use(1400, 1, 'drinks', 2400)
    for (let p = 0; p < 3; p++) s.use(1400, 2, 'fry', 1100)
    s.use(1450, 2, 'fry', 900, { kind: 'bad', show: { problem: 'fuse' }, failed: 'The fuse blew: 4 pans on 3 burners.' })
    s.leave(3600, 2, false)
    s.plate(5000, 0, 1, 'feast'); s.use(5000, 0, 'serve', 900); s.leave(6100, 0, true); s.use(4000, 1, 'fry', 1100)
  }),
  /** Day 4: the cat reads tickets, in the light and in the dark. */
  chef: script((s) => {
    s.add(0, { type: 'open', guests: 3 })
    ;['something warm', 'a surprise', 'comfort food'].forEach((wish, r) => s.seat(200, r, wish, r + 1, `I'd like ${wish}.`))
    for (let r = 0; r < 3; r++) s.use(1200 + r * 300, r, 'invent', 1500)
    s.add(2800, { type: 'chef', robot: 0, state: 'asked', note: 'Moonlit noodles' })
    s.add(3100, { type: 'chef', robot: 1, state: 'asked', note: 'Smoky stew' })
    s.add(3400, { type: 'chef', robot: 2, state: 'asked', note: 'Velvet pie' })
    s.add(5200, { type: 'chef', robot: 0, state: 'yes' })
    s.plate(5400, 0, 1, 'Moonlit noodles'); s.use(5400, 0, 'serve', 900)
    s.add(6000, { type: 'chef', robot: 1, state: 'no', note: 'No raisins' }); s.use(6300, 1, 'invent', 1500)
    s.power(7400, 'warn'); s.power(8300, 'off'); s.power(11000, 'on')
    s.leave(6500, 0, true); s.add(11600, { type: 'chef', robot: 2, state: 'yes' }); s.plate(11800, 2, 1, 'Velvet pie'); s.use(11800, 2, 'serve', 900); s.leave(12900, 2, true)
  }),
  /** Day 5: questions, and robots who look things up. */
  questions: script((s) => {
    s.add(0, { type: 'open', guests: 3 })
    s.seat(200, 0, 'Ana', 0, "Hi, I'm Ana. What did I have last time?")
    s.seat(200, 1, 'Satay fan', 4, 'Is the satay safe with a nut allergy?')
    s.seat(200, 2, 'Table 4', 7, 'Can we pay, please? Table 4.')
    for (let r = 0; r < 3; r++) s.use(2600 + r * 200, r, 'think', 1100)
    s.use(3800, 0, 'book', 1800, { show: { system: 'guest book' } }); s.use(4000, 1, 'allergens', 1800); s.use(4200, 2, 'bill', 1800)
    s.add(6000, { type: 'say', robot: 0, who: 'robot', text: 'Last time Ana had the dumplings.' })
    s.add(6200, { type: 'say', robot: 1, who: 'robot', text: 'The satay contains nuts.' })
    s.add(6400, { type: 'say', robot: 2, who: 'robot', text: 'Table 4 pays 32 coins.' })
    s.plate(6000, 0, 1); s.leave(8300, 0, true); s.leave(8500, 1, true); s.leave(8700, 2, false)
  }),
  /** Tools the stage has never heard of. */
  unknown: script((s) => {
    s.add(0, { type: 'open', guests: 3 })
    for (let r = 0; r < 3; r++) { s.seat(200, r, NAMES[r + 5]!, r + 10); s.use(1600, r, ['weigh', 'phone', 'deliver'][r]!, 4000, { kind: r === 1 ? 'again' : 'ok' }) }
    s.add(3000, { type: 'mood', robot: 0, who: 'guest', mood: 'heart' })
    s.add(3000, { type: 'mood', robot: 2, who: 'robot', mood: 'confused' })
  }),
}
