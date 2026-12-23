import { spawn } from 'node:child_process'
import { startApp } from './app.ts'

const port = Number(process.env.PORT ?? 4747)
try {
  const app = await startApp({ port, dev: process.argv.includes('--dev') })
  console.log(`Robot Diner is open: http://localhost:${port}`)
  if (process.argv.includes('--open') && process.env.BROWSER !== 'none') openBrowser(`http://localhost:${port}`)
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void app.close().finally(() => process.exit(0)))
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error
  console.error(`Port ${port} is busy. Is the diner already open at http://localhost:${port}? You can also pick another one: PORT=4800 npm run dev`)
  process.exit(1)
}

/** A nicety only. Without a browser to open, the address above is enough. */
function openBrowser(url: string) {
  const [command, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]]
  spawn(command as string, args as string[], { stdio: 'ignore', detached: true }).on('error', () => {}).unref()
}
