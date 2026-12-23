import { defineConfig } from 'vitest/config'

// Each day test starts real kitchen processes, so only a few may run at once.
export default defineConfig({
  test: { include: ['tests/**/*.test.ts', 'web/src/**/*.test.ts'], testTimeout: 60_000, maxConcurrency: 5, maxWorkers: 3 },
})
