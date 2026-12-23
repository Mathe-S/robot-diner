import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import type { Recording } from '../shared/types.ts'
import type { App } from '../server/app.ts'

const PORT = 4797, SANDBOX = `test-${process.pid}`
let app: App, days: string

/** Plain HTTP, because fetch won't let a test lie about Host and Origin. */
function call(method: string, path: string, { body, headers = {} }: { body?: unknown; headers?: Record<string, string> } = {}) {
  return new Promise<{ status: number; body: any }>((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: PORT, path, method, headers: { host: `localhost:${PORT}`, origin: `http://localhost:${PORT}`, ...headers } }, (res) => {
      let text = ''
      res.on('data', (part) => { text += part }).on('end', () => resolve({ status: res.statusCode!, body: text ? JSON.parse(text) : null }))
    })
    req.on('error', reject).end(body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body))
  })
}
beforeAll(async () => {
  vi.stubEnv('DINER_SANDBOX', SANDBOX)
  const { startApp } = await import('../server/app.ts')
  const { DAYS_DIR } = await import('../server/paths.ts')
  days = DAYS_DIR
  app = await startApp({ port: PORT })
})
afterAll(async () => { await app.close(); rmSync(join(days, '..'), { recursive: true, force: true }) })

describe('who may talk to the server', () => {
  test('other websites and other host names are refused', async () => {
    const bad: Record<string, string>[] = [{ origin: 'http://evil.example' }, { origin: `http://localhost:${PORT + 1}` }, { origin: 'null' }, { host: 'evil.example' }]
    for (const headers of bad) {
      expect((await call('POST', '/api/stop', { headers })).status).toBe(403)
    }
    expect((await call('GET', '/api/state', { headers: { host: 'evil.example' } })).status).toBe(403)
    expect((await call('GET', '/api/state')).status).toBe(200)
  })
})

describe("the player's files", () => {
  const file = () => join(days, '01-lights-out/bolt.ts')
  test('they start as the starter, and saving needs the right base', async () => {
    const { body } = await call('GET', '/api/day/1/files')
    const [bolt] = body.files
    expect(bolt).toMatchObject({ name: 'bolt.ts', starter: true })
    expect((await call('PUT', '/api/day/1/files/bolt.ts', { body: { code: '// mine', base: bolt.code } })).status).toBe(200)
    expect(readFileSync(file(), 'utf8')).toBe('// mine')
    // Someone else changed the file meanwhile.
    writeFileSync(file(), '// other editor')
    expect(await call('PUT', '/api/day/1/files/bolt.ts', { body: { code: '// mine 2', base: '// mine' } })).toMatchObject({ status: 409, body: { code: '// other editor' } })
    expect(readFileSync(file(), 'utf8')).toBe('// other editor')
  })
  test('only listed names work, and closed days stay closed', async () => {
    for (const name of ['other.ts', '..%2f..%2fpackage.json', '%2e%2e%2ftsconfig.json']) expect((await call('PUT', `/api/day/1/files/${name}`, { body: { code: 'x', base: '' } })).status).toBe(404)
    expect((await call('GET', '/api/day/99/files')).status).toBe(404)
  })
  test('broken requests get a clear answer', async () => {
    expect((await call('POST', '/api/speed', { body: '{oops' })).status).toBe(400)
    expect((await call('PUT', '/api/day/1/files/bolt.ts', { body: { code: 'x'.repeat(600_000), base: '' } })).status).toBe(413)
    expect((await call('PUT', '/api/day/1/files/bolt.ts', { body: {} })).status).toBe(400)
  })
  test('code with mistakes does not open the diner', async () => {
    writeFileSync(file(), "export const recipe: number = 'soup'\n")
    const { status, body } = await call('POST', '/api/day/1/open', { body: {} })
    expect(status).toBe(422)
    expect(body.problems[0]).toMatchObject({ file: 'bolt.ts', line: 1 })
  })
})

describe('what is stored', () => {
  const recording = (id: string): Recording => ({ id, day: 1, variant: 'a', mode: 'day', date: '', ms: 1, code: {}, events: [], spans: [], snapshots: [], report: {} })
  test('old runs go, the best one stays, and a damaged save file is kept aside', async () => {
    const { Store } = await import('../server/store.ts')
    const dir = mkdtempSync(join(tmpdir(), 'diner-'))
    const store = new Store(dir)
    store.update({ ...store.save, coins: 7, days: { 1: { stars: [true, false, false], bestRun: 'run-0' } } })
    for (let i = 0; i < 60; i++) store.addRun(recording(`run-${i}`))
    expect(readdirSync(join(dir, 'runs'))).toHaveLength(51)
    expect(store.run('run-0')).not.toBeNull()
    expect(store.run('run-1')).toBeNull()
    expect(store.run('../save')).toBeNull()
    expect(new Store(dir).save.coins).toBe(7)
    writeFileSync(join(dir, 'save.json'), '{ half a fi')
    expect(new Store(dir).save.coins).toBe(0)
    expect(readdirSync(dir).some((name) => name.startsWith('save.json.damaged'))).toBe(true)
    rmSync(dir, { recursive: true })
    expect(existsSync(dir)).toBe(false)
  })
})
