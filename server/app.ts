/** The game server: the page, the player's files, and one run at a time. */
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { DAYS } from '../campaign/index.ts'
import { addHandWin, addResult, importV1, isOpen, SETTINGS } from '../shared/progress.ts'
import { buy, wear } from '../shared/shop.ts'
import type { Guest, Live, Recording, Save, Settings } from '../shared/types.ts'
import { checkCode } from './check.ts'
import { benchScenario, runChecks } from './engine/bench.ts'
import type { Day, Ticket } from './engine/day.ts'
import { startRun, type Run } from './engine/run.ts'
import { dirOf, ensureFiles, knows, readFile, readFiles, readSet, saveFile } from './files.ts'
import { hasCard, readCard, writeCard } from './book.ts'
import { bodyOf, HttpError, isAllowed, json } from './http.ts'
import { modelStatus, realModel } from './env.ts'
import { attachLsp } from './lsp.ts'
import { DATA_DIR, DAYS_DIR, ROOT } from './paths.ts'
import { Store } from './store.ts'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm',
}
const DIST = join(ROOT, 'web/dist')
const INFOS = DAYS.map((day) => day.info)

export type App = { port: number; close: () => Promise<void> }

export async function startApp({ port, dev = false }: { port: number; dev?: boolean }): Promise<App> {
  const store = new Store(DATA_DIR)
  // Real models cost money, so every evening at the diner starts with the stand-in.
  if (store.save.settings.brain === 'real') store.update({ ...store.save, settings: { ...store.save.settings, brain: 'standin' } })
  const listeners = new Set<ServerResponse>()
  /** The real day or the test that is going on. */
  let current: { run: Run; mode: 'day' | 'bench' } | null = null
  let starting = false
  let checking = false
  const lastVariant = new Map<number, string>()

  const broadcast = (live: Live) => { for (const res of listeners) res.write(`data: ${JSON.stringify(live)}\n\n`) }

  function pickVariant(day: Day) {
    const fresh = day.variants.filter((v) => v.id !== lastVariant.get(day.info.id))
    const variant = fresh[Math.floor(Math.random() * fresh.length)]!
    lastVariant.set(day.info.id, variant.id)
    return variant
  }
  function dayDone(day: Day, { recording, tickets }: { recording: Recording; tickets: Ticket[] }) {
    const { report } = recording
    // Before the run is stored, so the best run is never cleaned away.
    // A real model answers differently each time, so it neither gives nor takes stars.
    if (report.goals && !recording.model) {
      const { save, newStars, coins } = addResult(store.save, day.info.id, report, recording.id)
      store.update(save)
      recording.earned = { stars: newStars, coins }
      // Later wins never replace a card by themselves. The player decides that in the book.
      if (report.goals.every(Boolean) && !hasCard(day)) writeCard(day, recording.code)
    }
    store.addRun(recording)
    const lost = report.rows?.filter((row) => !row.good) ?? []
    store.addFailures(lost.flatMap((row) => {
      const ticket = tickets.find((t) => t.guest.id === row.ticket)
      const trouble = [...(ticket?.trouble ?? [])].filter((id) => day.info.bench.trouble.some((t) => t.id === id))
      return ticket ? [{ day: day.info.id, guest: ticket.guest, trouble, result: row.result }] : []
    }))
  }
  function launch(run: Run, mode: 'day' | 'bench') {
    current = { run, mode }
    void run.done.then(() => { if (current?.run === run) current = null })
  }
  async function problemsIn(day: Day) {
    return checkCode(dirOf(day), Object.fromEntries(readFiles(day).map((f) => [f.name, f.code])))
  }
  /** Checks the code first. Two starts at the same moment would race each other. */
  async function guarded<T>(day: Day, begin: () => T): Promise<T> {
    if (starting) throw new HttpError(409, 'The diner is already opening.')
    starting = true
    try {
      ensureFiles(day)
      const problems = await problemsIn(day)
      if (problems.length) throw new HttpError(422, 'The code has mistakes.', { problems })
      return begin()
    } finally { starting = false }
  }

  function brainFor() {
    if (store.save.settings.brain !== 'real') return undefined
    const brain = realModel()
    if (!brain) throw new HttpError(422, modelStatus().reason ?? 'The real model is not ready.')
    return brain
  }

  const text = (value: unknown, what: string) => { if (typeof value !== 'string') throw new HttpError(400, `Missing: ${what}.`); return value }
  const speedOf = (value: unknown) => (value === 2 || value === 4 ? value : 1)

  async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
    const parts = url.pathname.split('/').slice(2)
    const route = `${req.method} ${parts[0]}`
    if (route === 'GET state') return json(res, 200, { save: store.save, root: ROOT, daysDir: DAYS_DIR, busy: current?.mode ?? null })
    if (route === 'GET events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
      res.write(`event: hello\ndata: ${JSON.stringify({ run: current?.run.id ?? null })}\n\n`)
      for (const live of current?.run.history() ?? []) res.write(`data: ${JSON.stringify(live)}\n\n`)
      listeners.add(res)
      req.on('close', () => listeners.delete(res))
      return
    }
    if (route === 'POST stop') { current?.run.stop(); return json(res, 200, { ok: true }) }
    if (route === 'POST next') { current?.run.next(); return json(res, 200, { ok: true }) }
    if (route === 'POST speed') { const { speed } = await bodyOf(req); current?.run.setSpeed(speedOf(speed)); return json(res, 200, { ok: true }) }
    if (route === 'POST settings') {
      const body = await bodyOf(req)
      const next = { ...store.save.settings } as Record<string, unknown>
      if (body.brain === 'real' && !modelStatus().available) throw new HttpError(422, modelStatus().reason ?? 'The real model is not ready.')
      for (const key of Object.keys(SETTINGS)) if (typeof body[key] === typeof next[key]) next[key] = body[key]
      store.update({ ...store.save, settings: next as Settings })
      return json(res, 200, { save: store.save })
    }
    if (route === 'GET model') return json(res, 200, modelStatus())
    if (route === 'POST import-v1') {
      const { nights } = await bodyOf(req)
      if (nights && typeof nights === 'object') store.update(importV1(store.save, nights as Record<string, { stars?: unknown }>))
      return json(res, 200, { save: store.save })
    }
    if (route === 'POST shop') {
      const { action, item, slot } = await bodyOf(req)
      const next = action === 'buy' ? buy(store.save, item) : wear(store.save, slot, item)
      if (!next) throw new HttpError(400, action === 'buy' ? 'That costs more than you have.' : 'You can only wear what you own.')
      store.update(next)
      return json(res, 200, { save: store.save })
    }
    if (route === 'GET book') return json(res, 200, { cards: DAYS.filter(hasCard).map((day) => ({ day: day.info.id, files: readCard(day) })) })
    if (route === 'GET runs') {
      const found = store.run(parts[1] ?? '')
      return found ? json(res, 200, found) : json(res, 404, { error: 'That recording is gone.' })
    }
    if (parts[0] !== 'day') return json(res, 404, { error: 'Not found' })

    const day = DAYS.find((d) => String(d.info.id) === parts[1])
    if (!day) return json(res, 404, { error: 'No such day' })
    if (!isOpen(store.save, day.info, INFOS)) throw new HttpError(403, 'This day is not open yet.')
    const action = `${req.method} ${parts[2]}`
    if (action === 'GET files') return json(res, 200, { dir: dirOf(day), files: readFiles(day) })
    if (action === 'GET answer') return json(res, 200, { files: readSet(day, 'answer') })
    if (action === 'GET starter') return json(res, 200, { files: readSet(day, 'starter') })
    if (action === 'GET runs') return json(res, 200, { runs: store.listRuns(day.info.id) })
    if (action === 'GET failures') return json(res, 200, { failures: store.failures().filter((f) => f.day === day.info.id) })
    if (action === 'PUT files') {
      const name = decodeURIComponent(parts[3] ?? '')
      if (!knows(day, name)) return json(res, 404, { error: 'No such file' })
      const body = await bodyOf(req)
      ensureFiles(day)
      const saved = saveFile(day, name, text(body.code, 'code'), text(body.base, 'base'))
      return saved.ok ? json(res, 200, { ok: true }) : json(res, 409, { error: `${name} was changed in another editor.`, code: saved.code })
    }
    if (action === 'POST card') {
      const run = store.run(text((await bodyOf(req)).run, 'run'))
      if (!run || run.day !== day.info.id || !run.report.goals?.every(Boolean)) throw new HttpError(400, 'Only a three-star day can go into the book.')
      writeCard(day, run.code)
      return json(res, 200, { ok: true })
    }
    if (action === 'POST problems') return json(res, 200, { problems: await problemsIn(day) })
    if (action === 'POST open') {
      if (current) throw new HttpError(409, current.mode === 'day' ? 'The diner is already open.' : 'A test is still running. Stop it first.')
      const { speed } = await bodyOf(req)
      const run = await guarded(day, () => {
        const variant = pickVariant(day)
        const run = startRun({ day, scenario: variant, variant: variant.id, mode: 'day', dir: dirOf(day), brain: brainFor(), speed: speedOf(speed), onLive: broadcast })
        launch(run, 'day')
        void run.done.then((result) => dayDone(day, result))
        return run
      })
      return json(res, 200, { run: run.id })
    }
    if (action === 'POST bench') {
      if (current?.mode === 'day') throw new HttpError(409, 'The diner is open. Test again when the day is over.')
      const body = await bodyOf(req)
      const failure = store.failures().find((f) => f.id === body.failure && f.day === day.info.id)
      const guest: Guest | undefined = failure?.guest ?? day.info.bench.guests.find((g) => g.id === body.guest)
      if (!guest) throw new HttpError(400, 'Pick a guest first.')
      const asked = failure?.trouble ?? (Array.isArray(body.trouble) ? body.trouble : [])
      const trouble = day.info.bench.trouble.map((t) => t.id).filter((id) => asked.includes(id))
      const run = await guarded(day, () => {
        current?.run.stop('Another test started.')
        const run = startRun({ day, scenario: benchScenario(guest, trouble), variant: 'bench', mode: 'bench', dir: dirOf(day), brain: brainFor(), speed: speedOf(body.speed), stepping: body.stepping === true, onLive: broadcast })
        launch(run, 'bench')
        void run.done.then(({ recording }) => store.addRun(recording))
        return run
      })
      return json(res, 200, { run: run.id })
    }
    if (action === 'POST checks') {
      if (current?.mode === 'day') throw new HttpError(409, 'The diner is open. Run your checks when the day is over.')
      if (checking) throw new HttpError(409, 'Your checks are already running.')
      checking = true
      try {
        await guarded(day, () => {})
        return json(res, 200, { results: await runChecks(day, dirOf(day)) })
      } catch (error) {
        if (error instanceof HttpError) throw error
        throw new HttpError(422, error instanceof Error ? error.message : String(error))
      } finally { checking = false }
    }
    if (action === 'POST hand') {
      const { won } = await bodyOf(req)
      const result = won === true ? addHandWin(store.save, day.info.id) : { save: store.save, coins: 0 }
      if (result.coins) store.update(result.save)
      return json(res, 200, result satisfies { save: Save; coins: number })
    }
    return json(res, 404, { error: 'Not found' })
  }

  function page(req: IncomingMessage, res: ServerResponse, url: URL) {
    if (!existsSync(DIST)) return json(res, 503, { error: 'The game is not built yet. Run: npm run build' })
    const path = normalize(join(DIST, decodeURIComponent(url.pathname)))
    const file = path.startsWith(DIST + sep) && existsSync(path) && statSync(path).isFile() ? path : join(DIST, 'index.html')
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': url.pathname.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-store' })
    createReadStream(file).pipe(res)
  }

  let vite: import('vite').ViteDevServer | null = null
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', `http://localhost:${port}`)
      const isApi = url.pathname.startsWith('/api/')
      if (!isAllowed(req, port)) return json(res, 403, { error: 'Not allowed' })
      if (isApi) return await api(req, res, url)
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Not allowed' })
      if (vite) return vite.middlewares(req, res)
      page(req, res, url)
    } catch (error) {
      if (res.headersSent) return res.end()
      if (error instanceof HttpError) return json(res, error.status, { error: error.message, ...error.body })
      console.error(error)
      json(res, 500, { error: error instanceof Error ? error.message : String(error) })
    }
  })
  if (dev) {
    const { createServer: createVite } = await import('vite')
    vite = await createVite({ root: join(ROOT, 'web'), server: { middlewareMode: true, ws: { server } }, appType: 'spa' })
  }
  const detachLsp = attachLsp(server, port)
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve) })
  return {
    port,
    async close() {
      current?.run.stop('The game was closed.')
      detachLsp()
      for (const res of listeners) res.end()
      await vite?.close()
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
    },
  }
}
