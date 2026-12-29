import { expect, test } from './fixtures.js';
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
const FILL = 'rgb(236, 238, 236)';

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

test('reading exercises: a switcher, not tiles — a grey track, the open one raised and blue; on a phone one low row of six', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/#/reading/ladder');
  const modes = page.locator('#screen-ladder .reading-modes');
  const tiles = modes.locator('.reading-mode');
  await expect(tiles).toHaveCount(6);
  await expect(modes.getByRole('link', { name: 'Драбинка', exact: true })).toHaveAttribute('aria-current', 'page');
  // the picture is for the eye only: the link is named by its title
  await expect(tiles.locator('.mode-pic[aria-hidden="true"]')).toHaveCount(6);
  // the same on every reading screen
  await expect(page.locator('.reading-modes .mode-pic:not([aria-hidden="true"])')).toHaveCount(0);
  const srcs = await page.locator('.reading-modes .mode-picture img').evaluateAll((els) => els.map((e) => e.getAttribute('src')));
  expect(new Set(srcs)).toEqual(new Set(['img/words/kit.svg']));
  await expect(tiles.locator('.mode-picture img')).toHaveJSProperty('complete', true);
  expect(await tiles.locator('.mode-picture img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  // one track; the open exercise is a raised white segment with blue text and a blue edge, the others lie on the track
  expect(await css(modes, 'backgroundColor')).toBe(FILL);
  const open = tiles.nth(1);
  const other = tiles.nth(0);
  expect(await css(open, 'backgroundColor')).toBe(WHITE);
  expect(await css(open, 'color')).toBe(BLUE_TEXT);
  expect(await css(open, 'boxShadow')).toContain('rgb(30, 91, 184)');
  expect(await css(other, 'backgroundColor')).toBe('rgba(0, 0, 0, 0)');
  expect(await css(other, 'boxShadow')).toBe('none');
  // one row, low: the exercise fits under it
  const boxes = await tiles.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ top: Math.round(r.top), h: r.height })));
  for (const b of boxes) {
    expect(b.top).toBe(boxes[0].top);
    expect(b.h).toBeLessThanOrEqual(64);
  }
  // the titles stay whole words (no «Картин-ки»)
  const lines = await tiles.locator('.mode-name').evaluateAll((els) => els.map((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
  }));
  expect(lines[3], 'Картинки').toBe(1);
});

test('reading: the page opens with the switcher in sight when the exercise fits under it (a phone)', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  for (const url of ['/#/reading', '/#/reading/dictation']) {
    await page.goto(url);
    const screen = page.locator('.screen:not([hidden])');
    await expect(screen.locator('.trainer-card')).toBeVisible();
    // once the page has scrolled to the task: «Далі» above the tab bar, the switcher under the header
    await expect.poll(() => page.evaluate(() => {
      const s = document.querySelector('.screen:not([hidden])');
      const header = document.querySelector('.app-bar').getBoundingClientRect();
      const tabs = document.querySelector('.tab-bar').getBoundingClientRect();
      const modes = s.querySelector('.reading-modes').getBoundingClientRect();
      const next = s.querySelector('.stage-panel .btn-next').getBoundingClientRect();
      return { modesInSight: modes.top >= header.bottom - 1, nextInSight: next.bottom <= tabs.top + 1 };
    }), { message: url }).toEqual({ modesInSight: true, nextInSight: true });
  }
});
