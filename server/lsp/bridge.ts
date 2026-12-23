/** One editor, one language server. Passes on what the rules allow and restarts TypeScript when it falls over. */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { readFile, stat } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { WebSocket } from 'ws'
import { frame, frameReader } from './frames.ts'
import { createGuard, type Places } from './guard.ts'
import { fromEditor, toEditor, type RpcId } from './rules.ts'
import { settingsFor } from './settings.ts'

export type BridgeOptions = Places & {
  command: string
  args: string[]
  /** How many crashes within `crashWindow` ms are too many. */
  maxCrashes?: number
  crashWindow?: number
}
/** Sent to the editor as `diner/status`. After `started` it has to introduce itself and its files again. */
export type BridgeState = 'started' | 'crashed' | 'stopped'

const MAX_WAITING = 500
const MAX_READ = 8 * 1024 * 1024
const HIGH_WATER = 4 * 1024 * 1024

export function openBridge(socket: WebSocket, { command, args, maxCrashes = 4, crashWindow = 60_000, ...places }: BridgeOptions): () => void {
  const guard = createGuard(places)
  const root = { uri: pathToFileURL(places.root).href }
  const waiting = new Map<RpcId, string>()
  const crashes: number[] = []
  let child: ChildProcessWithoutNullStreams | null = null
  let restart: NodeJS.Timeout | undefined
  let closed = false

  const send = (message: object) => {
    if (socket.readyState !== socket.OPEN) return
    socket.send(JSON.stringify({ jsonrpc: '2.0', ...message }), () => { if (socket.bufferedAmount < HIGH_WATER) child?.stdout.resume() })
    // A browser that cannot keep up should slow TypeScript down, not fill our memory.
    if (socket.bufferedAmount > HIGH_WATER) child?.stdout.pause()
  }
  const status = (state: BridgeState) => send({ method: 'diner/status', params: { state } })
  const fail = (id: RpcId, message: string) => send({ id, error: { code: -32000, message } })
  const write = (message: object) => {
    if (!child?.stdin.writable || child.stdin.write(frame(message))) return
    socket.pause()
    child.stdin.once('drain', () => socket.resume())
  }

  function fromServer(message: unknown) {
    if (typeof message !== 'object' || message === null) return
    const { id, method, params, result, error } = message as { id?: RpcId; method?: string; params?: { items?: { section?: string }[] }; result?: unknown; error?: { message?: string } }
    if (method !== undefined) {
      if (method.endsWith('/refresh')) send({ method: 'diner/refresh' })
      // Its questions are answered here. The editor never applies an edit that nobody asked for.
      if (id === undefined) return
      const answer = method === 'workspace/configuration' ? (params?.items ?? []).map((item) => settingsFor(item.section)) : method === 'workspace/applyEdit' ? { applied: false } : null
      return write({ jsonrpc: '2.0', id, result: answer })
    }
    const asked = id === undefined ? undefined : waiting.get(id)
    if (id === undefined || asked === undefined) return
    waiting.delete(id)
    if (error) return fail(id, error.message ?? 'TypeScript could not answer.')
    try { send({ id, result: toEditor(asked, result ?? null, guard) }) } catch (problem) { fail(id, (problem as Error).message) }
  }

  function start() {
    const mine = spawn(command, args, { cwd: places.root, stdio: 'pipe', windowsHide: true })
    child = mine
    const read = frameReader(fromServer)
    let over = false
    const ended = () => {
      if (over) return
      over = true
      if (child === mine) child = null
      if (closed) return
      socket.resume()
      for (const id of waiting.keys()) fail(id, 'TypeScript restarted.')
      waiting.clear()
      const now = Date.now()
      crashes.push(now)
      while (crashes[0]! < now - crashWindow) crashes.shift()
      if (crashes.length > maxCrashes) return status('stopped')
      status('crashed')
      restart = setTimeout(start, 250 * 2 ** (crashes.length - 1))
    }
    mine.stdout.on('data', (chunk: Buffer) => { try { read(chunk) } catch { mine.kill('SIGKILL') } })
    mine.stderr.resume()
    // Writing to a process that just died is not worth more than the restart it already gets.
    mine.stdin.on('error', () => {})
    mine.on('error', ended)
    mine.on('exit', ended)
    status('started')
  }

  async function readFor(id: RpcId, uri: string) {
    try {
      const path = fileURLToPath(uri)
      if ((await stat(path)).size > MAX_READ) throw new Error('This file is too large to show.')
      send({ id, result: { text: await readFile(path, 'utf8') } })
    } catch (error) { fail(id, error instanceof Error && !('code' in error) ? error.message : 'This file could not be read.') }
  }

  socket.on('message', (data, isBinary) => {
    if (isBinary) return
    let message: unknown
    try { message = JSON.parse(String(data)) } catch { return }
    const next = fromEditor(message, guard, root)
    if (next.do === 'ignore') return
    if (next.do === 'refuse') return fail(next.id, next.reason)
    if (next.do === 'read') return void readFor(next.id, next.uri)
    if (next.request) {
      const { id, method } = next.request
      if (!child) return fail(id, 'TypeScript is not running.')
      if (waiting.size >= MAX_WAITING || waiting.has(id)) return fail(id, 'Too many questions at once.')
      waiting.set(id, method)
    }
    write(next.message)
  })

  function close() {
    if (closed) return
    closed = true
    clearTimeout(restart)
    const last = child
    if (!last) return
    // Closing its input also ends the real process where `tsc` is only a wrapper around it.
    last.stdin.end()
    last.kill()
    const force = setTimeout(() => last.kill('SIGKILL'), 1500)
    force.unref()
    last.once('exit', () => clearTimeout(force))
  }
  socket.on('close', close)
  socket.on('error', close)
  start()
  return close
}
