import { ROBOTS, shuffle, type Lane, type MakeGame } from '../engine.ts'

const NAMES = ['Ana', 'Omar', 'Lena', 'Ravi', 'Mei', 'Tom', 'Fatima', 'Jan', 'Zoe', 'Ali']
const NEEDS = ['nuts', 'milk', 'egg', 'gluten']
const JOBS = ['Soup chef', 'Cake chef', 'Grill chef', 'Pasta chef', 'Salad chef', 'Pancake chef']
const TASTERS = 4
type Side = 0 | 1
const LETTER = ['A', 'B'] as const
/** star: who cooks best. flaw: the star poisons the guest with an allergy. rare: when that guest comes. */
type Guest = { star: Side; flaw: boolean; rare: number; food: string; names: string[]; scores: [number[], number[]] }

const average = (list: number[]) => (list.reduce((a, b) => a + b, 0) / list.length).toFixed(1)

export const game: MakeGame = (k) => {
  const jobs = shuffle(JOBS, k.random)
  let n = 0
  return {
    patience: 21_000,
    guest() {
      const guest: Guest = {
        star: k.random() < 0.5 ? 0 : 1, flaw: n % 3 !== 1, rare: Math.floor(k.random() * TASTERS),
        food: NEEDS[Math.floor(k.random() * NEEDS.length)]!, names: shuffle(NAMES, k.random).slice(0, TASTERS), scores: [[], []],
      }
      return { guest, name: jobs[n++ % jobs.length]!, says: 'Chef A or chef B?' }
    },
    buttons({ guest, busy }: Lane<Guest>) {
      const left = TASTERS - guest.scores[0].length
      const hire = (side: Side) => ({ label: `Hire ${LETTER[side]}${guest.scores[side].length ? `, average ${average(guest.scores[side])}` : ''}`, off: busy })
      return [{ label: left ? `Next taster, ${left} to go` : 'Everyone has tasted', main: true, off: busy || !left }, hire(0), hire(1)]
    },
    press(lane: Lane<Guest>, button) {
      const { guest, index } = lane, robot = ROBOTS[index]
      const turn = guest.scores[0].length, name = guest.names[turn]!
      const danger = (at: number) => guest.flaw && at === guest.rare
      if (button === 0) return k.work(lane, 'cook', 850, () => {
        for (const side of [0, 1] as const) guest.scores[side].push(side === guest.star ? 9 + Math.floor(k.random() * 2) : 7 + Math.floor(k.random() * 2))
        const [a, b] = guest.scores.map((s) => s.at(-1)!)
        const allergic = turn === guest.rare
        const text = danger(turn) ? `${name} can't have ${guest.food}. ${LETTER[guest.star]} served ${guest.food}!` : `${name}${allergic ? `, no ${guest.food}` : ''}: A ${a}, B ${b}.`
        k.emit({ type: 'say', robot: index, who: 'guest', text })
        if (danger(turn)) { k.emit({ type: 'mood', robot: index, who: 'guest', mood: 'sad' }); k.note(`At ${robot}'s table: ${text}`) }
      }, { kind: danger(turn) ? 'bad' : 'ok', show: { guest: name, needs: turn === guest.rare ? `no ${guest.food}` : 'nothing special', problem: danger(turn) ? 'unsafe' : undefined } })
      const hired = (button - 1) as Side, right = guest.flaw ? hired !== guest.star : hired === guest.star
      k.work(lane, 'hire', 500, () => {
        if (right) return k.paid(lane, 14)
        k.bad(8)
        k.emit({ type: 'mood', robot: index, who: 'guest', mood: 'confused' })
        k.note(guest.flaw ? `${robot} hired chef ${LETTER[hired]}, who serves ${guest.food} to people who can't have it. The average didn't mention that.` : `${robot} sent the better cook home. Both were safe.`)
        k.paid(lane, 0)
      }, { kind: right ? 'ok' : 'bad', show: { chef: LETTER[hired] } })
    },
  }
}
