import { defineConfig, devices } from '@playwright/test'

const port = 5279
const baseURL = `http://127.0.0.1:${port}`
const desktopViewport = { width: 1440, height: 900 }
const mobileOnly = '**/mobile.spec.ts'
const chromiumOnly = '**/clipboard.spec.ts'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  workers: 2,
  forbidOnly: true,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    locale: 'en-US',
    timezoneId: 'UTC',
    actionTimeout: 10_000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: mobileOnly,
      use: { ...devices['Desktop Chrome'], viewport: desktopViewport }
    },
    {
      name: 'firefox',
      testIgnore: [mobileOnly, chromiumOnly],
      use: { ...devices['Desktop Firefox'], viewport: desktopViewport }
    },
    {
      name: 'webkit',
      testIgnore: [mobileOnly, chromiumOnly],
      use: { ...devices['Desktop Safari'], viewport: desktopViewport }
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
      grep: /@mobile/
    }
  ],
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false
  }
})
