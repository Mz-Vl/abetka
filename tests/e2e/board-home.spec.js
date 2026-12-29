import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

const BLUE = 'rgb(30, 91, 184)';
const INK = 'rgb(34, 40, 49)';
const GREY = 'rgb(236, 238, 236)';

const box = (loc) => loc.boundingBox();
const css = (loc, prop) => loc.evaluate((el, p) => getComputedStyle(el)[p], prop);
const font = (loc) => css(loc, 'fontFamily').then((f) => f.split(',')[0].replace(/"/g, '').trim());

test.beforeEach(async ({ page }) => stubSpeech(page));

for (const [screen, url, names] of [
  ['letters', '/', ['Писані літери', 'Схожі літери', 'Письмо', 'Чистомовки', 'Вимова']],
  ['maths', '/#/math', ['Цифри', 'Лічба', 'Сусіди числа', 'Порівняння', 'Числовий промінь', 'Приклади', 'Склад числа', 'Фігури', 'Таблиця Шульте']],
]) {
  test(`${screen}: every exercise is a tile on an inked card — a picture, then its name; «Продовжити» is a blue magnet`, async ({ page }) => {
    // a new pupil: today's session is the big button on both homes, «Почати з…» a quiet grey one under it
    await page.goto(url);
    const grid = page.locator('.screen:not([hidden]) .tile-groups');
    expect(await css(grid, 'borderTopStyle')).toBe('solid');
    expect(await css(grid, 'borderTopColor')).toBe(INK);
    const tiles = grid.locator('.tile');
    await expect(tiles.locator('.tile-name')).toHaveText(names);
    for (const tile of await tiles.all()) {
      // the magnets are a picture only: screen readers hear the name, not «Р А»
      const pic = tile.locator('.tile-pic');
      await expect(pic).toHaveAttribute('aria-hidden', 'true');
      expect(await pic.locator('.magnet, .magnet-grid, .line-pic').count()).toBeGreaterThan(0);
      const [p, n] = await Promise.all([pic, tile.locator('.tile-name')].map(box));
      expect(p.y + p.height).toBeLessThanOrEqual(n.y + 1);
    }
    expect(await css(page.locator('.screen:not([hidden]) .continue-btn'), 'backgroundColor')).toBe(GREY);
    // once the session is done it is the blue magnet
    await page.evaluate(() => document.querySelector('.screen:not([hidden])').classList.remove('daily-first'));
    await expect.poll(() => css(page.locator('.screen:not([hidden]) .continue-btn'), 'backgroundColor')).toBe(BLUE);
  });
}

test('wide screens: the groups and their tiles stand side by side; the letters card spans the whole row', async ({ page }) => {
  test.skip(page.viewportSize().width < 700, 'phones put three tiles in a row');
  await page.goto('/');
  const tiles = await page.locator('#screen-home .tile').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
  expect(new Set(tiles.map((t) => Math.round(t.y))).size).toBe(1);
  const letters = await box(page.locator('section.card:has(#home-title)'));
  expect(letters.width).toBeGreaterThan(tiles[0].width * 2.5);
});

test('the current tab has its icon in a pill; the others do not', async ({ page }) => {
  await page.goto('/#/math');
  const pill = (name) => css(page.locator('.tab', { hasText: name }).locator('svg'), 'backgroundColor');
  await expect.poll(() => pill('Математика')).toBe('rgb(219, 231, 248)');  // after the colour transition
  expect(await pill('Літери')).toBe('rgba(0, 0, 0, 0)');
});

test('letter chips are magnets: Rubik, with an edge in their colour', async ({ page }) => {
  await page.goto('/');
  const chip = page.locator('.letter-chip-btn.type-consonant').first();
  expect(await font(chip)).toBe('Rubik');
  expect(await css(chip, 'boxShadow')).toContain('rgb(195, 214, 241)');
});
