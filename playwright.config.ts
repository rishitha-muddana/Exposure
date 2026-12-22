import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:3249'
export default defineConfig({
  testDir: 'tests',
  testMatch: /.*\.spec\.ts/,
  timeout: 40000,
  expect: { timeout: 5000 },
  workers: 2,
  reporter: 'list',
  use: {
    baseURL,
    channel: process.env.PW_CHANNEL || undefined,
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm start -- -p 3249 -H 127.0.0.1',
    url: baseURL,
    timeout: 45000,
    reuseExistingServer: false,
  },
})
