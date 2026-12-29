import { test } from '@playwright/test';
import { STAGES_1_2, expectScreen, openStill, stablePage } from './stable.js';

/**
 * The key screens, as a child and a parent see them, on a desktop and a phone. A change of the look shows up as a
 * diff in the report; when it is meant, the screenshots are made again (`npm run test:visual:update`).
 */
const SCREENS = [
  // [name, url, what the screen needs, options]
  ['home', '/#/', {}],
  ['home-progress', '/#/', { learned: STAGES_1_2.slice(0, 8) }],
  ['reading-syllables', '/#/reading', { learned: STAGES_1_2 }],
  ['reading-ladder', '/#/reading/ladder', { learned: STAGES_1_2 }],
  ['reading-words', '/#/reading/words', { learned: STAGES_1_2 }],
  ['reading-pictures', '/#/reading/pictures', { learned: STAGES_1_2 }],
  ['reading-sentences', '/#/reading/sentences', { learned: STAGES_1_2 }],
  ['reading-dictation', '/#/reading/dictation', { learned: STAGES_1_2 }],
  ['reading-pick-words', '/#/reading/pick/words', {}],
  ['write', '/#/write', {}],
  ['write-words', '/#/write', { learned: STAGES_1_2, store: { 'abetka-settings-v1': { writeKind: 'words' } } }],
  ['math', '/#/math', {}],
  ['digits', '/#/math/digits', {}],
  ['math-count', '/#/math/count', {}],
  ['math-neighbors', '/#/math/neighbors', {}],
  ['math-shapes', '/#/math/shapes', {}],
  ['math-examples', '/#/math/examples', {}],
  ['math-compare', '/#/math/compare', {}],
  ['math-bonds', '/#/math/bonds', {}],
  ['math-schulte', '/#/math/schulte', {}, { mask: ['#schulte-time'] }],
  ['parents', '/#/parents', {}],
  ['lessons', '/#/lessons', {}],
  ['own', '/#/own', {}],
  ['sounds', '/#/sounds', {}],
  ['settings', '/#/settings', {}],
  ['stats-empty', '/#/stats', {}],
  ['stats', '/#/stats', {
    learned: STAGES_1_2.slice(0, 6),
    store: {
      'abetka-math-v1': { digits: { 1: { stars: 3, times: 2 } }, line: 4, count: { solved: 8, firstTry: 3, best: 2 }, examples: { solved: 12, firstTry: 10, best: 6 } },
      'abetka-self-check-v1': { ladder: { easy: 1, practice: 3 }, blend: { easy: 4, practice: 0 } },
    },
  }],
];

test.describe('visual: the key screens', () => {
  for (const [name, url, setup, opts = {}] of SCREENS) {
    test(name, async ({ page }) => {
      await stablePage(page, setup);
      await openStill(page, url);
      await expectScreen(page, name, opts);
    });
  }

  test('the end of a reading round: «Як тобі було?» and «Що далі?»', async ({ page }) => {
    // keepVisible scrolls smoothly, and a click can cut that scroll short at a different point each run: no motion
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await stablePage(page, { learned: STAGES_1_2 });
    await openStill(page, '/#/reading/pictures');
    const total = Number((await page.locator('#pic-count').textContent()).split('/')[1]);
    for (let i = 0; i < total; i++) {
      const word = (await page.locator('#pic-word').textContent()).trim();
      await page.locator(`#pic-options [data-word="${word}"]`).click();
      if (i < total - 1) await page.locator('#btn-next-pic').click();
    }
    await page.getByRole('button', { name: '😊 Легко' }).click();
    // the same view each run, whatever the clicks scrolled: the bottom of the page, where the choice is
    await page.evaluate(() => new Promise((r) => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      requestAnimationFrame(() => requestAnimationFrame(r));
    }));
    await expectScreen(page, 'reading-round-end');
  });

  test('«Що читаємо» opened on «Склади»: the choice, the letters, the kinds', async ({ page }) => {
    await stablePage(page, { learned: STAGES_1_2 });
    await openStill(page, '/#/reading');
    await page.locator('#btn-source-reading').click();
    await page.locator('#btn-source-reading').scrollIntoViewIfNeeded();
    await expectScreen(page, 'reading-source-open');
  });

  test('dark theme: home and maths', async ({ page }) => {
    await stablePage(page, { store: { 'abetka-settings-v1': { theme: 'dark' } } });
    await openStill(page, '/#/');
    await expectScreen(page, 'dark-home');
    await openStill(page, '/#/math/shapes');
    await expectScreen(page, 'dark-math-shapes');
  });
});
