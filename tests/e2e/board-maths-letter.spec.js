import { expect, test } from './fixtures.js';
import { stubSpeech, toLetterBar } from './helpers.js';

const INK = 'rgb(34, 40, 49)';
const WHITE = 'rgb(255, 255, 255)';
const GREEN = 'rgb(26, 122, 66)';
const MATH = 'rgb(31, 122, 53)';

const css = (loc, prop) => loc.evaluate((el, p) => getComputedStyle(el)[p], prop);
const font = (loc) => css(loc, 'fontFamily').then((f) => f.split(',')[0].replace(/"/g, '').trim());

test.beforeEach(async ({ page }) => stubSpeech(page));

async function expectNumberMagnet(loc) {
  expect(await css(loc, 'backgroundColor')).toBe(WHITE);
  expect(await css(loc, 'borderTopColor')).toBe(INK);
  expect(await css(loc, 'color')).toBe(MATH);
  expect(await font(loc)).toBe('Rubik');
  expect(await css(loc, 'boxShadow')).toContain('rgb(197, 203, 209)');
}

test('examples: the answers are number magnets; a wrong one is crossed out, the right one turns green', async ({ page }) => {
  await page.goto('/#/math/examples');
  const m = (await page.locator('#ex-equation').textContent()).match(/^(\d+) ([+−]) (\d+) = \?$/);
  const answer = m[2] === '+' ? +m[1] + +m[3] : +m[1] - +m[3];
  const btn = (n) => page.locator('#ex-pad .ex-answer:visible').nth(n);
  expect(await font(page.locator('#ex-equation'))).toBe('Rubik');
  await expectNumberMagnet(btn(answer));
  const wrongN = answer === 0 ? 1 : 0;
  await btn(wrongN).click();
  await expect(btn(wrongN)).toHaveClass(/wrong/);
  expect(await css(btn(wrongN), 'boxShadow')).toBe('none');
  await btn(answer).click();
  await expect(btn(answer)).toHaveClass(/right/);
  // after the colour transition
  await expect.poll(() => css(btn(answer), 'backgroundColor')).toBe(GREEN);
  expect(await css(btn(answer), 'color')).toBe(WHITE);
});

test('compare: the signs are magnets', async ({ page }) => {
  await page.goto('/#/math/compare');
  await expectNumberMagnet(page.locator('.cmp-sign').first());
  expect(await font(page.locator('.cmp-task'))).toBe('Rubik');
});

test('Schulte: the cells are magnets; a found number leaves a green outline', async ({ page }) => {
  await page.goto('/#/math/schulte');
  const one = page.locator('#schulte-grid .schulte-cell[data-n="1"]');
  await expectNumberMagnet(one);
  await one.click();
  await expect(one).toHaveClass(/found/);
  await expect.poll(() => css(one, 'color')).toBe('rgb(18, 87, 47)');
  expect(await css(one, 'borderTopColor')).toBe(GREEN);
});

for (const [name, url, bg] of [
  ['a consonant', '/#/letter/М', 'rgb(30, 91, 184)'],
  ['a vowel', '/#/letter/А', 'rgb(198, 47, 47)'],
  ['a digit', '/#/math/7', MATH],
]) {
  test(`the letter bar shows ${name} as a magnet, on one line with the buttons`, async ({ page }) => {
    // a narrow phone (iPhone SE / mini width): the bar is tightest there
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto(url);
    if (url.includes('/letter/')) await toLetterBar(page); // scrolled to the task, the bar is under the header
    const badge = page.locator('.screen:not([hidden]) .letter-bar .big-letter');
    await expect(badge).toBeVisible();
    expect(await css(badge, 'backgroundColor')).toBe(bg);
    expect(await css(badge, 'color')).toBe(WHITE);
    expect(await font(badge)).toBe('Rubik');
    // the magnet must not run into the round buttons beside it (phones are tight)
    const b = await badge.boundingBox();
    const prev = await page.locator('.screen:not([hidden]) .letter-bar .icon-btn').nth(1).boundingBox();
    const next = await page.locator('.screen:not([hidden]) .letter-bar .icon-btn').last().boundingBox();
    expect(b.x).toBeGreaterThanOrEqual(prev.x + prev.width);
    expect(b.x + b.width).toBeLessThanOrEqual(next.x);
    expect(Math.abs((b.y + b.height / 2) - (next.y + next.height / 2))).toBeLessThan(12);
  });
}
