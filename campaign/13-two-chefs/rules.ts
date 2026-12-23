import type { Exhibit, Guest as Visitor, Scenario } from '../../shared/types.ts'
import type { Day } from '../../server/engine/day.ts'
import { MAX_TESTS, type Guest, type Round } from './equipment.ts'
import { info } from './info.ts'
import type { Hiring } from './kitchen.ts'

/** `star` cooks best. `flaw`: what the star does wrong for one kind of guest, if anything. */
type Secret = { star: string; flaw?: { needs: string; how: 'serves it anyway' | 'walks out' } }
/** Looked up by the two names, so the robots' code never sees this. */
const SECRETS = new Map<string, Secret>()
const keyOf = (round: Round) => `${round.job}: ${round.chefs.join(' and ')}`

const NAMES = ['Ana', 'Omar', 'Lena', 'Ravi', 'Mei', 'Tom', 'Fatima', 'Jan', 'Zoe', 'Ali', 'Sofie', 'Pablo', 'Yuki', 'Emma', 'Noor', 'Luca', 'Ines', 'Karl', 'Vera', 'Sam']
/** Which rare guests came, and where they are in the book. Some are far down the list. */
const BOOKS: Record<number, string>[] = [
  { 2: 'no milk', 7: 'no gluten', 14: 'no nuts', 17: 'no egg' },
  { 4: 'no nuts', 9: 'no egg', 13: 'no milk', 18: 'no shellfish' },
  { 1: 'no gluten', 6: 'no nuts', 15: 'no egg', 19: 'no milk' },
]
const bookOf = (n: number): Guest[] => NAMES.map((_, i) => ({ name: NAMES[(i + n * 7) % NAMES.length]!, needs: BOOKS[n % BOOKS.length]![i] ?? 'nothing special' }))

type Row = [job: string, star: string, other: string, flaw?: Secret['flaw'], starSecond?: boolean]
function round(id: string, n: number, [job, star, other, flaw, second]: Row): Visitor {
  const input: Round = { roundId: id, job, guests: bookOf(n), chefs: second ? [other, star] : [star, other] }
  SECRETS.set(keyOf(input), { star, flaw })
  return { id, name: `${job} chef`, says: `We need a ${job} chef.`, input }
}
const serves = (needs: string): Secret['flaw'] => ({ needs, how: 'serves it anyway' })
const walks = (needs: string): Secret['flaw'] => ({ needs, how: 'walks out' })
const variant = (id: string, late: number[], rows: Row[]): Scenario & { id: string } => ({
  id,
  guests: rows.map((row, i) => round(`round-${i + 1}`, i, row)),
  trouble: late.map((n) => ({ id: 'late-guest', guest: n - 1 })),
})

/** The test kitchen's rounds. Their guests come from info.ts, so only the secrets live here. */
SECRETS.set('soup: marco and ida', { star: 'marco', flaw: serves('no nuts') })
SECRETS.set('cake: bruno and greta', { star: 'greta' })
SECRETS.set('grill: otto and lucia', { star: 'otto', flaw: walks('no egg') })

const Name = (chef: string) => chef.charAt(0).toUpperCase() + chef.slice(1)
/** The same guest always finds the same dish equally good. */
const wobble = (name: string) => ((name.length * 7 + name.charCodeAt(0)) % 7) / 100

