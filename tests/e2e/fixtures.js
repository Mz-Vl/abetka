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
    await use(page);
    if (!record) return;
    // a page the test has closed itself has nothing to give back
    const entries = await page.coverage.stopJSCoverage().catch(() => null);
    if (Array.isArray(entries) && entries.length) await addCoverage(entries);
  },
});

export { expect };
