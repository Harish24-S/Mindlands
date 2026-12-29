import { defineConfig, devices } from '@playwright/test'

/**
 * Browser tests against the production build: `npm run build`, then `npm run test:e2e`.
 * First time only: `npx playwright install chromium` (add `webkit` for Safari's engine and set E2E_WEBKIT=1).
 */
const launchOptions = process.env.E2E_CHROME ? { executablePath: process.env.E2E_CHROME } : {}

export default defineConfig({
  testDir: 'e2e',
  timeout: 150_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, launchOptions } },
    // The height that is left on a phone with the address bar showing.
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 664 }, launchOptions } },
    ...(process.env.E2E_WEBKIT ? [{ name: 'iphone', use: { ...devices['iPhone 14'] } }] : []),
  ],
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true },
})
