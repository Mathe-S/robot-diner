/** Talks to TypeScript through the game server. Knows nothing about Monaco. */
import { CAPABILITIES, type ServerCapabilities } from './protocol.ts'

/**
 * starting: the first connection. ready: answers questions. reconnecting: lost it, trying again.
 * stopped: TypeScript crashed too often and waits for restart().
 */
export type LspState = 'idle' | 'starting' | 'ready' | 'reconnecting' | 'stopped'
/** The part of the browser's WebSocket that is used here, so tests can bring their own. */
export type Socket = Pick<WebSocket, 'send' | 'close' | 'readyState'> & {
  onopen: ((event: Event) => void) | null
  onclose: ((event: CloseEvent) => void) | null
  onmessage: ((event: MessageEvent) => void) | null
}
/** Monaco's CancellationToken fits this. */
export type Cancel = { readonly isCancellationRequested: boolean; onCancellationRequested(listener: () => void): { dispose(): void } }

type Reply = { id?: number; method?: string; params?: { state?: string }; result?: unknown; error?: { message?: string } }
type Waiting = { resolve(value: unknown): void; reject(error: Error): void }

/** The question no longer matters: it was cancelled, or TypeScript went away. */
export class Dropped extends Error {}

const OPEN = 1
const FIRST_WAIT = 400
const LONGEST_WAIT = 10_000

export class LspClient {
  state: LspState = 'idle'
  capabilities: ServerCapabilities = {}
  #connect: () => Socket
  #socket: Socket | null = null
  #waiting = new Map<number, Waiting>()
  #lastId = 0
  #tries = 0
  #timer: ReturnType<typeof setTimeout> | undefined
  /** Goes up when TypeScript starts anew, so a late handshake can tell that it is outdated. */
  #life = 0
  #listeners = new Set<() => void>()
  #ready = new Set<() => void>()
  #refresh = new Set<() => void>()

  constructor(connect: () => Socket) { this.#connect = connect }

  subscribe = (listener: () => void) => add(this.#listeners, listener)
  /** Called each time TypeScript knows nothing yet. Files have to be opened again. */
  onReady = (listener: () => void) => add(this.#ready, listener)
  /** TypeScript noticed a change that may affect every file. */
  onRefresh = (listener: () => void) => add(this.#refresh, listener)

  start() {
    if (this.#socket || this.#timer !== undefined) return
    if (this.state !== 'reconnecting') this.#become('starting')
    let socket: Socket
    try { socket = this.#connect() } catch { return this.#retry() }
    this.#socket = socket
    socket.onmessage = ({ data }) => { if (this.#socket === socket) this.#receive(JSON.parse(String(data)) as Reply) }
    socket.onclose = () => {
      if (this.#socket !== socket) return
      this.#socket = null
      this.#dropAll()
      if (this.state !== 'stopped') this.#retry()
    }
  }
  stop() {
    this.#disconnect()
    this.#become('idle')
  }
  /** Tries again right away, for example because the player asked for it. */
  restart() {
    this.#disconnect()
    this.#tries = 0
    this.start()
  }
  /** Skips the wait for the next try, for example because the window is in use again. */
  hurry() {
    if (this.state !== 'reconnecting' || this.#timer === undefined) return
    clearTimeout(this.#timer)
    this.#timer = undefined
    this.start()
  }

  notify(method: string, params: object) {
    if (this.state === 'ready') this.#send({ method, params })
  }
  /** Waits until TypeScript is ready. Rejects with Dropped when the answer is no longer needed. */
  async request<T>(method: string, params: object, cancel?: Cancel): Promise<T | null> {
    await this.#whenReady(cancel)
    return this.#ask<T>(method, params, cancel)
  }

  #whenReady(cancel?: Cancel): Promise<void> {
    if (cancel?.isCancellationRequested || this.state === 'stopped' || this.state === 'idle') return Promise.reject(new Dropped())
    if (this.state === 'ready') return Promise.resolve()
    return new Promise((resolve, reject) => {
      const settle = (finish: () => void) => { off(); cancelled?.dispose(); finish() }
      const off = this.subscribe(() => {
        if (this.state === 'ready') settle(resolve)
        else if (this.state === 'stopped' || this.state === 'idle') settle(() => reject(new Dropped()))
      })
      const cancelled = cancel?.onCancellationRequested(() => settle(() => reject(new Dropped())))
    })
  }
  #ask<T>(method: string, params: object, cancel?: Cancel): Promise<T | null> {
    const id = ++this.#lastId
    return new Promise<T | null>((resolve, reject) => {
      const cancelled = cancel?.onCancellationRequested(() => {
        if (!this.#waiting.delete(id)) return
        this.notify('$/cancelRequest', { id })
        cancelled?.dispose()
        reject(new Dropped())
      })
      this.#waiting.set(id, {
        resolve: (value) => { cancelled?.dispose(); resolve(value as T | null) },
        reject: (error) => { cancelled?.dispose(); reject(error) },
      })
      this.#send({ id, method, params })
    })
  }
  #send(message: object) {
    if (this.#socket?.readyState === OPEN) this.#socket.send(JSON.stringify({ jsonrpc: '2.0', ...message }))
  }
  #receive({ id, method, params, result, error }: Reply) {
    if (method === 'diner/status') {
      this.#dropAll()
      this.#life++
      if (params?.state === 'started') void this.#shakeHands()
      else this.#become(params?.state === 'stopped' ? 'stopped' : 'reconnecting')
    } else if (method === 'diner/refresh') for (const listener of this.#refresh) listener()
    if (id === undefined) return
    const waiting = this.#waiting.get(id)
    this.#waiting.delete(id)
    if (error) waiting?.reject(new Error(error.message ?? 'TypeScript could not answer.'))
    else waiting?.resolve(result ?? null)
  }
  async #shakeHands() {
    const life = this.#life
    try {
      const answer = await this.#ask<{ capabilities: ServerCapabilities }>('initialize', { capabilities: CAPABILITIES })
      if (life !== this.#life) return
      this.capabilities = answer?.capabilities ?? {}
      this.#send({ method: 'initialized', params: {} })
      this.#tries = 0
      // Files first, so that a question that was waiting finds them open.
      this.state = 'ready'
      for (const listener of this.#ready) listener()
      for (const listener of this.#listeners) listener()
    } catch { /* the bridge or the socket starts the next try */ }
  }
  #retry() {
    this.#become('reconnecting')
    const wait = Math.min(LONGEST_WAIT, FIRST_WAIT * 2 ** this.#tries++)
    this.#timer = setTimeout(() => { this.#timer = undefined; this.start() }, wait)
  }
  #disconnect() {
    clearTimeout(this.#timer)
    this.#timer = undefined
    this.#life++
    const socket = this.#socket
    this.#socket = null
    socket?.close()
    this.#dropAll()
  }
  #dropAll() {
    const waiting = [...this.#waiting.values()]
    this.#waiting.clear()
    for (const { reject } of waiting) reject(new Dropped())
  }
  #become(state: LspState) {
    if (state === this.state) return
    this.state = state
    for (const listener of this.#listeners) listener()
  }
}
function add(set: Set<() => void>, listener: () => void) { set.add(listener); return () => { set.delete(listener) } }
