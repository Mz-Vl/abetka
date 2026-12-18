import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

const BLUE = 'rgb(30, 91, 184)';
const RED = 'rgb(198, 47, 47)';
const GREEN = 'rgb(26, 122, 66)';
const INK = 'rgb(34, 40, 49)';
const WHITE = 'rgb(255, 255, 255)';

const style = (loc, ...props) => loc.evaluate((el, list) => {
  const cs = getComputedStyle(el);
  return Object.fromEntries(list.map((p) => [p, cs[p]]));
}, props);

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('abetka-reading-own-v1', JSON.stringify({ syllables: ['ма'] }));
    localStorage.setItem('abetka-settings-v1', JSON.stringify({ readingLetters: 'own' }));
  });
});

test('the syllable is magnets: white tiles that fill with the letter colour as it is read', async ({ page }) => {
  await page.goto('/#/reading');
  const tiles = page.locator('#blend-syl .blend-letter');
  await expect(tiles).toHaveText(['м', 'а']);
  const letters = tiles.locator('.blend-letter-ch');

  const m = await style(tiles.first(), 'fontFamily', 'backgroundColor', 'backgroundImage', 'backgroundSize');
  expect(m.fontFamily.split(',')[0].replace(/"/g, '')).toBe('Rubik');
  expect(m.backgroundColor).toBe(WHITE);
  expect(m.backgroundImage).toContain(BLUE);
  expect(m.backgroundSize).toMatch(/^0% 100%/);
  expect((await style(tiles.nth(1), 'backgroundImage')).backgroundImage).toContain(RED);
  // the letter: dark on the white tile, white where the colour has come
  const ch = await style(letters.first(), 'backgroundColor', 'backgroundImage', 'backgroundSize', 'color');
  expect(ch.backgroundColor).toBe(INK);
  expect(ch.backgroundImage).toContain(WHITE);
  expect(ch.backgroundSize).toMatch(/^0% 100%/);
  expect(ch.color).toBe('rgba(0, 0, 0, 0)');

  await page.locator('#blend-track').focus();
  await page.keyboard.press('End');
  await expect(page.locator('#hint-text-reading')).toContainText('Правильно');
  for (const el of [tiles.first(), tiles.nth(1), letters.first(), letters.nth(1)]) {
    expect((await style(el, 'backgroundSize')).backgroundSize).toMatch(/^100% 100%/);
  }
});

test('the round strip: the syllable now is dark, a read one has a green outline, the rest are dashed', async ({ page }) => {
  await page.goto('/#/reading');
  const items = page.locator('#blend-round li');
  const now = await style(items.first(), 'backgroundColor', 'color');
  expect(now).toEqual({ backgroundColor: INK, color: WHITE });
  expect((await style(items.nth(1), 'borderTopStyle')).borderTopStyle).toBe('dashed');
  await page.locator('#blend-track').focus();
  await page.keyboard.press('End');
  await expect(items.first()).toHaveClass(/read/);
  const read = await style(items.first(), 'borderTopStyle', 'borderTopColor', 'color');
  expect(read).toEqual({ borderTopStyle: 'solid', borderTopColor: GREEN, color: GREEN });
});

test('source letters and picked letters are small magnets; letters off the board are dashed', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('abetka-settings-v1', JSON.stringify({ readingLetters: 'learned' })));
  await page.goto('/#/reading');
  const chip = page.locator('#blend-from-letters .blend-from-chip.is-consonant').first();
  const c = await style(chip, 'backgroundColor', 'color', 'fontFamily', 'boxShadow');
  expect(c.backgroundColor).toBe(BLUE);
  expect(c.color).toBe(WHITE);
  expect(c.fontFamily.split(',')[0].replace(/"/g, '')).toBe('Rubik');
  expect(c.boxShadow).toContain('rgb(18, 58, 120)');
  expect((await style(page.locator('#blend-from-letters .blend-from-chip.is-vowel').first(), 'backgroundColor')).backgroundColor).toBe(RED);

  await page.locator('#btn-source-reading').click();
  const on = await style(page.locator('.blend-pick-letter[aria-pressed="true"].is-vowel').first(), 'backgroundColor', 'color');
  expect(on).toEqual({ backgroundColor: RED, color: WHITE });
  const off = await style(page.locator('.blend-pick-letter[aria-pressed="false"]').first(), 'backgroundColor', 'borderTopStyle');
  expect(off).toEqual({ backgroundColor: WHITE, borderTopStyle: 'dashed' });
});
