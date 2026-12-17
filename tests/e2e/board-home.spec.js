import { expect, test } from '@playwright/test';
import { stubSpeech } from './helpers.js';

const BLUE = 'rgb(30, 91, 184)';
const INK = 'rgb(34, 40, 49)';

const box = (loc) => loc.boundingBox();
const css = (loc, prop) => loc.evaluate((el, p) => getComputedStyle(el)[p], prop);
const font = (loc) => css(loc, 'fontFamily').then((f) => f.split(',')[0].replace(/"/g, '').trim());

test.beforeEach(async ({ page }) => stubSpeech(page));

for (const [screen, url, cards] of [
  ['letters', '/', ['tw-card-title', 'sf-card-title', 'reading-card-title']],
  ['maths', '/#/math', ['line-card-title', 'examples-card-title', 'compare-card-title', 'bonds-card-title', 'schulte-card-title']],
]) {
  test(`${screen}: every section is a tile with magnets, a hand-written title and a blue magnet button`, async ({ page }) => {
    await page.goto(url);
    for (const id of cards) {
      const card = page.locator(`.line-card:has(#${id})`);
      await expect(card).toBeVisible();
      expect(await css(card, 'borderTopStyle')).toBe('solid');
      expect(await css(card, 'borderTopColor')).toBe(INK);
      // the magnets are a picture only: screen readers hear the title, not «Р А»
      const magnets = card.locator('.card-magnets');
      await expect(magnets).toHaveAttribute('aria-hidden', 'true');
      expect(await magnets.locator('.magnet, .magnet-grid').count()).toBeGreaterThan(0);
      expect(await font(card.locator('.card-title'))).toBe('Pangolin');
      const btn = card.locator('.ctrl-btn');
      expect(await css(btn, 'backgroundColor')).toBe(BLUE);
      // the tile reads top to bottom: magnets, title, text, button
      const [m, t, x, b] = await Promise.all([magnets, card.locator('.card-title'), card.locator('.line-card-text'), btn].map(box));
      expect(t.y + t.height).toBeLessThanOrEqual(x.y + 1);
      expect(x.y + x.height).toBeLessThanOrEqual(b.y + 1);
      if (page.viewportSize().width < 700) {
        // phones: the magnets stand beside the title
        expect(m.x + m.width).toBeLessThanOrEqual(t.x);
        expect(Math.abs((m.y + m.height / 2) - (t.y + t.height / 2))).toBeLessThan(16);
      } else {
        expect(m.y + m.height).toBeLessThanOrEqual(t.y + 1);
      }
    }
  });
}

test('wide screens: the section tiles stand side by side; the letters card spans the whole row', async ({ page }) => {
  test.skip(page.viewportSize().width < 700, 'phones keep one column');
  await page.goto('/');
  const tiles = await Promise.all(['tw-card-title', 'sf-card-title', 'reading-card-title'].map((id) => box(page.locator(`.line-card:has(#${id})`))));
  expect(new Set(tiles.map((t) => Math.round(t.y))).size).toBe(1);
  const letters = await box(page.locator('section.card:has(#letters-title)'));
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
