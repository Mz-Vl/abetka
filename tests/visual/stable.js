import { expect } from '@playwright/test';
import { stubSpeech } from '../e2e/helpers.js';

/** The first NUSH letters: enough for every reading exercise to have something to read. */
export const STAGES_1_2 = ['А', 'О', 'У', 'И', 'І', 'М', 'Н', 'В', 'Л', 'С', 'К', 'П', 'Р', 'Т', 'Е'];

/**
 * Makes a page draw the same pixels every time: the same «random» numbers (a seeded generator in place of
 * Math.random), a silent voice, and — once — the stores the screen reads (learned letters, settings, maths…).
 */
export async function stablePage(page, { learned = [], store = {}, seed = 7 } = {}) {
  await stubSpeech(page);
  await page.addInitScript(({ learned, store, seed }) => {
    let s = seed >>> 0;
    Math.random = () => {
      // mulberry32
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    if (sessionStorage.getItem('visual-seeded')) return;
    sessionStorage.setItem('visual-seeded', '1');
    if (learned.length) {
      localStorage.setItem('abetka-progress-v1', JSON.stringify(Object.fromEntries(learned.map((ch) => [ch, { upper: 3, lower: 3, game: [] }]))));
    }
    for (const [key, value] of Object.entries(store)) localStorage.setItem(key, JSON.stringify(value));
  }, { learned, store, seed });
}

/** Opens a screen and waits until it is still: the fonts loaded, the page scrolled to the top. */
export async function openStill(page, url) {
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => window.scrollTo(0, 0));
  // a frame for the last layout (the reveal of the work area scrolls on the next frame)
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.evaluate(() => window.scrollTo(0, 0));
}

/** The screenshot of the whole visible page; `mask` covers what changes by itself (a clock). */
export async function expectScreen(page, name, { mask = [], fullPage = false } = {}) {
  await expect(page).toHaveScreenshot(`${name}.png`, { mask: mask.map((sel) => page.locator(sel)), fullPage });
}
