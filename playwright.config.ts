import { defineConfig } from '@playwright/test'

const port = 4796
/** Tests play in their own folder, so they never touch your code or your stars. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  workers: 1,
  outputDir: 'test-results',
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
    // Set PLAYWRIGHT_CHROMIUM to use a browser you already have.
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [] },
  },
  webServer: { command: 'node --import tsx e2e/server.ts', url: `http://localhost:${port}/api/state`, reuseExistingServer: false, env: { PORT: String(port), DINER_SANDBOX: 'e2e' } },
})
