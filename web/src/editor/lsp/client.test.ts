import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { Dropped, LspClient, type Cancel, type Socket } from './client.ts'

class FakeSocket implements Socket {
  readyState: Socket['readyState'] = 1
  onopen: Socket['onopen'] = null
  onclose: Socket['onclose'] = null
  onmessage: Socket['onmessage'] = null
  sent: { id?: number; method: string; params: object }[] = []
  send(data: string) { this.sent.push(JSON.parse(data)) }
  close() { this.readyState = 3; this.onclose?.({} as CloseEvent) }
  say(message: object) { this.onmessage?.({ data: JSON.stringify(message) } as MessageEvent) }
  last(method: string) { return this.sent.findLast((m) => m.method === method) }
  async start() { this.say({ method: 'diner/status', params: { state: 'started' } }); this.say({ id: this.last('initialize')!.id, result: { capabilities: { a: 1 } } }); await settle() }
}
const settle = () => vi.advanceTimersByTimeAsync(0)
const cancelling = () => {
  const listeners = new Set<() => void>()
  const token = { isCancellationRequested: false, onCancellationRequested: (run: () => void) => { listeners.add(run); return { dispose: () => { listeners.delete(run) } } } }
  return { token: token as Cancel, cancel() { token.isCancellationRequested = true; for (const run of listeners) run() }, listeners }
}
let sockets: FakeSocket[]
let client: LspClient
const socket = () => sockets.at(-1)!

beforeEach(() => { vi.useFakeTimers(); sockets = []; client = new LspClient(() => { const s = new FakeSocket(); sockets.push(s); return s }) })
afterEach(() => { client.stop(); vi.useRealTimers() })

describe('language client', () => {
  test('questions wait for the handshake, and files are opened before them', async () => {
    client.start()
    expect(client.state).toBe('starting')
    client.onReady(() => client.notify('textDocument/didOpen', {}))
    const answer = client.request('textDocument/hover', {})
    await socket().start()
    expect(client.state).toBe('ready')
    expect(socket().sent.map((m) => m.method)).toEqual(['initialize', 'initialized', 'textDocument/didOpen', 'textDocument/hover'])
    socket().say({ id: socket().last('textDocument/hover')!.id, result: { contents: 'hi' } })
    expect(await answer).toEqual({ contents: 'hi' })
  })
  test('tells TypeScript about cancelled questions', async () => {
    client.start(); await socket().start()
    const { token, cancel, listeners } = cancelling()
    const answer = client.request('textDocument/hover', {}, token).catch((e: unknown) => e)
    await settle()
    cancel()
    expect(await answer).toBeInstanceOf(Dropped)
    expect(socket().last('$/cancelRequest')!.params).toEqual({ id: socket().last('textDocument/hover')!.id })
    expect(listeners.size).toBe(0)
  })
  test('a question cancelled while waiting is never asked', async () => {
    client.start()
    const { token, cancel, listeners } = cancelling()
    const answer = client.request('textDocument/hover', {}, token).catch((e: unknown) => e)
    cancel()
    expect(await answer).toBeInstanceOf(Dropped)
    await socket().start()
    expect(socket().last('textDocument/hover')).toBeUndefined()
    expect(listeners.size).toBe(0)
  })
  test('reconnects with growing pauses and opens the files again', async () => {
    let opened = 0
    client.onReady(() => opened++)
    client.start(); await socket().start()
    const answer = client.request('x', {}).catch((e: unknown) => e)
    await settle()
    socket().close()
    expect(await answer).toBeInstanceOf(Dropped)
    expect(client.state).toBe('reconnecting')
    await vi.advanceTimersByTimeAsync(450)
    expect(sockets).toHaveLength(2)
    socket().close()
    await vi.advanceTimersByTimeAsync(450)
    expect(sockets).toHaveLength(2)
    client.hurry()
    expect(sockets).toHaveLength(3)
    await socket().start()
    expect(client.state).toBe('ready')
    expect(opened).toBe(2)
  })
  test('starts over when TypeScript crashed behind the same socket', async () => {
    client.start(); await socket().start()
    socket().say({ method: 'diner/status', params: { state: 'crashed' } })
    expect(client.state).toBe('reconnecting')
    await socket().start()
    expect(client.state).toBe('ready')
    expect(sockets).toHaveLength(1)
  })
  test('gives up when told so, until the player asks', async () => {
    client.start(); await socket().start()
    socket().say({ method: 'diner/status', params: { state: 'stopped' } })
    expect(client.state).toBe('stopped')
    await expect(client.request('x', {})).rejects.toBeInstanceOf(Dropped)
    socket().close()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(sockets).toHaveLength(1)
    client.restart(); await socket().start()
    expect(client.state).toBe('ready')
  })
  test('stopping is quiet', async () => {
    client.start(); await socket().start()
    client.stop()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(client.state).toBe('idle')
    expect(sockets).toHaveLength(1)
  })
  test('passes on errors as errors', async () => {
    client.start(); await socket().start()
    const answer = client.request('textDocument/rename', {})
    await settle()
    socket().say({ id: socket().last('textDocument/rename')!.id, error: { message: 'No.' } })
    await expect(answer).rejects.toThrow('No.')
  })
})
