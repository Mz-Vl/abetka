import { expect, test } from '@playwright/test';
import { stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

test('fonts are self-hosted: no request leaves for a font service', async ({ page }) => {
  const outside = [];
  const fonts = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') outside.push(r.url());
    if (url.pathname.endsWith('.woff2')) fonts.push(url.pathname);
  });
  await page.goto('/#/reading');
  await page.evaluate(() => document.fonts.ready);
  expect(outside).toEqual([]);
  expect(fonts.length).toBeGreaterThan(0);
  expect(fonts.every((p) => p.startsWith('/css/fonts/'))).toBe(true);
});

test('text, headings and the brand magnet use the board fonts', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')));
  expect(new Set(loaded)).toEqual(new Set(['Nunito', 'Pangolin', 'Rubik']));

  const family = (sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/"/g, '').trim());
  expect(await family('body')).toBe('Nunito');
  expect(await family('.screen-title')).toBe('Pangolin');
  expect(await family('.card-title')).toBe('Pangolin');
  expect(await family('.brand-badge')).toBe('Rubik');
});

test('the board: light background, grey frame, vowels red and consonants blue', async ({ page }) => {
  await page.goto('/');
  const css = (sel, prop) => page.locator(sel).first().evaluate((el, p) => getComputedStyle(el)[p], prop);
  expect(await css('body', 'backgroundColor')).toBe('rgb(247, 248, 246)');
  expect(await css('.app-bar', 'borderBottomColor')).toBe('rgb(197, 203, 209)');
  expect(await css('.tab-bar', 'borderTopColor')).toBe('rgb(197, 203, 209)');
  expect(await css('.letter-chip-btn.type-vowel', 'color')).toBe('rgb(198, 47, 47)');
  expect(await css('.letter-chip-btn.type-consonant', 'color')).toBe('rgb(30, 91, 184)');
});
