import { expect, test } from '@playwright/test';
import { stubSpeech } from './helpers.js';

const BLUE = 'rgb(30, 91, 184)';
const GREEN = 'rgb(26, 122, 66)';
const INK = 'rgb(34, 40, 49)';
const WHITE = 'rgb(255, 255, 255)';

const css = (loc, prop) => loc.evaluate((el, p) => getComputedStyle(el)[p], prop);
const font = (loc) => css(loc, 'fontFamily').then((f) => f.split(',')[0].replace(/"/g, '').trim());

test.beforeEach(async ({ page }) => stubSpeech(page));

const exercises = [
  ['ladder', '#/reading/ladder', '#ladder-rungs', '#ladder-rungs .ladder-word'],
  ['by syllables', '#/reading/words', '#sw-word', '#sw-word .sw-syl'],
  ['pictures', '#/reading/pictures', '#pic-options', '#pic-word'],
  ['sentences', '#/reading/sentences', '#sent-words', '#sent-words .sent-word'],
];

for (const [name, url, work, word] of exercises) {
  test(`${name}: an ink-outlined card, the words in the magnet font, one centred column on a wide screen`, async ({ page }) => {
    await page.goto('/' + url);
    const card = page.locator('.screen:not([hidden]) .trainer-card');
    await expect(page.locator(word).first()).toBeVisible();
    expect(await css(card, 'borderTopColor')).toBe(INK);
    expect(await css(card, 'borderTopStyle')).toBe('solid');
    expect(await font(page.locator(word).first())).toBe('Rubik');

    // wide landscape screens used to leave the left half of the card empty
    const c = await card.boundingBox();
    const w = await page.locator(work).boundingBox();
    const hint = await card.locator('.hint-banner').boundingBox();
    expect(Math.abs((w.x + w.width / 2) - (c.x + c.width / 2))).toBeLessThan(30);
    expect(hint.width).toBeGreaterThan(c.width * 0.85);
  });
}

test('sentences: the word to read is outlined in blue, a read one in green, the rest are dashed', async ({ page }) => {
  await page.goto('/#/reading/sentences');
  const words = page.locator('#sent-words .sent-word');
  await expect(words.nth(0)).toHaveAttribute('data-state', 'active');
  expect(await css(words.nth(0), 'borderTopColor')).toBe(BLUE);
  expect(await css(words.nth(0), 'boxShadow')).toContain('rgb(22, 63, 128)');
  expect(await css(words.nth(1), 'borderTopStyle')).toBe('dashed');
  await words.nth(0).click();
  await expect(words.nth(0)).toHaveAttribute('data-state', 'read');
  expect(await css(words.nth(0), 'borderTopStyle')).toBe('solid');
  expect(await css(words.nth(0), 'borderTopColor')).toBe(GREEN);
  expect(await css(words.nth(0), 'backgroundColor')).toBe(WHITE);
});

test('pictures: white cards pinned to the board; the right one turns green', async ({ page }) => {
  await page.goto('/#/reading/pictures');
  const word = (await page.locator('#pic-word').getAttribute('aria-label')).replace('Слово: ', '').replace(/ - /g, '');
  const opt = page.locator(`#pic-options .pic-option[data-word="${word}"]`);
  expect(await css(opt, 'backgroundColor')).toBe(WHITE);
  expect(await css(opt, 'borderTopColor')).toBe(INK);
  await opt.click();
  await expect(opt).toHaveClass(/right/);
  await expect.poll(() => css(opt, 'borderTopColor')).toBe(GREEN);
});

test('ladder: the rung to read is a white tile outlined in blue with a dark edge', async ({ page }) => {
  await page.goto('/#/reading/ladder');
  const rung = page.locator('#ladder-rungs .ladder-rung:not(.read) .ladder-word').first();
  expect(await css(rung, 'backgroundColor')).toBe(WHITE);
  expect(await css(rung, 'borderTopColor')).toBe(BLUE);
  expect(await css(rung, 'boxShadow')).toContain('rgb(22, 63, 128)');
});
