import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

// On a wide landscape screen the trainer card is a two-column grid: the canvas (or a picture) on the left, the rest on
// the right. Exercises with nothing for the left column used to leave half of the card empty; they are one centred
// column instead. [name, url, the thing to work with, what must be on the screen first]
const exercises = [
  ['«Лічба»', '#/math/count', '#count-pad', '#count-field > *'],
  ['«Сусіди числа»', '#/math/neighbors', '#nb-pad', '#nb-num'],
  ['«Фігури»', '#/math/shapes', '#shapes-field', '#shapes-field .shape-btn'],
  ['«Приклади»', '#/math/examples', '#ex-pad', '#ex-equation'],
  ['«Порівняй»', '#/math/compare', '#cmp-signs', '#cmp-a'],
  ['«Диктант»', '#/reading/dictation', '#dict-bank', '#dict-bank > *'],
  ['«Склади»', '#/reading', '#blend-track', '#blend-syl'],
  ['«Схожі літери»', '#/similar', '#sim-answers', '#sim-answers > *'],
  ['«Туди й назад»', '#/speech/mirror', '#sm-stage', '#sm-stage .sm-magnet'],
  ['«Слово з кінця»', '#/speech/word', '#bc-stage', '#bc-stage .bc-letter'],
  ['«Будуємо збіг»', '#/speech/cluster', '#cl-stage', '#cl-stage .cl-magnet'],
  ['«Не губимо звук»', '#/speech/sound', '#ss-stage', '#ss-stage .ss-magnet'],
];

test.beforeEach(async ({ page }) => stubSpeech(page));

for (const [name, url, work, ready] of exercises) {
  test(`${name}: one centred column on a wide screen, no empty half of the card`, async ({ page }) => {
    await page.goto('/' + url);
    await expect(page.locator(ready).first()).toBeVisible();
    const card = await page.locator('.screen:not([hidden]) .trainer-card').boundingBox();
    const box = await page.locator(work).boundingBox();
    const hint = await page.locator('.screen:not([hidden]) .trainer-card .hint-banner').boundingBox();
    const middle = card.x + card.width / 2;
    expect(Math.abs(box.x + box.width / 2 - middle)).toBeLessThan(30);
    // the hint takes the whole width of the card, not one column of it («Схожі літери» shows it after an answer)
    if (hint) expect(hint.width).toBeGreaterThan(card.width * 0.85);
  });
}

for (const [width, height] of [[1280, 650], [1280, 720], [1366, 768], [1920, 1080]]) {
  test(`«Фігури» at ${width}×${height}: both rows of shapes, the hint and «Далі» fit above the tab bar`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/#/math/shapes');
    await expect(page.locator('#shapes-field .shape-btn').first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    const next = await page.locator('#btn-next-shapes').boundingBox();
    const tabs = await page.locator('.tab-bar').boundingBox();
    const shape = await page.locator('#shapes-field .shape-btn').first().boundingBox();
    expect(next.y + next.height).toBeLessThanOrEqual(tabs.y);
    // and the shapes are still big enough for a child's finger
    expect(shape.width).toBeGreaterThan(80);
  });
}

test('«Порівняй»: the rows of objects shown after a mistake stay in the same column, under the numbers', async ({ page }) => {
  await page.goto('/#/math/compare');
  const a = Number(await page.locator('#cmp-a').textContent());
  const b = Number(await page.locator('#cmp-b').textContent());
  const signs = await page.locator('#cmp-signs').boundingBox();
  await page.locator(`.cmp-sign[data-sign="${a > b ? '<' : '>'}"]`).click();
  await expect(page.locator('#cmp-rows')).toBeVisible();
  const task = await page.locator('#cmp-task').boundingBox();
  const rows = await page.locator('#cmp-rows').boundingBox();
  const after = await page.locator('#cmp-signs').boundingBox();
  expect(rows.y).toBeGreaterThan(task.y + task.height - 1);
  // the signs move down but keep their place across: the card does not turn into two columns
  expect(Math.abs(after.x - signs.x)).toBeLessThan(2);
  expect(Math.abs(after.width - signs.width)).toBeLessThan(2);
});
