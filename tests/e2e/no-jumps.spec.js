import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

/** The page has stopped moving (it glides to the task once an exercise has loaded). */
async function pageStill(page) {
  let y = -1;
  await expect.poll(async () => {
    const now = await page.evaluate(() => window.scrollY);
    const still = now === y;
    y = now;
    return still;
  }, { intervals: [150] }).toBe(true);
}

test.describe('The page does not jump', () => {
  test.describe('on the narrowest phone (320 px)', () => {
    test.use({ viewport: { width: 320, height: 568 } });

    test('no screen is wider than the phone (a phone zooms such a page out, then back at a tap)', async ({ page }) => {
      const wide = [];
      // the screens with a row of switches: the letter's modes, «Будиночок / Терези», the theme
      for (const url of ['/#/', '/#/letter/М/upper', '/#/letter/М/lower', '/#/math/3', '/#/math/bonds', '/#/math/scales', '/#/reading', '/#/write', '/#/settings', '/#/parents']) {
        await page.goto(url);
        await pageStill(page);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (over > 0) wide.push(`${url} +${over}px`);
      }
      expect(wide).toEqual([]);
    });

    test('scrolled to the end, a hint getting shorter does not pull the page up; a new screen lets the height go', async ({ page }) => {
      await page.goto('/#/math/schulte');
      await pageStill(page);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await pageStill(page);
      const y = await page.evaluate(() => window.scrollY);
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      // a wrong number: «Ні, це 5.» — the hint of two lines becomes one
      await page.locator('#schulte-grid .schulte-cell[data-n="5"]').click();
      await expect(page.locator('#hint-text-schulte')).toContainText('Ні');
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => window.scrollY)).toBe(y);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
      // another screen: the held height goes
      await page.goto('/#/math');
      await expect.poll(() => page.locator('#main').evaluate((el) => el.style.minHeight)).toBe('');
    });
  });
});
