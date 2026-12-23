import { describe, expect, test } from 'vitest'
import { day } from '../campaign/01-lights-out/rules.ts'
import { benchScenario, runChecks } from '../server/engine/bench.ts'
import { startRun } from '../server/engine/run.ts'
import type { Live } from '../shared/types.ts'
import { folder } from './play.ts'

const guest = day.info.bench.guests[0]!

describe.concurrent('the test kitchen', () => {
  test('one guest, one power cut, and the kitchen recovers', async () => {
    const { recording, tickets } = await startRun({ day, scenario: benchScenario(guest, ['cut-serve']), variant: 'bench', mode: 'bench', dir: folder(day, 'answer'), speed: 6 }).done
    expect(tickets[0]!.plates).toBe(1)
    expect(recording.events.some(({ event }) => event.type === 'power' && event.state === 'off')).toBe(true)
    expect(recording.snapshots[0]!.steps).toContainEqual({ id: 'serve', status: 'running' })
    // The serve step ran twice: once until the dark, once after it.
    const serves = recording.spans.filter((s) => s.kind === 'step' && s.name === 'serve')
    expect(serves).toHaveLength(2)
    expect(serves[0]!.ms).toBeUndefined()
    expect(serves[1]!.output).toMatchObject({ dish: 'pancakes' })
    expect(recording.code['bolt.ts']).toContain('createWorkflow')
  })

  test('step by step waits before every piece of work, and time stands still', async () => {
    const waited: string[] = [], speeds: number[] = []
    const run = startRun({
      day, scenario: benchScenario(guest, []), variant: 'bench', mode: 'bench', dir: folder(day, 'answer'), speed: 6, stepping: true,
      onLive: (live: Live) => {
        if (!('waiting' in live) || !live.waiting) return
        waited.push(live.waiting.tool)
        speeds.push(live.speed)
        setTimeout(() => run.next(), 60)
      },
    })
    const { tickets } = await run.done
    expect(waited).toEqual(['chop', 'fry', 'serve'])
    expect(speeds).toEqual([0, 0, 0])
    expect(tickets[0]!.plates).toBe(1)
  })

  test('checks tell the starter and the answer apart', async () => {
    const [starter, answer] = await Promise.all([runChecks(day, folder(day, 'starter')), runChecks(day, folder(day, 'answer'))])
    expect(starter.map((r) => r.pass)).toEqual([true, false])
    expect(answer.map((r) => r.pass)).toEqual([true, true])
  })
})
