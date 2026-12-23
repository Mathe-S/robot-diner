/** The test kitchen: one guest, trouble of the player's choice, and the player's own checks. */
import { fork } from 'node:child_process'
import { availableParallelism, loadavg } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { CheckFacts, CheckResult, Guest, Scenario } from '../../shared/types.ts'
import type { FromChecks, ToChecks } from '../../kitchen/checks-main.ts'
import type { Day, Ticket } from './day.ts'
import { kitchenEnv, startRun } from './run.ts'

const CHECKS = fileURLToPath(new URL('../../kitchen/checks-main.ts', import.meta.url))
const AT_ONCE = 3
const CHECK_SPEED = 6
const CALM_SPEED = 2
/** Programs are waiting for a turn. Real work then takes longer, and at a high speed that costs a guest a lot of patience. */
const busy = () => loadavg()[0]! > availableParallelism()

export function benchScenario(guest: Guest, trouble: string[]): Scenario {
  return { guests: [guest], trouble: trouble.map((id) => ({ id, guest: 0 })) }
}

const factsOf = (ticket: Ticket, happy: boolean, broken?: string): CheckFacts => ({
  plates: ticket.plates, served: ticket.served, work: ticket.work.filter((w) => !w.cut).map((w) => w.label), steps: ticket.steps, happy, reply: ticket.reply, error: ticket.error ?? broken,
})

export async function runChecks(day: Day, dir: string, onResult: (result: CheckResult) => void = () => {}): Promise<CheckResult[]> {
  const child = fork(CHECKS, [join(dir, 'checks.ts')], { execArgv: ['--import', 'tsx'], env: kitchenEnv(), stdio: ['ignore', 'inherit', 'inherit', 'ipc'] })
  const waiting = new Map<number, (result: CheckResult) => void>()
  try {
    const checks = await new Promise<Extract<FromChecks, { type: 'list' }>['checks']>((resolve, reject) => {
      const slow = setTimeout(() => reject(new Error('checks.ts did not load within 15 seconds.')), 15_000)
      child.on('exit', () => { clearTimeout(slow); reject(new Error('checks.ts stopped by itself.')) })
      child.on('message', (message: FromChecks) => {
        clearTimeout(slow)
        if (message.type === 'broken') reject(new Error(message.message))
        else if (message.type === 'list') resolve(message.checks)
        else waiting.get(message.index)?.(message.result)
      })
    })
    const results: CheckResult[] = []
    let next = 0
    const worker = async () => {
      for (let index = next++; index < checks.length; index = next++) {
        let result = await one(index, checks[index]!, CHECK_SPEED)
        // Nobody should hear that good code is wrong because the computer had other things to do.
        if (!result.pass && busy()) result = await one(index, checks[index]!, CALM_SPEED)
        results[index] = result
        onResult(results[index]!)
      }
    }
    const one = async (index: number, { name, setup }: (typeof checks)[number], speed: number): Promise<CheckResult> => {
      const { guests, trouble } = day.info.bench
      const guest = setup.guest ? guests.find((g) => g.name === setup.guest || g.id === setup.guest) : guests[0]
      if (!guest) return { name, pass: false, message: `There is no test guest "${setup.guest}". You can use: ${guests.map((g) => g.name).join(', ')}.` }
      const unknown = setup.trouble?.find((id) => !trouble.some((t) => t.id === id))
      if (unknown) return { name, pass: false, message: `There is no trouble "${unknown}". You can use: ${trouble.map((t) => t.id).join(', ')}.` }
      const { recording, tickets } = await startRun({ day, scenario: benchScenario(guest, setup.trouble ?? []), variant: 'check', mode: 'bench', dir, speed }).done
      const facts = factsOf(tickets[0]!, recording.report.rows?.[0]?.good ?? false, recording.report.broken)
      return new Promise((resolve) => {
        const slow = setTimeout(() => resolve({ name, pass: false, message: 'The check took longer than 5 seconds.' }), 5000)
        waiting.set(index, (result) => { clearTimeout(slow); resolve(result) })
        child.send({ index, facts } satisfies ToChecks)
      })
    }
    await Promise.all(Array.from({ length: AT_ONCE }, worker))
    return results
  } finally {
    child.removeAllListeners()
    child.kill()
  }
}
