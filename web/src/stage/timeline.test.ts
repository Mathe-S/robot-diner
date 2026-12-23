import { describe, expect, it } from 'vitest'
import type { Timed } from '../../../shared/types.ts'
import { script, shows } from './dev/shows.ts'
import { createTimeline, running, stateAt } from './timeline.ts'

const end = (events: readonly Timed[]) => events.at(-1)!.at + 500

describe('the timeline', () => {
  it.each(Object.keys(shows))('gives the same scene when jumping and when playing: %s', (name) => {
    const events = shows[name]!
    const play = createTimeline()
    for (let t = 0; t <= end(events); t += 37) expect(play(events, t)).toEqual(stateAt(events, t))
  })

  it('is right after jumping back and forth', () => {
    const events = shows.cuts!
    const play = createTimeline()
    for (const t of [16_000, 5700, 5599, 5600, 12_000, 0, 9601, 4200, 99_999, 1]) expect(play(events, t)).toEqual(stateAt(events, t))
  })

  it('follows a list that grows', () => {
    const all = shows.rush!
    const live: Timed[] = []
    const play = createTimeline()
    for (const timed of all) {
      live.push(timed)
      expect(play(live, timed.at)).toEqual(stateAt(live, timed.at))
    }
  })

  it('never changes a state it gave away', () => {
    const events = shows.cuts!
    const before = stateAt(events, 5599)
    const copy = structuredClone(before)
    const play = createTimeline()
    const kept = play(events, 5599)
    play(events, 17_000)
    expect(kept).toEqual(copy)
  })

  it('ends all work when the power goes, once', () => {
    const events = shows.cuts!
    expect(stateAt(events, 5599).power.state).toBe('warn')
    expect(stateAt(events, 5599).stations.map((s) => running(s.tasks).length)).toEqual([1, 1, 1])
    const dark = stateAt(events, 5600)
    expect(dark.power).toEqual({ state: 'off', at: 5600, was: 'warn' })
    expect(dark.blackouts).toEqual([{ from: 5600, to: null }])
    for (const s of dark.stations) {
      expect(running(s.tasks)).toEqual([])
      expect(s.tasks.at(-1)!.end).toEqual({ at: 5600, how: 'cut' })
    }
    expect(stateAt(events, 9700).blackouts).toEqual([{ from: 5600, to: 9600 }])
  })

  it('keeps a plate that went out just before the dark', () => {
    const dark = stateAt(shows.cuts!, 6000).stations[0]
    expect(dark.guest!.plates).toHaveLength(1)
    expect(dark.guest!.plates[0]!.lands).toBeLessThan(5600)
  })

  it('counts extra plates and marks repeated and returned work', () => {
    const state = stateAt(shows.cuts!, 14_950)
    expect(state.stations[0].guest!.plates).toHaveLength(3)
    expect(state.stations[0].tasks.at(-1)!.kind).toBe('again')
    expect(state.stations[2].tasks.at(-1)!.show.returned).toBe(true)
  })

  it('brings a new dish when the count stays the same', () => {
    const plate = (at: number, what: string) => ({ at, event: { type: 'plate' as const, robot: 0, plates: 1, what } })
    const events: Timed[] = [{ at: 0, event: { type: 'seat', robot: 0, ticket: 'a', name: 'Omar', look: 1 } }, plate(100, 'curry'), plate(4000, 'satay')]
    expect(stateAt(events, 5000).stations[0].guest?.plates.map((p) => p.what)).toEqual(['satay'])
  })
  it('gives every pan its own burner and frees it again', () => {
    const early = running(stateAt(shows.rush!, 1600).stations[0].tasks)
    expect(early.map((task) => [task.tool, task.slot])).toEqual([['fry', 0], ['fry', 1], ['fry', 2], ['drinks', 0]])
    expect(running(stateAt(shows.rush!, 1460).stations[2].tasks).map((task) => task.slot)).toEqual([0, 1, 2, 3])
    expect(running(stateAt(shows.rush!, 3200).stations[0].tasks).filter((task) => task.tool === 'fry').map((task) => task.slot)).toEqual([0, 1, 2])
  })

  it('remembers why work failed', () => {
    expect(stateAt(shows.pantry!, 2600).stations[1].tasks[0]!.end).toEqual({ at: 2600, how: 'failed', why: 'Sold out: lobster.' })
  })

  it('keeps the guest on the way out while the next one arrives', () => {
    const s = stateAt(shows.calm!, 8850).stations[0]
    expect(s.guest!.look).toBe(3)
    expect(s.last).toMatchObject({ look: 0, left: { happy: true } })
  })

  it('counts one coin per happy guest, also when a coin is sent as well', () => {
    const events = script((s) => {
      s.seat(0, 0, 'eggs', 0); s.leave(1000, 0, true); s.add(1000, { type: 'coin', robot: 0 })
      s.seat(3000, 0, 'eggs', 1); s.leave(4000, 0, false); s.add(6000, { type: 'coin', robot: 1 })
    })
    expect(stateAt(events, 1000).coins).toBe(1)
    expect(stateAt(events, 5000).coins).toBe(1)
    expect(stateAt(events, 6000).coins).toBe(2)
  })

  it('moves tickets through the chef', () => {
    const state = stateAt(shows.chef!, 6000)
    expect(state.chef.queue.map((ticket) => ticket.robot)).toEqual([2])
    expect(state.chef.answer).toEqual({ robot: 1, yes: false, note: 'No raisins', at: 6000 })
    expect(state.stations.map((s) => s.asking)).toEqual([{ from: 2800, to: 5200 }, { from: 3100, to: 6000 }, { from: 3400, to: null }])
  })

  it('stops all work when the day is over', () => {
    const events = script((s) => { s.seat(0, 0, 'eggs', 0); s.use(100, 0, 'chop', 5000); s.add(900, { type: 'over', report: { broken: 'Stopped.' } }) })
    const state = stateAt(events, 900)
    expect(running(state.stations[0].tasks)).toEqual([])
    expect(state.over).toEqual({ at: 900, report: { broken: 'Stopped.' } })
  })
})
