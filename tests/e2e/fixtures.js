/**
 * The e2e tests import `test` and `expect` from here, not from @playwright/test: with COVERAGE=1 every page records
 * which lines of the app's JavaScript ran (Chromium's V8 coverage), and tests/e2e/coverage.js puts it all together.
 */
import { test as base, expect } from '@playwright/test';
import { addCoverage, COVERAGE_ON } from './coverage.js';

export const test = base.extend({
  page: async ({ page, browserName }, use) => {
    const record = COVERAGE_ON && browserName === 'chromium';
    if (record) await page.coverage.startJSCoverage({ resetOnNavigation: false });
    // an exercise is loaded when its screen first opens (body[aria-busy] meanwhile): a test goes on once it is there
    for (const name of ['goto', 'reload']) {
      const original = page[name].bind(page);
      page[name] = async (...args) => {
        const response = await original(...args);
        await settled(page);
        return response;
      };
    }
    await use(page);
    if (!record) return;
    // a page the test has closed itself has nothing to give back
    const entries = await page.coverage.stopJSCoverage().catch(() => null);
    if (Array.isArray(entries) && entries.length) await addCoverage(entries);
  },
});

/**
 * After a navigation of the app: its route is drawn (a hash change comes a moment later) and nothing is loading.
 * No timers of the page are used: a test may have stopped its clock.
 */
export async function settled(page) {
  if (!/^https?:/.test(page.url())) return;
  await page.waitForFunction(() => document.body?.dataset.route === location.hash && !document.body.hasAttribute('aria-busy'), null, { polling: 20 });
}

export { expect };
