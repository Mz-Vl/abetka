import { expect, test } from '@playwright/test';
import { stubSpeech } from './helpers.js';

const INK = 'rgb(34, 40, 49)';
const WHITE = 'rgb(255, 255, 255)';
const BLUE = 'rgb(30, 91, 184)';
const BLUE_EDGE = 'rgb(22, 63, 128)';
const FRAME = 'rgb(197, 203, 209)';
const GREEN = 'rgb(26, 122, 66)';
const GREEN_BG = 'rgb(228, 244, 234)';

const css = (loc, prop) => loc.evaluate((el, p) => getComputedStyle(el)[p], prop);
const font = (loc) => css(loc, 'fontFamily').then((f) => f.split(',')[0].replace(/"/g, '').trim());

test.beforeEach(async ({ page }) => stubSpeech(page));

test('settings: the cards sit on the board, outlined in marker ink', async ({ page }) => {
  await page.goto('/#/settings');
  const card = page.locator('#screen-settings .card').first();
  await expect(card).toBeVisible();
  expect(await css(card, 'borderTopColor')).toBe(INK);
  expect(await css(card, 'borderTopWidth')).toBe('2px');
  expect(await css(card, 'boxShadow')).toContain(FRAME);
  // the home hero stays a bare heading, not a card
  await page.goto('/#/');
  expect(await css(page.locator('.home-hero').first(), 'borderTopWidth')).toBe('0px');
});

test('own syllables: empty dashed places to fill; a picked one is a blue magnet', async ({ page }) => {
  await page.goto('/#/reading/pick');
  const syl = (t) => page.locator('#pick-grid').getByRole('button', { name: t, exact: true });
  expect(await css(syl('ма'), 'borderTopStyle')).toBe('dashed');
  expect(await css(syl('ма'), 'backgroundColor')).toBe(WHITE);
  expect(await font(syl('ма'))).toBe('Rubik');
  await syl('ма').click();
  await expect(syl('ма')).toHaveAttribute('aria-pressed', 'true');
  expect(await css(syl('ма'), 'borderTopStyle')).toBe('solid');
  expect(await css(syl('ма'), 'backgroundColor')).toBe(BLUE);
  expect(await css(syl('ма'), 'boxShadow')).toContain(BLUE_EDGE);
  const chip = page.getByRole('group', { name: 'Вибрані склади' }).getByRole('button').first();
  expect(await css(chip, 'borderTopLeftRadius')).toBe('10px');
  expect(await css(chip, 'boxShadow')).toContain(BLUE_EDGE);
  expect(await font(chip)).toBe('Rubik');
});

test('own words and sentences: dashed places; a picked one gets a blue frame with an edge', async ({ page }) => {
  await page.goto('/#/reading/pick/words');
  const word = page.locator('#pickw-grid .pickw-word').first();
  expect(await css(word, 'borderTopStyle')).toBe('dashed');
  expect(await css(word, 'backgroundColor')).toBe(WHITE);
  expect(await font(word)).toBe('Rubik');
  await word.click();
  await expect(word).toHaveAttribute('aria-pressed', 'true');
  expect(await css(word, 'borderTopColor')).toBe(BLUE);
  expect(await css(word, 'borderTopWidth')).toBe('3px');
  expect(await css(word, 'boxShadow')).toContain(BLUE_EDGE);

  await page.goto('/#/reading/pick/sentences');
  const sentence = page.locator('.picks-sentence').first();
  expect(await css(sentence, 'borderTopStyle')).toBe('dashed');
  await sentence.click();
  await expect(sentence).toHaveAttribute('aria-pressed', 'true');
  expect(await css(sentence, 'borderTopColor')).toBe(BLUE);
  expect(await css(sentence, 'boxShadow')).toContain(BLUE_EDGE);
  // a chosen sentence is read, not a letter magnet: plain text font
  expect(await font(page.locator('#picks-chosen .pick-chip').first())).toBe('Nunito');
});

test('чистомовки: the letter chips are magnets; the open one is blue', async ({ page }) => {
  await page.goto('/#/say');
  const chips = page.locator('#tw-chips .tw-chip');
  const open = chips.first();
  const other = chips.nth(1);
  await expect(open).toHaveAttribute('aria-pressed', 'true');
  expect(await css(other, 'backgroundColor')).toBe(WHITE);
  expect(await css(other, 'borderTopColor')).toBe(INK);
  expect(await css(other, 'boxShadow')).toContain(FRAME);
  expect(await font(other)).toBe('Rubik');
  expect(await css(open, 'backgroundColor')).toBe(BLUE);
  expect(await css(open, 'boxShadow')).toContain(BLUE_EDGE);
});

test('чистомовки: the rhyme numbers are round magnets; the open one is blue, a said one green and ticked', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('abetka-tongue-v1', JSON.stringify({ done: { 'М1': 1 } })));
  await page.goto('/#/say/м/2');
  const nums = page.locator('#tw-rhymes .tw-rhyme');
  const [said, open, other] = [nums.nth(0), nums.nth(1), nums.nth(2)];
  await expect(open).toHaveAttribute('aria-pressed', 'true');
  expect(await css(other, 'backgroundColor')).toBe(WHITE);
  expect(await css(other, 'borderTopColor')).toBe(INK);
  expect(await css(other, 'borderTopLeftRadius')).toBe('50%');
  expect(await css(other, 'boxShadow')).toContain(FRAME);
  expect(await font(other)).toBe('Rubik');
  expect(await css(open, 'backgroundColor')).toBe(BLUE);
  expect(await css(open, 'boxShadow')).toContain(BLUE_EDGE);
  expect(await css(said, 'backgroundColor')).toBe(GREEN_BG);
  expect(await css(said, 'borderTopColor')).toBe(GREEN);
  expect(await said.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('"✓"');
  expect(await other.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('none');
  // a letter with some rhymes said: a green dot, not a tick
  const chip = page.locator('#tw-chips .tw-chip[data-letter="М"]');
  expect(await chip.evaluate((el) => getComputedStyle(el, '::after').backgroundColor)).toBe(GREEN);
  expect(await chip.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('""');
});

test('script letters: the asked letter is a magnet, the tiles are white; a right tap turns green', async ({ page }) => {
  await page.goto('/#/script');
  const target = page.locator('#sf-target');
  expect(await font(target)).toBe('Rubik');
  expect(await css(target, 'boxShadow')).toContain(BLUE_EDGE);
  const l = (await target.textContent())[0].toUpperCase();
  const tile = page.locator(`#sf-grid .sf-tile[data-letter="${l}"]`);
  expect(await css(tile, 'backgroundColor')).toBe(WHITE);
  expect(await css(tile, 'borderTopColor')).toBe(FRAME);
  await tile.click();
  await expect(tile).toHaveClass(/right/);
  await expect.poll(() => css(tile, 'backgroundColor')).toBe(GREEN_BG);
});

test('lessons: names in handwriting; the lesson on now is green', async ({ page }) => {
  await page.goto('/#/lessons');
  await page.locator('#btn-lesson-new').click();
  const dialog = page.getByRole('dialog', { name: 'Новий урок' });
  await dialog.locator('#lesson-letters button', { hasText: /^А$/ }).click();
  await dialog.locator('#lesson-save').click();
  const item = page.locator('.lesson-item').first();
  expect(await font(item.locator('.lesson-item-name'))).toBe('Pangolin');
  await page.goto('/#/lessons');
  await page.locator('.lesson-item').first().getByRole('button', { name: /Почати/ }).click();
  await page.goto('/#/lessons');
  await expect(page.locator('.lesson-item.is-active')).toHaveCount(1);
  const active = page.locator('.lesson-item.is-active');
  expect(await css(active, 'backgroundColor')).toBe(GREEN_BG);
  expect(await css(active, 'borderTopColor')).toBe(GREEN);
  // the lesson card on the home screen is green too
  await page.goto('/#/');
  const card = page.locator('#home-lesson');
  await expect(card).toBeVisible();
  expect(await css(card, 'backgroundColor')).toBe(GREEN_BG);
  expect(await css(card, 'borderTopColor')).toBe(GREEN);
});