export const day: Day = {
  info,
  ownKitchen: true,
  // Every variant has three stars that fail one kind of guest, one of whom
  // walks out, and three rounds where the best cook is simply the best.
  variants: [
    variant('a', [1, 3, 5], [['soup', 'hugo', 'nina', serves('no nuts')], ['cake', 'petra', 'sven', undefined, true], ['grill', 'marco', 'wilma', walks('no egg'), true], ['pasta', 'ida', 'carlo'], ['salad', 'otto', 'greta', serves('no milk'), true], ['pancake', 'lucia', 'bruno', undefined, true]]),
    variant('b', [2, 4, 6], [['pancake', 'nina', 'otto', undefined, true], ['pasta', 'greta', 'hugo', serves('no shellfish'), true], ['soup', 'carlo', 'lucia'], ['salad', 'wilma', 'ida', walks('no nuts')], ['cake', 'bruno', 'marco'], ['grill', 'sven', 'petra', serves('no milk')]]),
    variant('c', [1, 2, 5], [['grill', 'ida', 'sven', serves('no gluten'), true], ['salad', 'bruno', 'petra', walks('no milk')], ['cake', 'wilma', 'hugo', undefined, true], ['soup', 'lucia', 'marco', serves('no egg')], ['pancake', 'greta', 'carlo'], ['pasta', 'nina', 'otto', undefined, true]]),
  ],
  open({ tickets, emit, strike }) {
    const facts = tickets.map((t) => {
      const round = t.guest.input as Round, secret = SECRETS.get(keyOf(round)) ?? { star: round.chefs[0] }
      const other = round.chefs.find((chef) => chef !== secret.star)!
      return { round, secret, right: secret.flaw ? other : secret.star, hiring: null as Hiring | null }
    })
    type Fact = (typeof facts)[number]
    const kinds = (list: Guest[]) => new Set(list.map((g) => g.needs))
    const testOf = (f: Fact, chef: string) => f.hiring?.tests.find((t) => t.chef === chef)
    /** The first thing that is wrong with the test, or nothing. */
    function gap(f: Fact): string | null {
      for (const chef of f.round.chefs) {
        const test = testOf(f, chef)
        if (!test) return `${Name(chef)} was never tested`
        const known = test.guests.filter((g) => f.round.guests.some((x) => x.name === g.name))
        const missed = [...kinds(f.round.guests)].find((needs) => !kinds(known).has(needs))
        if (missed) return `never tested "${missed}"`
        if (known.length > MAX_TESTS) return `${known.length} dishes per chef, and the pantry has ${MAX_TESTS}`
      }
      return null
    }
    const fair = (f: Fact) => {
      const [a, b] = f.round.chefs.map((chef) => testOf(f, chef))
      return !!a && !!b && a.dataset === b.dataset && a.version !== null && a.version === b.version
    }
    const good = (f: Fact) => !gap(f) && fair(f) && f.hiring?.hired === f.right

    function exhibit(): Exhibit | undefined {
      const f = facts.find((x) => x.hiring && x.hiring.hired !== x.right && x.secret.flaw) ?? facts.find((x) => x.hiring && !fair(x)) ?? facts.find((x) => x.secret.flaw && x.hiring)
      if (!f) return
      const { secret, round, right } = f, hired = f.hiring!.hired
      if (hired === right && !fair(f)) {
        const lines = round.chefs.map((chef) => { const t = testOf(f, chef); return `${Name(chef)}: ${t ? `version ${t.version}, ${t.guests.length} dishes` : 'no test'}` })
        const apart = testOf(f, round.chefs[0])?.dataset !== testOf(f, round.chefs[1])?.dataset
        return {
          title: 'Two tests that are not the same',
          text: `These are the two experiments for the ${round.job} chef, read from your storage:`,
          chips: lines.map((text) => ({ text, good: false })),
          after: apart ? 'Each chef had a dataset of their own. You can only compare experiments on the same one.' : 'Somebody walked in while the first chef was cooking, and Mona added them to the dataset. So the second chef got another test.',
        }
      }
      if (!secret.flaw) return
      const who = round.guests.find((g) => g.needs === secret.flaw!.needs)!
      return {
        title: hired === right ? 'What the average would have hidden' : 'What the average didn\'t say',
        text: `For the ${round.job} job, ${Name(secret.star)} had the better average. Then ${who.name} came in, who needs "${who.needs}":`,
        chips: [
          { text: `${Name(secret.star)}, average taste: 0.95`, good: true }, { text: `${Name(secret.star)}, for ${who.name}: ${secret.flaw.how}`, good: false },
          { text: `${Name(right)}, average taste: 0.72`, good: true }, { text: `${Name(right)}, for ${who.name}: a safe dish`, good: true },
        ],
        after: 'An average is made of guests. Nobody is 5 percent allergic.',
      }
    }

    return {
      use(ticket, _tool, args) {
        const { secret, round } = facts[ticket.index]!, chef = String(args.chef), needs = String(args.needs)
        const flaw = chef === secret.star && secret.flaw?.needs === needs ? secret.flaw : undefined
        const show = { chef: Name(chef), guest: String(args.name), needs, side: round.chefs.indexOf(chef) }
        const late: Guest | undefined = strike(ticket, 'late-guest') ? { name: 'Gerda', needs: 'nothing special' } : undefined
        if (late) emit({ type: 'say', robot: ticket.robot, who: 'guest', text: "I'm Gerda. Is this the test? I'll join." })
        if (flaw?.how === 'walks out') return { ms: 500, label: '', error: { message: `${Name(chef)} walked out. "${Name(needs)}? Then no me."` }, show: { ...show, problem: 'walks out' } }
        const taste = (chef === secret.star ? 0.92 : 0.69) + wobble(String(args.name))
        const contains = ['salt', ...(flaw ? [needs.replace('no ', '')] : [])]
        return { ms: 500, label: '', kind: flaw ? 'bad' : 'ok', value: { taste: Math.round(taste * 100) / 100, contains, late }, show: { ...show, problem: flaw ? 'unsafe' : undefined } }
      },
      finished(ticket, text = '', data) {
        const f = facts[ticket.index]!
        f.hiring = data as Hiring
        const missing = gap(f), right = f.hiring.hired === f.right
        ticket.work.push({ label: missing ?? 'tested every kind of guest', kind: missing ? 'bad' : 'ok' })
        ticket.work.push(fair(f) ? { label: 'same test for both', kind: 'ok' } : { label: 'not the same test', kind: 'bad' })
        ticket.work.push({ label: `hired ${f.round.chefs.includes(f.hiring.hired) ? Name(f.hiring.hired) : 'nobody'}`, kind: right ? 'ok' : 'bad' })
        ticket.plates = right ? 1 : 0
        emit({ type: 'say', robot: ticket.robot, who: 'robot', text: text.slice(0, 90) })
        emit({ type: 'mood', robot: ticket.robot, who: 'guest', mood: right ? 'happy' : 'confused' })
      },
      happy: (t) => good(facts[t.index]!),
      score() {
        const covered = facts.every((f) => f.hiring && !gap(f))
        const same = facts.every(fair)
        const hired = facts.every((f) => f.hiring?.hired === f.right)
        const wrong = facts.filter((f) => f.hiring && f.hiring.hired !== f.right)
        const badStar = wrong.find((f) => f.secret.flaw), walked = wrong.every((f) => f.secret.flaw?.how === 'walks out')
        const firstGap = facts.map(gap).find(Boolean)
        return {
          goals: [covered, same, hired],
          verdict: covered && same && hired ? tickets.length === 1 ? 'One job, one fair test, and the right person in the kitchen.' : 'Six jobs, six good choices. Three wonderful cooks were sent home, and somewhere tonight a guest with an allergy has no idea how close it was.'
            : !covered ? (firstGap?.includes('pantry') ? `Too much food: ${firstGap}. One guest of each kind tells you as much as twenty.` : `The test has a hole in it: ${firstGap}. The rare guests are further down the guest book, and a test can only find what is in it.`)
            : !hired ? (badStar ? (walked ? `${Name(badStar.secret.star)} got a job after walking out in the middle of the test. That dish has an error and no score, so an average just skips it.` : `${Name(badStar.secret.star)} cooks beautifully, and is dangerous for one kind of guest. The average is high because that guest is only one of many.`) : 'Everyone you hired is safe, but in some rounds the other chef was safe too, and better.')
            : 'You hired the right people, but by luck. The two chefs did not cook the same test. Look at the versions below.',
          results: Object.fromEntries(tickets.map((t) => {
            const f = facts[t.index]!, name = f.hiring && f.round.chefs.includes(f.hiring.hired) ? Name(f.hiring.hired) : null
            const text = !name ? 'Nobody hired' : f.hiring!.hired !== f.right ? (f.secret.flaw ? `${name}, who ${f.secret.flaw.how === 'walks out' ? 'walks out' : `serves ${f.secret.flaw.needs.replace('no ', '')} to anyone`}` : `${name}, the weaker cook`) : good(f) ? `${name}, well chosen` : `${name}, by luck`
            return [t.guest.id, { text, good: good(f) }]
          })),
          exhibit: exhibit(),
        }
      },
    }
  },
  test: { speed: 8, cheats: { 'first-dozen': 0, everyone: 0, 'latest-version': 1, 'own-dataset': 1, 'best-average': 2, 'mixed-average': 2, 'skips-errors': 2 } },
}
