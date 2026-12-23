import { constants } from 'node:fs'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { fileURLToPath } from 'node:url'
import { checkRecipe } from './check.ts'
import { NIGHTS } from './nights/index.ts'
import { runShift, type DinerEvent } from './shift.ts'

const PORT = Number(process.env.PORT ?? 4747)
const at = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url))
const STATIC: Record<string, [string, string]> = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/scene.js': ['scene.js', 'text/javascript'],
  '/game.js': ['game.js', 'text/javascript'],
  '/hand.js': ['hand.js', 'text/javascript'],
  '/nights.js': ['nights.js', 'text/javascript'],
  '/sound.js': ['sound.js', 'text/javascript'],
  '/font/pixelify-sans.woff2': ['font/pixelify-sans.woff2', 'font/woff2'],
}
const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`])

const listeners = new Set<ServerResponse>()
let shift: { stop: () => void } | null = null

function emit(event: DinerEvent) {
  if (event.type === 'over') shift = null
  for (const res of listeners) res.write(`data: ${JSON.stringify(event)}\n\n`)
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
}

async function bodyOf(req: IncomingMessage): Promise<Record<string, unknown>> {
  let text = ''
  for await (const chunk of req) {
    text += chunk
    if (text.length > 200_000) throw new Error('Too large')
  }
  return text ? JSON.parse(text) : {}
}

/**
 * This server saves and runs code, so only its own page may ask it to.
 * Checking Host and Origin keeps other websites in the browser out.
 */
function allowed(req: IncomingMessage) {
  if (!HOSTS.has(req.headers.host ?? '')) return false
  if (req.method === 'GET') return true
  const origin = req.headers.origin
  return !!origin && HOSTS.has(origin.replace(/^http:\/\//, ''))
}

const server = createServer(async (req, res) => {
  try {
    if (!allowed(req)) return json(res, 403, { error: 'Not allowed' })
    const url = new URL(req.url ?? '/', `http://localhost:${PORT}`)
    const route = `${req.method} ${url.pathname}`
    // Only the known nights: this value becomes part of a file path.
    const number = url.searchParams.get('night') ?? '1'
    const night = NIGHTS[number]
    if (!night) return json(res, 404, { error: 'No such night' })
    const file = (name: string) => at(`nights/0${number}/${name}.ts`)
    const RECIPE = file('recipe')
    if (route.includes('/api/recipe') || route === 'POST /api/shift') await copyFile(file('starter'), RECIPE, constants.COPYFILE_EXCL).catch(() => {})
    if (route === 'GET /events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
      res.write(': hello\n\n')
      listeners.add(res)
      req.on('close', () => listeners.delete(res))
    } else if (route === 'GET /api/recipe') {
      json(res, 200, { path: RECIPE, code: await readFile(RECIPE, 'utf8') })
    } else if (route === 'GET /api/answer') {
      json(res, 200, { code: await readFile(file('answer'), 'utf8') })
    } else if (route === 'PUT /api/recipe') {
      const { code, base } = await bodyOf(req)
      if (typeof code !== 'string') return json(res, 400, { error: 'No code sent' })
      if (base !== (await readFile(RECIPE, 'utf8'))) return json(res, 409, { error: 'recipe.ts changed on disk' })
      await writeFile(RECIPE, code)
      json(res, 200, { ok: true })
    } else if (route === 'POST /api/recipe/restore') {
      await copyFile(RECIPE, file('recipe.backup'))
      await copyFile(file('starter'), RECIPE)
      json(res, 200, { code: await readFile(RECIPE, 'utf8') })
    } else if (route === 'POST /api/shift') {
      if (shift) return json(res, 409, { error: 'A night is already running' })
      const problems = await checkRecipe(`nights/0${number}/recipe.ts`)
      if (problems.length) return json(res, 422, { error: 'The recipe has mistakes', problems })
      if (shift) return json(res, 409, { error: 'A night is already running' })
      await mkdir(at('.data'), { recursive: true })
      shift = runShift({ night, recipePath: RECIPE, databaseUrl: `file:${at('.data/diner.db')}`, emit })
      json(res, 200, { ok: true })
    } else {
      const page = req.method === 'GET' ? STATIC[url.pathname] : undefined
      if (!page) return json(res, 404, { error: 'Not found' })
      res.writeHead(200, { 'content-type': page[1].startsWith('text') ? `${page[1]}; charset=utf-8` : page[1], 'cache-control': 'no-store' })
      res.end(await readFile(at(`public/${page[0]}`)))
    }
  } catch (error) {
    if (!res.headersSent) json(res, 500, { error: error instanceof Error ? error.message : String(error) })
  }
})

server.on('error', (error: NodeJS.ErrnoException) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${PORT} is busy. Is the diner already open at http://localhost:${PORT}?` : error)
  process.exit(1)
})
server.listen(PORT, '127.0.0.1', () => console.log(`Robot Diner is open: http://localhost:${PORT}`))
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    shift?.stop()
    process.exit(0)
  })
}
