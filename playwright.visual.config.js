import { defineConfig, devices } from '@playwright/test';

/**
 * Visual regression: screenshots of the key screens compared with the ones committed in tests/visual/__screenshots__.
 * Fonts and emoji are drawn by the system, so the screenshots are made and checked only in the official Playwright
 * image — the same one as the e2e job in CI (`npm run test:visual:docker`, `npm run test:visual:update`).
 */
const PORT = 4174;

export default defineConfig({
  testDir: 'tests/visual',
  testMatch: '**/*.visual.js',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // one set of screenshots for the one image: no platform in the name
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      // the same image draws the same pixels: a few for anti-aliasing at the edges of shapes, no more — a ratio of the
      // whole page would let a small change through (0.2 % of a desktop screen is 1800 pixels)
      maxDiffPixels: 100,
    },
  },
  use: {
    baseURL: `http://localhost:${PORT}/`,
    locale: 'uk-UA',
    timezoneId: 'Europe/Kyiv',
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
