import { expect, settled, test } from './fixtures.js';
import { spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const URL = '/#/math/neighbors';
const hint = (page) => page.locator('#hint-text-neighbors');
const num = async (page) => Number(await page.locator('#nb-num').textContent());
const pick = (page, n) => page.getByRole('button', { name: `Відповідь ${n}`, exact: true }).click();
const slot = (page, side) => page.locator(`#nb-${side}`);
const next = (page) => page.locator('#btn-next-neighbors');

test.describe('Maths: neighbours of a number («Сусіди числа»)', () => {
  test('opens from the maths screen; «? 7 ?» asks the number before first, then the one after', async ({ page }) => {
    await page.goto('/#/math');
    await expect(page.locator('#neighbors-solved-count')).toBeHidden();
    await page.locator('#btn-open-neighbors').click();
    await expect(page).toHaveURL(/#\/math\/neighbors$/);
    // the exercise is loaded when its screen first opens
    await settled(page);
    await expect(page).toHaveTitle('Сусіди числа · Математика · Першачок');
    const n = await num(page);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(9);
    await expect(slot(page, 'before')).toHaveText('?');
    await expect(slot(page, 'after')).toHaveText('?');
    await expect(slot(page, 'before')).toHaveClass(/active/);
    await expect(slot(page, 'after')).not.toHaveClass(/active/);
    await expect(hint(page)).toHaveText(`Яке число стоїть перед числом ${n}?`);
    await expect.poll(() => spoken(page)).toContain('Назви сусідів числа ');
    await expect(page.locator('#nb-pad .ex-answer:visible')).toHaveCount(11); // 0–10
    await expect(page.locator('#nb-row')).toHaveAttribute('aria-label', `Перед: невідомо, число ${n}, після: невідомо`);
  });

  test('both neighbours right: filled in, praised, counted; «Далі» is a new number', async ({ page }) => {
    await page.goto(URL);
    const n = await num(page);
    await pick(page, n - 1);
    await expect(slot(page, 'before')).toHaveText(String(n - 1));
    await expect(slot(page, 'before')).toHaveClass(/filled/);
    await expect(slot(page, 'after')).toHaveClass(/active/);
    await expect(hint(page)).toHaveText(`Яке число стоїть після числа ${n}?`);
    await expect(page.locator('#nb-row')).toHaveAttribute('aria-label', `Перед: ${n - 1}, число ${n}, після: невідомо`);
    await pick(page, n + 1);
    await expect(slot(page, 'after')).toHaveText(String(n + 1));
    await expect(hint(page)).toHaveText(`Правильно! ${n - 1}, ${n}, ${n + 1} ⭐`);
    await expect.poll(() => spoken(page)).toContain('Сусіди числа ');
    await expect(slot(page, 'after')).not.toHaveClass(/active/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-math-v1')).neighbors);
    expect(saved).toEqual({ solved: 1, firstTry: 1, best: 1 });
    // the pad is done
    await expect(page.locator('#nb-pad .ex-answer').first()).toHaveAttribute('aria-disabled', 'true');
    await expect(next(page)).toHaveClass(/ready/);
    await next(page).click();
    await expect(slot(page, 'before')).toHaveText('?');
    expect(await num(page)).not.toBe(n);
    await page.goto('/#/math');
    await expect(page.locator('#neighbors-solved-count')).toBeVisible();
    await expect(page.locator('#neighbors-solved-count')).toHaveText('⭐ 1');
  });

  test('a wrong number: red for a moment, the hint never tells it — count, then one less; the number itself is named so', async ({ page }) => {
    await page.goto(URL);
    const n = await num(page);
    const wrong = n - 1 === 0 ? 3 : 0; // never the neighbour before, never n itself
    await pick(page, wrong === n ? 10 : wrong);
    await expect(hint(page)).toHaveText(`Ні. Порахуй: яке число стоїть перед ${n}, коли рахуємо по порядку?`);
    await expect.poll(() => spoken(page)).toContain('Порахуй по порядку.');
    await pick(page, n);
    await expect(hint(page)).toHaveText(`Ні, ${n} — це саме число. Шукаємо його сусіда.`);
    await pick(page, wrong === n ? 10 : wrong);
    await expect(hint(page)).toHaveText(`Ні. Число перед ${n} — на 1 менше.`);
    await expect(slot(page, 'before')).toHaveText('?');
    await expect(page.getByRole('button', { name: `Відповідь ${n}`, exact: true })).not.toHaveAttribute('aria-disabled', 'true');
    await next(page).click();
    await expect(hint(page)).toHaveText('Спершу назви обох сусідів.');
    // solved after the mistakes: no first try, no streak
    await pick(page, n - 1);
    await pick(page, n + 1);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-math-v1')).neighbors);
    expect(saved).toEqual({ solved: 1, firstTry: 0, best: 0 });
  });

  test('two clean in a row: a streak; within 20 the numbers are 11–19, the pad 0–20 and the setting is shared', async ({ page }) => {
    await page.goto(URL);
    for (let i = 0; i < 2; i++) {
      const n = await num(page);
      await pick(page, n - 1);
      await pick(page, n + 1);
      if (i === 0) await next(page).click();
    }
    await expect(page.locator('#nb-streak')).toHaveText('Поспіль без помилок: 2 ⭐');
    await page.locator('[data-nb-range="20"]').click();
    const n = await num(page);
    expect(n).toBeGreaterThanOrEqual(11);
    expect(n).toBeLessThanOrEqual(19);
    await expect(page.locator('#nb-pad .ex-answer:visible')).toHaveCount(21);
    await page.goto('/#/math/count');
    await expect(page.locator('[data-count-range="20"]')).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/#/stats');
    const row = page.locator('section[aria-labelledby="stats-math-title"] .stats-list > div', { has: page.locator('dt', { hasText: /^Сусіди числа$/ }) }).locator('dd');
    await expect(row).toHaveText('розв’язано 2 · з першої спроби 100 % · підряд без помилок 2');
  });
});
