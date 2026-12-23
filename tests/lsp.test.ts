import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { WebSocket } from 'ws'
import { attachLsp } from '../server/lsp.ts'
import type { BridgeOptions } from '../server/lsp/bridge.ts'
import { frame, frameReader } from '../server/lsp/frames.ts'
import { createGuard, pathOf } from '../server/lsp/guard.ts'
import { CAPABILITIES, LEGEND } from '../web/src/editor/lsp/protocol.ts'
import { fromEditor, staysHome, toEditor } from '../server/lsp/rules.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/[/\\]$/, '')
const uri = (path: string) => pathToFileURL(path).href

// A small copy of the project's shape, so that no test comes near the player's files.
const home = realpathSync(mkdtempSync(join(tmpdir(), 'diner-lsp-')))
const at = (path: string) => join(home, path)
const write = (path: string, text = 'export {}\n') => { mkdirSync(join(at(path), '..'), { recursive: true }); writeFileSync(at(path), text) }
const places = { root: home, days: at('days'), book: at('book') }

beforeAll(() => {
  for (const path of ['days/01-a/bolt.ts', 'days/tsconfig.json', 'book/card.ts', 'kitchen/checks.ts', 'campaign/01-a/equipment.ts', 'campaign/01-a/rules.ts', 'campaign/01-a/answer/bolt.ts', '.env', '.data/save.json', 'server/app.ts', 'node_modules/zod/index.d.ts', 'node_modules/zod/index.js']) write(path)
  symlinkSync(at('campaign/01-a/answer/bolt.ts'), at('days/01-a/link.ts'))
  symlinkSync(at('campaign/01-a/answer'), at('days/linked'))
  symlinkSync(at('campaign'), at('node_modules/campaign'))
  symlinkSync(at('campaign/01-a/missing.ts'), at('days/01-a/dangling.ts'))
})
afterAll(() => rmSync(home, { recursive: true, force: true }))

describe('which files the editor may touch', () => {
  const guard = createGuard(places)
  const access = (path: string) => guard.access(uri(at(path)))

  test('the player edits their own code', () => {
    expect(access('days/01-a/bolt.ts')).toBe('edit')
    expect(access('days/01-a/shared.ts')).toBe('edit')
    expect(access('book/card.ts')).toBe('read')
  })
  test('types and equipment can only be read', () => {
    for (const path of ['node_modules/zod/index.d.ts', 'kitchen/checks.ts', 'campaign/01-a/equipment.ts']) expect(access(path)).toBe('read')
  })
  test.each(['days/tsconfig.json', 'campaign/01-a/rules.ts', 'campaign/01-a/answer/bolt.ts', '.env', '.data/save.json', 'server/app.ts', 'node_modules/zod/index.js', 'days/01-a/deep/bolt.ts', 'days/none/bolt.ts'])('%s is off limits', (path) => {
    expect(access(path)).toBeNull()
  })
  test('symlinks do not lead out', () => {
    for (const path of ['days/01-a/link.ts', 'days/01-a/dangling.ts', 'days/linked/bolt.ts', 'node_modules/campaign/01-a/answer/bolt.ts']) expect(access(path)).toBeNull()
  })
  test('only the plain spelling of a path works', () => {
    const base = uri(home)
    const tricks = [
      `${base}/days/../campaign/01-a/answer/bolt.ts`, `${base}/days/01-a/%2e%2e/%2e%2e/.env`, `${base}/days/01-a%2fbolt.ts`, `${base}/days/01-a/%252e%252e/bolt.ts`,
      `${base}/days/01-a//bolt.ts`, `${base}/days/./01-a/bolt.ts`, `${base}/days/01-a/bolt.ts?x`, `${base}/days/01-a/bolt.ts#x`, `${base}/days/01-a/bolt.ts%00`,
      base.replace('file:///', 'file://localhost/') + '/days/01-a/bolt.ts', base.replace('file:///', 'file:/') + '/days/01-a/bolt.ts', `FILE${base.slice(4)}/days/01-a/bolt.ts`,
      `${base}/days/01-a\\..\\..\\.env`, at('days/01-a/bolt.ts'), 'untitled:bolt.ts', 'http://localhost/days/01-a/bolt.ts', '', null, 5, {},
    ]
    for (const trick of tricks) expect(guard.access(trick), String(trick)).toBeNull()
  })
  test('accepts the way TypeScript writes a scope', () => {
    expect(pathOf('file:///a/node_modules/%40mastra/core/x.d.ts')).toBe('/a/node_modules/@mastra/core/x.d.ts')
  })
})

