import { expect, test } from '@playwright/test';
import { digitUrl, letterUrl, stubSpeech } from './helpers.js';

const INK = 'rgb(34, 40, 49)';
const WHITE = 'rgb(255, 255, 255)';
const FRAME = 'rgb(197, 203, 209)';
const GREEN = 'rgb(26, 122, 66)';
const GREEN_BG = 'rgb(228, 244, 234)';
const RED = 'rgb(198, 47, 47)';
const MATH = 'rgb(31, 122, 53)';
const BLUE_LIGHT = 'rgb(219, 231, 248)';
const BLUE_TEXT = 'rgb(26, 79, 159)';

const css = (loc, prop, pseudo = null) => loc.evaluate((el, [p, ps]) => getComputedStyle(el, ps)[p], [prop, pseudo]);

const LESSON = { lessons: [{ id: 'l1', name: 'Тиждень 1', letters: ['А', 'М'], words: ['мама'] }], activeId: 'l1' };

test.beforeEach(async ({ page }) => stubSpeech(page));

test('letter screen: the lesson strip is green like the other lesson cards; steps to come are white dots in the frame', async ({ page }) => {
  await page.addInitScript((l) => localStorage.setItem('abetka-lessons-v1', JSON.stringify(l)), LESSON);
  await page.goto(letterUrl('А'));
  const strip = page.locator('#lesson-banner');
  await expect(strip).toBeVisible();
  expect(await css(strip, 'backgroundImage')).toBe('none');
  expect(await css(strip, 'backgroundColor')).toBe(GREEN_BG);
  expect(await css(strip, 'borderTopColor')).toBe(GREEN);
  const later = page.locator('.step[data-step="words"] .step-dot');
  expect(await css(later, 'backgroundColor')).toBe(WHITE);
  expect(await css(later, 'boxShadow')).toContain(FRAME);
});

test('the pairs game: the cards are pinned to the board; a wrong one is outlined red, the right one green', async ({ page }) => {
  await page.goto(letterUrl('А', 'game'));
  const options = page.locator('#panel-stage-game .option-btn');
  await expect(options.first()).toBeVisible();
  expect(await css(options.first(), 'backgroundColor')).toBe(WHITE);
  expect(await css(options.first(), 'borderTopColor')).toBe(INK);
  expect(await css(options.first(), 'boxShadow')).toContain(FRAME);
  let sawWrong = false;
  const n = await options.count();
  for (let i = 0; i < n; i++) {
    const btn = options.nth(i);
    await btn.click();
    if (await btn.evaluate((el) => el.classList.contains('correct'))) {
      expect(await css(btn, 'borderTopColor')).toBe(GREEN);
      await expect.poll(() => css(btn, 'backgroundColor')).toBe(GREEN_BG);
      break;
    }
    // the red outline shows for a moment
    if (await btn.evaluate((el) => el.classList.contains('wrong'))) {
      expect(await css(btn, 'borderTopColor')).toBe(RED);
      await expect.poll(() => css(btn, 'boxShadow')).toBe('none');
      sawWrong = true;
    }
  }
  await expect(options.locator('xpath=self::*[contains(@class, "correct")]')).toHaveCount(1);
  // shuffled: when the right one came first no wrong one was tried
  if (!sawWrong) test.info().annotations.push({ type: 'note', description: 'the right card came first' });
});

test('maths: the counting dots are the maths green; the number line start is a light-blue magnet', async ({ page }) => {
  await page.goto(digitUrl(3));
  const dot = page.locator('#digit-count .count-dot').first();
  await expect(dot).toBeVisible();
  expect(await css(dot, 'backgroundColor')).toBe(MATH);
  await page.goto('/#/math/line');
  const start = page.locator('.line-svg .line-number.start');
  await expect(start).toHaveCount(1);
  expect(await css(start.locator('.line-number-bg'), 'fill')).toBe(BLUE_LIGHT);
  expect(await css(start.locator('text'), 'fill')).toBe(BLUE_TEXT);
});

test('examples: a wrong answer is crossed out in the red magnet colour', async ({ page }) => {
  await page.goto('/#/math/examples');
  const m = (await page.locator('#ex-equation').textContent()).match(/^(\d+) ([+−]) (\d+) = \?$/);
  const answer = m[2] === '+' ? +m[1] + +m[3] : +m[1] - +m[3];
  const btn = page.locator('#ex-pad .ex-answer:visible').nth(answer === 0 ? 1 : 0);
  await btn.click();
  await expect(btn).toHaveClass(/wrong/);
  expect(await css(btn, 'backgroundColor', '::after')).toBe(RED);
});

test('the new lesson dialog: a picked letter has a green outline and tick', async ({ page }) => {
  await page.goto('/#/lessons');
  await page.locator('#btn-lesson-new').click();
  const letter = page.getByRole('dialog', { name: 'Новий урок' }).locator('#lesson-letters button', { hasText: /^А$/ });
  await letter.click();
  await expect(letter).toHaveClass(/picked/);
  expect(await css(letter, 'boxShadow')).toContain(GREEN);
  expect(await css(letter, 'backgroundColor', '::before')).toBe(GREEN);
});

test('reading exercises: square tiles with a picture; the open one is blue; on a phone two rows of three', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/#/reading/ladder');
  const tiles = page.locator('#screen-ladder .reading-modes .reading-mode');
  await expect(tiles).toHaveCount(6);
  await expect(page.locator('#screen-ladder .reading-modes').getByRole('link', { name: 'Драбинка', exact: true })).toHaveAttribute('aria-current', 'page');
  // the picture is for the eye only: the link is named by its title
  await expect(tiles.locator('.mode-pic[aria-hidden="true"]')).toHaveCount(6);
  // the same on every reading screen
  await expect(page.locator('.reading-modes .mode-pic:not([aria-hidden="true"])')).toHaveCount(0);
  const srcs = await page.locator('.reading-modes .mode-picture img').evaluateAll((els) => els.map((e) => e.getAttribute('src')));
  expect(new Set(srcs)).toEqual(new Set(['img/words/kit.svg']));
  await expect(tiles.locator('.mode-picture img')).toHaveJSProperty('complete', true);
  expect(await tiles.locator('.mode-picture img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  const open = tiles.nth(1);
  const other = tiles.nth(0);
  expect(await css(open, 'backgroundColor')).toBe(BLUE_LIGHT);
  expect(await css(open, 'borderTopColor')).toBe('rgb(30, 91, 184)');
  expect(await css(other, 'backgroundColor')).toBe(WHITE);
  expect(await css(other, 'borderTopColor')).toBe(FRAME);
  expect(await css(other, 'boxShadow')).toContain(FRAME);
  const boxes = await tiles.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ top: Math.round(r.top), w: r.width, h: r.height })));
  for (const [i, b] of boxes.entries()) {
    expect(b.top).toBe(boxes[i < 3 ? 0 : 3].top);
    // squarish: no taller than 1.4 of its width
    expect(b.h / b.w).toBeLessThan(1.4);
  }
  // the titles stay whole words (no «Картин-ки»)
  const lines = await tiles.locator('.mode-name').evaluateAll((els) => els.map((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
  }));
  expect(lines[3], 'Картинки').toBe(1);
});
