import { expect, test } from '@playwright/test';
import { spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  // Math.random as usual, unless a test queues values in window.__seq (the trainers keep a reference to it)
  await page.addInitScript(() => {
    const orig = Math.random;
    Math.random = () => (window.__seq && window.__seq.length ? window.__seq.shift() : orig());
  });
});

const EXAMPLES = '/#/math/examples';
const eq = (page) => page.locator('#ex-equation');
const hint = (page) => page.locator('#hint-text-examples');
const answerBtn = (page, n) => page.getByRole('button', { name: `Відповідь ${n}`, exact: true });
const pad = (page) => page.locator('#ex-pad .ex-answer:visible');
const range = (page, scope, n) => page.locator(`[data-${scope}-range="${n}"]`);
const upTo = (n) => Array.from({ length: n + 1 }, (_, i) => String(i));

/** «8 + 5»: op '+' (0.1), the sum 13 (0.25), 5 (0.45). */
const pick8plus5 = (page) => page.evaluate(() => { window.__seq = [0.1, 0.25, 0.45]; });

test.describe('Maths: examples within 20', () => {
  test('«20» gives examples in the second ten and a pad 0–20; one setting with the number line', async ({ page }) => {
    await page.goto(EXAMPLES);
    await expect(range(page, 'ex', 10)).toHaveAttribute('aria-pressed', 'true');
    await expect(pad(page)).toHaveText(upTo(10));

    await pick8plus5(page);
    await range(page, 'ex', 20).click();
    await expect(range(page, 'ex', 20)).toHaveAttribute('aria-pressed', 'true');
    await expect(eq(page)).toHaveText('8 + 5 = ?');
    await expect(pad(page)).toHaveText(upTo(20));
    await expect.poll(() => spoken(page)).toContain('Вісім плюс п’ять?');

    // the number line follows the same setting, and back
    await page.goto('/#/math/line');
    await expect(range(page, 'line', 20)).toHaveAttribute('aria-pressed', 'true');
    await range(page, 'line', 10).click();
    await page.goto(EXAMPLES);
    await expect(range(page, 'ex', 10)).toHaveAttribute('aria-pressed', 'true');
    await expect(pad(page)).toHaveText(upTo(10));
    const [, a, op, b] = (await eq(page).textContent()).match(/^(\d+) ([+−]) (\d+) = \?$/);
    expect(Math.max(Number(a), op === '+' ? Number(a) + Number(b) : Number(a))).toBeLessThanOrEqual(10);
  });

  test('going over ten: the second mistake shows the way through 10; «На промені» shows the stretch 6–16', async ({ page }) => {
    await page.clock.install();
    await page.goto(EXAMPLES);
    await pick8plus5(page);
    await range(page, 'ex', 20).click();
    await expect(eq(page)).toHaveText('8 + 5 = ?');

    await answerBtn(page, 12).click();
    await expect(hint(page)).toHaveText('Ні, не 12. Майже! Перелічи ще раз.');
    await answerBtn(page, 3).click();
    await expect(hint(page)).toHaveText('Ні, не 3. Доповни до 10: 8 + 2 = 10, потім додай ще 3.');
    await expect.poll(() => spoken(page)).toContain('Доповни до десяти.');

    await page.getByRole('button', { name: 'Покажи на промені' }).click();
    await expect(page.locator('#line-equation')).toHaveText('8 + 5 = ?');
    await expect(page.locator('#svg-numline .line-number text')).toHaveText(['6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16']);
    await page.getByRole('link', { name: '← До прикладу' }).click();
    // the same example waits, with the crossed-out answers
    await expect(eq(page)).toHaveText('8 + 5 = ?');
    await expect(page.getByRole('button', { name: 'Відповідь 3 — неправильна' })).toBeVisible();
    await answerBtn(page, 13).click();
    await expect(eq(page)).toHaveText('8 + 5 = 13');
    await expect(hint(page)).toHaveText('Правильно! 8 + 5 = 13 ⭐');
  });
});