describe('what may pass', () => {
  const guard = createGuard(places)
  const root = { uri: uri(home) }
  const own = { uri: uri(at('days/01-a/bolt.ts')) }
  const types = { uri: uri(at('node_modules/zod/index.d.ts')) }
  const ask = (method: string, params: object, id: unknown = 1) => fromEditor({ id, method, params }, guard, root)

  test('opening and changing works only in the own files', () => {
    const open = (document: object) => fromEditor({ method: 'textDocument/didOpen', params: { textDocument: { version: 1, text: '', ...document } } }, guard, root).do
    expect(open(own)).toBe('forward')
    expect(open(types)).toBe('ignore')
    expect(open({ uri: uri(at('campaign/01-a/answer/bolt.ts')) })).toBe('ignore')
    expect(fromEditor({ method: 'textDocument/didChange', params: { textDocument: { ...types, version: 2 }, contentChanges: [{ text: 'x' }] } }, guard, root).do).toBe('ignore')
  })
  test('types can be asked about but not completed or renamed', () => {
    expect(ask('textDocument/hover', { textDocument: types }).do).toBe('forward')
    expect(ask('textDocument/completion', { textDocument: types }).do).toBe('refuse')
    expect(ask('textDocument/rename', { textDocument: types, newName: 'x' }).do).toBe('refuse')
  })
  test('unknown methods, fields and ids do not pass', () => {
    expect(ask('workspace/executeCommand', { command: 'x' }).do).toBe('refuse')
    expect(ask('workspace/symbol', { query: 'secret' }).do).toBe('refuse')
    expect(ask('textDocument/hover', { textDocument: own }, 'text').do).toBe('ignore')
    expect(fromEditor([{ method: 'initialized' }], guard, root).do).toBe('ignore')
    expect(ask('textDocument/hover', { textDocument: { ...own, extra: 1 }, position: 0, sneaky: true })).toMatchObject({ message: { params: { textDocument: own, position: 0 } } })
    expect(JSON.stringify(ask('textDocument/hover', { textDocument: own, sneaky: true }))).not.toContain('sneaky')
  })
  test('the editor cannot choose another folder', () => {
    expect(ask('initialize', { rootUri: 'file:///etc', workspaceFolders: [{ uri: 'file:///etc' }] })).toMatchObject({ message: { params: { rootUri: root.uri } } })
    expect(JSON.stringify(ask('initialize', { workspaceFolders: [{ uri: 'file:///etc' }] }))).not.toContain('/etc')
  })
  test('a suggestion for another file cannot be looked up', () => {
    expect(ask('completionItem/resolve', { label: 'x', data: { fileName: at('days/01-a/bolt.ts') } }).do).toBe('forward')
    for (const data of [{ fileName: at('campaign/01-a/answer/bolt.ts') }, { fileName: at('days/01-a/../../.env') }, {}, null]) expect(ask('completionItem/resolve', { label: 'x', data }).do).toBe('refuse')
  })
  test('edits outside the own files are dropped', () => {
    const edits = (...uris: string[]) => ({ changes: Object.fromEntries(uris.map((u) => [u, []])) })
    expect(staysHome(edits(own.uri), guard)).toBe(true)
    expect(staysHome(edits(own.uri, types.uri), guard)).toBe(false)
    expect(staysHome({ documentChanges: [{ kind: 'delete', uri: own.uri }] }, guard)).toBe(false)
    expect(staysHome({ documentChanges: [{ textDocument: own, edits: [] }] }, guard)).toBe(true)
    expect(() => toEditor('textDocument/rename', edits(types.uri), guard)).toThrow(/cannot be renamed/)
    expect(toEditor('textDocument/codeAction', [{ title: 'a', edit: edits(own.uri) }, { title: 'b', edit: edits(types.uri) }, { title: 'c', command: { command: 'x' }, edit: edits(own.uri) }, { title: 'd' }], guard)).toHaveLength(1)
  })
  test('definitions never point at answers', () => {
    const locations = [types, own, { uri: uri(at('campaign/01-a/answer/bolt.ts')) }, { targetUri: uri(at('.env')) }]
    expect(toEditor('textDocument/definition', locations, guard)).toEqual([types, own])
    expect(toEditor('textDocument/definition', null, guard)).toEqual([])
  })
})

