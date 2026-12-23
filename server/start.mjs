// Starts the game for somebody who has just downloaded it. Plain JavaScript
// without new syntax, so that an old Node can still say what is wrong.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const stop = (text) => { console.error('\n' + text + '\n'); process.exit(1) }

const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 13)) stop(`Robot Diner needs Node 22.13 or newer. You have ${process.versions.node}. Get a new one at https://nodejs.org`)
if (!existsSync(join(root, 'node_modules/@mastra/core'))) stop('One thing is missing. Run this first:\n\n  npm install')

/** The newest change in a folder, so the page is only built when it has to be. */
function newest(dir) {
  let latest = 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'dist' || entry.name === 'node_modules') continue
    const path = join(dir, entry.name)
    latest = Math.max(latest, entry.isDirectory() ? newest(path) : statSync(path).mtimeMs)
  }
  return latest
}
const page = join(root, 'web/dist/index.html')
const built = existsSync(page) ? statSync(page).mtimeMs : 0
if (built < Math.max(newest(join(root, 'web')), newest(join(root, 'shared')), newest(join(root, 'campaign')))) {
  console.log('Building the diner. This happens once, and after updates.')
  const result = spawnSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', 'web', '--logLevel', 'warn'], { cwd: root, stdio: 'inherit' })
  if (result.status !== 0) stop('The page could not be built. The lines above say why.')
}

const args = ['--import', 'tsx', join(root, 'server/main.ts'), '--open', ...process.argv.slice(2)]
const server = spawn(process.execPath, args, { cwd: root, stdio: 'inherit' })
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))
server.on('exit', (code) => process.exit(code ?? 0))
