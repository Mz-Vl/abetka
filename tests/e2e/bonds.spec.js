import { expect, test } from '@playwright/test';
import { spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const BONDS = '/#/math/bonds';
const hint = (page) => page.locator('#hint-text-bonds');
const answerBtn = (page, n) => page.getByRole('button', { name: `Відповідь ${n}`, exact: true });
const next = (page) => page.locator('#btn-next-bonds');

/** The house on the screen: whole, parts and which one is missing. */
async function readBond(page) {
  const n = Number(await page.locator('#bond-whole').textContent());
  const a = await page.locator('#bond-a').textContent();
  const b = await page.locator('#bond-b').textContent();
  expect([a, b], 'one part is «?»').toContain('?');
  const known = Number(a === '?' ? b : a);
  return { n, hide: a === '?' ? 'a' : 'b', known, missing: n - known };
}

test.describe('Maths: number bonds', () => {
  test('opens from the maths screen, asks aloud; the circles show the known part', async ({ page }) => {
    await page.goto('/#/math');
    await page.locator('#btn-open-bonds').click();
    await expect(page).toHaveURL(/#\/math\/bonds$/);
    await expect(page.getByRole('heading', { name: 'З чого складається число?' })).toBeVisible();
    await expect(page.locator('[data-nav="math"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#brand-title')).toHaveText('Математика');
    await expect(page).toHaveTitle('Склад числа · Математика · Першачок');
    const t = await readBond(page);
    await expect(hint(page)).toContainText('Скільки замість «?»?');
    await expect.poll(() => spoken(page)).toContain('— | це ');
    await expect(page.locator('#bond-dots .bond-dot')).toHaveCount(t.n);
    await expect(page.locator('#bond-dots .bond-dot.known')).toHaveCount(t.known);
    await expect(page.locator('#bond-dots .bond-dot.empty')).toHaveCount(t.missing);
    await expect(page.locator('#bond-pad .ex-answer')).toHaveText(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });

  test('the right answer fills the window and the circles, is praised and counted', async ({ page }) => {
    await page.goto(BONDS);
    const t = await readBond(page);
    await next(page).click(); // not solved yet: no new task
    await expect(hint(page)).toHaveText('Спершу знайди, скільки замість «?». Порахуй порожні кружечки.');
    await expect(next(page)).not.toHaveClass(/ready/);

    await answerBtn(page, t.missing).click();
    await expect(page.locator(`#bond-${t.hide}`)).toHaveText(String(t.missing));
    await expect(page.locator('#bond-dots .bond-dot.empty')).toHaveCount(0);
    await expect(page.locator('#bond-dots .bond-dot.filled')).toHaveCount(t.missing);
    await expect(hint(page)).toHaveText(new RegExp(`^Правильно! ${t.n} — це \\d+ і \\d+\\. ⭐$`));
    await expect.poll(() => spoken(page)).toContain('Правильно!');
    await expect(next(page)).toHaveClass(/ready/);
    await expect(answerBtn(page, t.missing === 0 ? 1 : 0)).toHaveAttribute('aria-disabled', 'true');

    await next(page).click();
    await expect(page.locator('#bond-dots .bond-dot.filled')).toHaveCount(0);
    await readBond(page); // a new task with «?» again
    await expect(next(page)).not.toHaveClass(/ready/);

    await page.goto('/#/math');
    await expect(page.locator('#bonds-solved-count')).toHaveText('Складено чисел: 1 ⭐');
  });

  test('a wrong answer is crossed out with a hint; the second one points to the empty circles', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0.6; }); // 7 — це ? і 3
    await page.goto(BONDS);
    await expect(page.locator('#bond-whole')).toHaveText('7');
    await expect(page.locator('#bond-a')).toHaveText('?');
    await expect(page.locator('#bond-b')).toHaveText('3');

    await answerBtn(page, 9).click();
    await expect(hint(page)).toHaveText('Ні, 3 і 9 — це вже 12, більше, ніж 7.');
    // said short: the child wants to tap on, the screen keeps the whole hint
    await expect.poll(() => spoken(page)).toContain('Ні, | забагато.');
    expect(await spoken(page)).not.toContain('це вже');
    const crossed = page.getByRole('button', { name: 'Відповідь 9 — неправильна' });
    await expect(crossed).toHaveClass(/wrong/);
    await expect(crossed).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#bond-dots')).not.toHaveClass(/nudge-on/);

    await answerBtn(page, 2).click();
    await expect(hint(page)).toHaveText('Ні, 3 і 2 — це лише 5, а треба 7. Порахуй порожні кружечки.');
    await expect(page.locator('#bond-dots')).toHaveClass(/nudge-on/);
    await crossed.click({ force: true }); // a crossed-out answer does nothing more
    await expect(hint(page)).toContainText('це лише 5');

    await answerBtn(page, 4).click();
    await expect(page.locator('#bond-a')).toHaveText('4');
    await expect(hint(page)).toHaveText('Правильно! 7 — це 4 і 3. ⭐');
    await expect.poll(() => spoken(page)).toContain('Сім — | це чотири і три.');
    await expect(page.locator('#bond-streak')).toBeHidden();
  });

  test('a run without mistakes is shown and kept on the maths screen', async ({ page }) => {
    await page.goto(BONDS);
    for (let i = 0; i < 3; i++) {
      const t = await readBond(page);
      await answerBtn(page, t.missing).click();
      await expect(next(page)).toHaveClass(/ready/);
      if (i < 2) await next(page).click();
    }
    await expect(page.locator('#bond-streak')).toHaveText('Поспіль без помилок: 3 ⭐');
    await page.goto('/#/math');
    await expect(page.locator('#bonds-solved-count')).toHaveText('Складено чисел: 3 ⭐ · найбільше поспіль: 3');
  });
});