test('messages survive being cut into pieces', () => {
  const messages = [{ a: 'café 🍳' }, { b: 'x'.repeat(5000) }, { c: 1 }]
  const bytes = Buffer.concat(messages.map(frame))
  for (const size of [1, 7, 1000, bytes.length]) {
    const seen: unknown[] = []
    const read = frameReader((message) => seen.push(message))
    for (let i = 0; i < bytes.length; i += size) read(bytes.subarray(i, i + size))
    expect(seen).toEqual(messages)
  }
  expect(() => frameReader(() => {})(Buffer.from('Content-Length: 999999999999\r\n\r\n'))).toThrow()
})

// ---------- the real thing ----------

type Reply = { id?: number; method?: string; params?: { state?: string }; result?: any; error?: { message: string } }
const closing: (() => void)[] = []
afterEach(() => { for (const close of closing.splice(0)) close() })

async function serve(options: Partial<BridgeOptions> = {}) {
  const server: Server = createServer()
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  const detach = attachLsp(server, port, { ...places, command: process.execPath, args: [join(ROOT, 'node_modules/typescript/bin/tsc'), '--lsp', '--stdio'], ...options })
  closing.push(() => { detach(); server.closeAllConnections(); server.close() })
  return { server, port, detach }
}
function connect(port: number, { path = '/lsp', origin = `http://localhost:${port}` as string | null, host = `localhost:${port}` } = {}) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`, { headers: { host, ...(origin ? { origin } : {}) } })
  const seen: Reply[] = []
  const watchers = new Set<() => void>()
  socket.on('message', (data) => { seen.push(JSON.parse(String(data))); for (const look of watchers) look() })
  closing.push(() => socket.terminate())
  const until = (wanted: (reply: Reply) => boolean, from = 0) => new Promise<Reply>((resolve) => {
    const look = () => { const found = seen.slice(from).find(wanted); if (found) { watchers.delete(look); resolve(found) } }
    watchers.add(look)
    look()
  })
  let last = 0
  const ask = (method: string, params: object) => { const id = ++last; socket.send(JSON.stringify({ id, method, params })); return until((reply) => reply.id === id) }
  const note = (method: string, params: object) => socket.send(JSON.stringify({ method, params }))
  const outcome = new Promise<string>((resolve) => { socket.on('open', () => resolve('open')); socket.on('error', (error) => resolve(error.message)) })
  return { socket, seen, until, ask, note, outcome }
}

describe('the connection', () => {
  test('only the game’s own page gets in', async () => {
    const { port } = await serve()
    expect(await connect(port).outcome).toBe('open')
    expect(await connect(port, { origin: null }).outcome).toContain('403')
    expect(await connect(port, { origin: 'http://evil.example' }).outcome).toContain('403')
    expect(await connect(port, { origin: `http://evil.example:${port}`, host: `evil.example:${port}` }).outcome).toContain('403')
  })
  test('other upgrades are left alone', async () => {
    const { server, port } = await serve()
    let other = 0
    server.on('upgrade', (req, socket) => { if (req.url === '/hmr') { other++; socket.end('HTTP/1.1 418 Teapot\r\n\r\n') } })
    expect(await connect(port, { path: '/hmr', origin: null }).outcome).toContain('418')
    expect(other).toBe(1)
  })
  test('answers questions, reads allowed files and nothing else', async () => {
    write('tsconfig.json', '{"compilerOptions":{"strict":true,"module":"esnext","moduleResolution":"bundler","noEmit":true,"types":[]}}')
    write('days/tsconfig.json', '{"extends":"../tsconfig.json","include":["**/*.ts"]}')
    const { port } = await serve()
    const { ask, note, until } = connect(port)
    await until((reply) => reply.params?.state === 'started')
    const { capabilities } = (await ask('initialize', { capabilities: CAPABILITIES })).result
    expect(capabilities.hoverProvider).toBe(true)
    // The editor turns the numbers of the colours back into names with its own list.
    expect(capabilities.semanticTokensProvider.legend).toEqual(LEGEND)
    note('initialized', {})
    const textDocument = { uri: uri(at('days/01-a/bolt.ts')) }
    note('textDocument/didOpen', { textDocument: { ...textDocument, version: 1, text: 'const plates: number = "two"\nplates\n' } })
    expect((await ask('textDocument/hover', { textDocument, position: { line: 1, character: 2 } })).result.contents.value).toContain('plates: number')
    expect((await ask('textDocument/diagnostic', { textDocument })).result.items).toMatchObject([{ code: 2322 }])
    note('textDocument/didChange', { textDocument: { ...textDocument, version: 2 }, contentChanges: [{ range: { start: { line: 0, character: 23 }, end: { line: 0, character: 28 } }, text: '2' }] })
    expect((await ask('textDocument/diagnostic', { textDocument })).result.items).toEqual([])
    expect((await ask('diner/read', { textDocument: { uri: uri(at('kitchen/checks.ts')) } })).result.text).toBe('export {}\n')
    expect((await ask('diner/read', { textDocument: { uri: uri(at('.env')) } })).error).toBeDefined()
    expect((await ask('textDocument/hover', { textDocument: { uri: uri(at('campaign/01-a/answer/bolt.ts')) }, position: { line: 0, character: 0 } })).error).toBeDefined()
  })
  test('nonsense and huge messages do no harm', async () => {
    const { port } = await serve()
    const { socket, outcome, until } = connect(port)
    await outcome
    socket.send('not json'); socket.send('null'); socket.send('[]'); socket.send(Buffer.from([1, 2])); socket.send('{"id":1,"method":"nope"}')
    expect((await until((reply) => reply.id === 1)).error).toBeDefined()
    const closed = new Promise<number>((resolve) => socket.on('close', resolve))
    socket.send('x'.repeat(3 * 1024 * 1024))
    expect(await closed).toBe(1009)
  })
  test('starts again after a crash, but not forever', async () => {
    const { port } = await serve({ command: process.execPath, args: ['-e', 'process.exit(1)'], maxCrashes: 2 })
    const { seen, until } = connect(port)
    await until((reply) => reply.params?.state === 'stopped')
    expect(seen.map((reply) => reply.params?.state)).toEqual(['started', 'crashed', 'started', 'crashed', 'started', 'stopped'])
  })
  test('open questions get an answer when TypeScript falls over', async () => {
    const { port } = await serve({ args: ['-e', 'process.stdin.once("data", () => process.exit(1))'] })
    const { ask, until } = connect(port)
    await until((reply) => reply.params?.state === 'started')
    expect((await ask('initialize', {})).error?.message).toBe('TypeScript restarted.')
  })
  test('nothing keeps running after the socket or the game closes', async () => {
    // Reports its own process id in the only answer it gives.
    const script = 'process.stdin.on("data",()=>{const b=JSON.stringify({id:1,result:{pid:process.pid}});process.stdout.write("Content-Length: "+b.length+"\\r\\n\\r\\n"+b)});process.on("SIGTERM",()=>{});setInterval(()=>{},1000)'
    const { port, detach } = await serve({ args: ['-e', script] })
    const isAlive = (pid: number) => { try { process.kill(pid, 0); return true } catch { return false } }
    const gone = async (pid: number) => { for (let i = 0; i < 60 && isAlive(pid); i++) await new Promise((done) => setTimeout(done, 50)); return !isAlive(pid) }
    const start = async () => {
      const client = connect(port)
      await client.until((reply) => reply.params?.state === 'started')
      return { client, pid: (await client.ask('initialize', {})).result.pid as number }
    }
    const [one, two] = [await start(), await start()]
    expect(isAlive(one.pid) && isAlive(two.pid)).toBe(true)
    one.client.socket.close()
    expect(await gone(one.pid)).toBe(true)
    detach()
    expect(await gone(two.pid)).toBe(true)
  })
  test('a page that keeps connecting is stopped', async () => {
    const { port } = await serve({ args: ['-e', 'setInterval(()=>{},1000)'] })
    for (let i = 0; i < 6; i++) expect(await connect(port).outcome).toBe('open')
    expect(await connect(port).outcome).toContain('503')
  })
})
