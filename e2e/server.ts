/** Serves the built page with an empty player folder. */
import { rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

rmSync(fileURLToPath(new URL('../.sandbox/e2e', import.meta.url)), { recursive: true, force: true })
await import('../server/main.ts')
