/** Connects the editor to TypeScript's language server, over a WebSocket at /lsp. */
import type { IncomingMessage, Server } from 'node:http'
import { join } from 'node:path'
import type { Duplex } from 'node:stream'
import { WebSocketServer } from 'ws'
import { isAllowed } from './http.ts'
import { openBridge, type BridgeOptions } from './lsp/bridge.ts'
import { BOOK_DIR, DAYS_DIR, ROOT } from './paths.ts'

/** Each connection runs its own TypeScript, so a page that keeps connecting must not fill the memory. */
const MAX_EDITORS = 6
const MAX_MESSAGE = 2 * 1024 * 1024

const STANDARD: BridgeOptions = {
  root: ROOT, days: DAYS_DIR, book: BOOK_DIR,
  // Run through node, because the file in .bin is a shell script on Windows.
  command: process.execPath, args: [join(ROOT, 'node_modules/typescript/bin/tsc'), '--lsp', '--stdio'],
}

export function attachLsp(server: Server, port: number, options: BridgeOptions = STANDARD): () => void {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE, perMessageDeflate: false })
  const closers = new Set<() => void>()

  const refuse = (socket: Duplex, status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`)
  const onUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    // Other paths belong to others, such as Vite's page reload.
    if (req.url?.split('?')[0] !== '/lsp') return
    socket.on('error', () => socket.destroy())
    if (!isAllowed(req, port, true)) return refuse(socket, '403 Forbidden')
    if (closers.size >= MAX_EDITORS) return refuse(socket, '503 Service Unavailable')
    sockets.handleUpgrade(req, socket, head, (client) => {
      const close = openBridge(client, options)
      closers.add(close)
      client.once('close', () => closers.delete(close))
    })
  }
  server.on('upgrade', onUpgrade)
  return () => {
    server.off('upgrade', onUpgrade)
    for (const close of closers) close()
    for (const client of sockets.clients) client.terminate()
    closers.clear()
    sockets.close()
  }
}
