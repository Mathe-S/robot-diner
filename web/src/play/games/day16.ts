import { ROBOTS, shuffle, type Lane, type MakeGame } from '../engine.ts'

type Helper = 'grill' | 'oven' | 'ladder'
const HELPERS: Helper[] = ['grill', 'oven', 'ladder']
const BADGE: Record<Helper, string> = { grill: 'Bolt, grill', oven: 'Pip, oven', ladder: 'Cat, ladder' }
const NAME: Record<Helper, string> = { grill: 'Bolt', oven: 'Pip', ladder: 'The cat' }
export const JOBS: Record<string, Helper> = {
  ribs: 'grill', steaks: 'grill', burgers: 'grill', cake: 'oven', pie: 'oven', bread: 'oven', lanterns: 'ladder', balloons: 'ladder', flowers: 'ladder',
}
/** Some notes are for Mona. Others are useless if the crew never hears them. */
export const NOTES: { says: string; tell: boolean }[] = [
  { says: 'Psst. I told them I cooked it myself.', tell: false }, { says: 'No nuts in anything, please.', tell: true }, { says: "Psst. It's a surprise for Pip.", tell: false },
  { says: 'The table is next to the pond.', tell: true }, { says: "Psst. I can't pay before Friday.", tell: false }, { says: 'The cat may not use my chair.', tell: true },
]
type Guest = { jobs: string[]; done: string[]; fell: boolean; note: (typeof NOTES)[number] | null }

export const game: MakeGame = (k) => {
  const names = shuffle(Object.keys(JOBS), k.random), notes = shuffle(NOTES, k.random)
  let n = 0, noted = 0, made = 0, falls = 5
  // One grill, one oven and one ladder for three parties.
  const busy = (helper: Helper) => k.lanes().some((lane) => lane.gone <= 0 && lane.jobs.some((job) => job.tool === helper))
  return {
    patience: 22_000,
    guest() {
      const first = names[n % names.length]!
      const second = names.slice(n % names.length).concat(names).find((job) => JOBS[job] !== JOBS[first])!
      const note = ++n % 3 === 0 ? notes[noted++ % notes.length]! : null
      return { guest: { jobs: [first, second], done: [], fell: false, note } satisfies Guest, name: `Party ${n}`, says: note ? note.says : `I need ${first} and ${second}.` }
    },
    half() { falls = 3; k.note('The wind is getting up. More things will fall down now.') },
    buttons({ guest }: Lane<Guest>) {
      if (guest.note) return [{ label: 'Tell the crew' }, { label: 'Keep it to yourself' }]
      return [...HELPERS.map((helper) => ({ label: BADGE[helper], off: busy(helper) })), { label: 'All done', main: true }]
    },
    press(lane: Lane<Guest>, button) {
      const { guest } = lane
      if (guest.note) {
        const told = button === 0, right = told === guest.note.tell
        if (!right) { k.bad(5); k.note(told ? 'That was private. Now the cat knows, and the cat talks.' : 'The crew needed to know that. Now it finds out the hard way.') }
        guest.note = null
        return k.emit({ type: 'say', robot: lane.index, who: 'guest', text: `I need ${guest.jobs.join(' and ')}.` })
      }
      if (button === 3) {
        const missing = guest.jobs.filter((job) => !guest.done.includes(job))
        if (missing.length) { k.bad(6); k.note(`${ROBOTS[lane.index]} said "all done" without looking. There is no ${missing[0]}.`) }
        return k.paid(lane, missing.length ? 0 : 14)
      }
      const helper = HELPERS[button]!
      const job = guest.jobs.find((j) => JOBS[j] === helper)
      // Never twice at the same table. That would only be sad.
      const fails = job && !guest.fell && !guest.done.includes(job) && ++made % falls === 0
      const kind = !job ? 'bad' : guest.done.includes(job) ? 'again' : 'ok'
      k.also(lane, helper, 1700, () => {
        if (!job) { k.bad(4); return k.note(`${NAME[helper]} looked at the order and put the ${guest.jobs[0]} on the ${helper}. Nobody will talk about this.`) }
        if (kind === 'again') { k.bad(3); return k.note(`Now there are too many ${job}. ${NAME[helper]} did it twice.`) }
        if (fails) { guest.fell = true; k.emit({ type: 'mood', robot: lane.index, who: 'robot', mood: 'confused' }); return k.note(`The ${job} fell down. ${NAME[helper]} mentioned it very quietly.`) }
        guest.done.push(job)
        k.emit({ type: 'plate', robot: lane.index, plates: guest.done.length, what: job })
      })
    },
  }
}
