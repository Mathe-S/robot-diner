import type { IncomingMessage, ServerResponse } from 'node:http'

export class HttpError extends Error {
  status: number
  body: Record<string, unknown>
  constructor(status: number, message: string, body: Record<string, unknown> = {}) { super(message); this.status = status; this.body = body }
}

export function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(body))
}

const MAX = 500_000

export async function bodyOf(req: IncomingMessage): Promise<Record<string, unknown>> {
  const parts: Buffer[] = []
  let size = 0
  for await (const part of req) {
    size += part.length
    // Reading on lets the sender hear the answer. Only a flood is cut off.
    if (size > 5_000_000) { req.destroy(); break }
    if (size <= MAX) parts.push(part)
  }
  if (size > MAX) throw new HttpError(413, 'That is too much code to send at once.')
  if (!size) return {}
  try {
    const body = JSON.parse(Buffer.concat(parts).toString('utf8'))
    if (body && typeof body === 'object' && !Array.isArray(body)) return body
  } catch { /* answered below */ }
  throw new HttpError(400, 'The request is not valid JSON.')
}

/**
 * This server saves and runs code, so only its own page may ask it to.
 * Checking Host and Origin keeps other websites in the browser out.
 */
export function isAllowed(req: IncomingMessage, port: number, needsOrigin = req.method !== 'GET') {
  const hosts = [`localhost:${port}`, `127.0.0.1:${port}`]
  if (!hosts.includes(req.headers.host ?? '')) return false
  const { origin } = req.headers
  if (origin === undefined) return !needsOrigin
  return hosts.some((host) => origin === `http://${host}`)
}
