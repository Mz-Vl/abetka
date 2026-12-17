import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // COVERAGE=1: the pages record which lines of the app ran (tests/e2e/fixtures.js), reported in coverage/e2e/
  globalSetup: process.env.COVERAGE ? './tests/e2e/coverage-setup.js' : undefined,
  globalTeardown: process.env.COVERAGE ? './tests/e2e/coverage-teardown.js' : undefined,
  use: {
    baseURL: `http://localhost:${PORT}/`,
    locale: 'uk-UA',
    trace: 'off',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'node scripts/serve.mjs',
    env: { PORT: String(PORT) },
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
});
