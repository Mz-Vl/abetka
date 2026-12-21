import { expect, settled, test } from './fixtures.js';
import { spoken, stubSpeech, statsRow } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const COMPARE = '/#/math/compare';
const hint = (page) => page.locator('#hint-text-compare');
const slot = (page) => page.locator('#cmp-slot');
const signBtn = (page, name) => page.getByRole('button', { name, exact: true });
const next = (page) => page.locator('#btn-next-compare');
const NAMES = { '>': 'Більше', '<': 'Менше', '=': 'Дорівнює' };

/** The numbers on the screen and the right sign. */
async function readTask(page) {
  const a = Number(await page.locator('#cmp-a').textContent());
  const b = Number(await page.locator('#cmp-b').textContent());
  return { a, b, sign: a > b ? '>' : a < b ? '<' : '=' };
}

test.describe('Maths: comparing numbers', () => {
  test('opens from the maths screen, asks aloud; the objects (as many as each number) wait for a wrong sign', async ({ page }) => {
    await page.goto('/#/math');
    await page.locator('#btn-open-compare').click();
    await settled(page); // the exercise loads when its screen first opens
    await expect(page).toHaveURL(/#\/math\/compare$/);
    await expect(page.getByRole('heading', { name: 'Порівняй числа' })).toBeVisible();
    await expect(page.locator('[data-nav="math"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#brand-title')).toHaveText('Математика');
    await expect(page).toHaveTitle('Порівняння · Математика · Першачок');
    const t = await readTask(page);
    await expect(slot(page)).toHaveText('?');
    await expect(hint(page)).toHaveText(`Порівняй ${t.a} і ${t.b}. Який знак поставити?`);
    await expect.poll(() => spoken(page)).toContain('Порівняй: ');
    // the numbers are compared in the head: objects would be counted instead
    await expect(page.locator('#cmp-rows')).toBeHidden();
    await expect(page.locator('#cmp-row-a .cmp-item')).toHaveCount(t.a);
    await expect(page.locator('#cmp-row-b .cmp-item')).toHaveCount(t.b);
    await expect(page.locator('#cmp-rows')).toHaveAttribute('aria-label', `Предмети: зліва ${t.a}, справа ${t.b}`);
  });

  test('the right sign: put in the slot, praised and counted', async ({ page }) => {
    await page.goto(COMPARE);
    const t = await readTask(page);
    await next(page).click(); // not solved yet: no new task
    await expect(hint(page)).toHaveText('Спершу постав знак.');
    await expect(next(page)).not.toHaveClass(/ready/);

    await signBtn(page, NAMES[t.sign]).click();
    await expect(slot(page)).toHaveText(t.sign);
    await expect(page.locator('#cmp-task')).toHaveClass(/solved/);
    await expect(signBtn(page, NAMES[t.sign])).toHaveClass(/right/);
    // the objects come with the right sign, to see it
    await expect(page.locator('#cmp-rows')).toBeVisible();
    await expect(hint(page)).toHaveText(new RegExp(`^Правильно! ${t.a} .*${t.b}\\. ⭐$`));
    await expect.poll(() => spoken(page)).toContain('Правильно!');
    await expect(next(page)).toHaveClass(/ready/);
    const other = Object.keys(NAMES).find((s) => s !== t.sign);
    await expect(signBtn(page, NAMES[other])).toHaveAttribute('aria-disabled', 'true');

    await next(page).click();
    await expect(page.locator('#cmp-rows')).toBeHidden();
    const second = await readTask(page);
    expect([second.a, second.b]).not.toEqual([t.a, t.b]);
    await expect(slot(page)).toHaveText('?');
    await expect(next(page)).not.toHaveClass(/ready/);

    await page.goto('/#/math');
    await expect(page.locator('#compare-solved-count')).toHaveText('⭐ 1');
  });

  test('a wrong sign shakes and is not crossed out; the objects come, those without a pair light up', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0.3; }); // 3 and 4
    await page.goto(COMPARE);
    await expect(page.locator('#cmp-a')).toHaveText('3');
    await expect(page.locator('#cmp-b')).toHaveText('4');
    await expect(page.locator('.cmp-item.extra')).toHaveCount(0);
    await expect(page.locator('#cmp-rows')).toBeHidden();

    await signBtn(page, 'Більше').click();
    await expect(page.locator('#cmp-rows')).toBeVisible();
    await expect(hint(page)).toHaveText('Ні. Склади пари: зайві предмети там, де більше.');
    // said short: the child wants to tap on, the screen keeps the whole hint
    await expect.poll(() => spoken(page)).toContain('Ні. | Склади пари.');
    expect(await spoken(page)).not.toContain('зайві');
    // red for a moment, then a sign like the others: no guessing by crossing out
    const more = signBtn(page, 'Більше');
    await expect(more).not.toHaveClass(/wrong/);
    await expect(more).not.toHaveAttribute('aria-disabled', 'true');
    // the fourth object on the right has no pair
    await expect(page.locator('#cmp-row-b .cmp-item.extra')).toHaveCount(1);
    await expect(page.locator('#cmp-row-b .cmp-item').nth(3)).toHaveClass(/extra/);
    await expect(page.locator('#cmp-row-a .cmp-item.extra')).toHaveCount(0);

    // the second mistake: «=» for different numbers, and which way the sign opens
    await signBtn(page, 'Дорівнює').click();
    await expect(hint(page)).toHaveText('Ні, 3 і 4 — різні числа. Склади пари: зайві предмети там, де більше. Знак відкривається до більшого числа.');
    await more.click(); // the same slip again is a mistake again
    await expect(hint(page)).toHaveText('Ні. Склади пари: зайві предмети там, де більше. Знак відкривається до більшого числа.');

    await signBtn(page, 'Менше').click();
    await expect(slot(page)).toHaveText('<');
    await expect(hint(page)).toHaveText('Правильно! 3 менше, ніж 4. ⭐');
    await expect.poll(() => spoken(page)).toContain('Три менше, | ніж чотири.');
    await expect(page.locator('#cmp-streak')).toBeHidden();
  });

  test('equal numbers: every object has a pair', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0.1; }); // 1 and 1
    await page.goto(COMPARE);
    await expect(page.locator('#cmp-a')).toHaveText('1');
    await expect(page.locator('#cmp-b')).toHaveText('1');
    await signBtn(page, 'Менше').click();
    await expect(hint(page)).toHaveText('Ні. Кожен предмет має пару — їх порівну.');
    await expect(page.locator('.cmp-item.extra')).toHaveCount(0);
    await signBtn(page, 'Дорівнює').click();
    await expect(hint(page)).toHaveText('Правильно! 1 дорівнює 1. ⭐');
    await expect.poll(() => spoken(page)).toContain('Один дорівнює одному.');
  });

  test('zero: the row says there is nothing', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0; }); // 0 and 0
    await page.goto(COMPARE);
    await signBtn(page, 'Дорівнює').click();
    await expect(page.locator('#cmp-row-a')).toBeVisible();
    await expect(page.locator('#cmp-row-a')).toHaveText('нічого');
    await expect(page.locator('#cmp-row-a .cmp-item')).toHaveCount(0);
  });

  test('a run without mistakes is shown and kept on the maths screen', async ({ page }) => {
    await page.goto(COMPARE);
    for (let i = 0; i < 3; i++) {
      const t = await readTask(page);
      await signBtn(page, NAMES[t.sign]).click();
      await expect(next(page)).toHaveClass(/ready/);
      if (i < 2) await next(page).click();
    }
    await expect(page.locator('#cmp-streak')).toHaveText('Поспіль без помилок: 3 ⭐');
    await page.goto('/#/math');
    await expect(page.locator('#compare-solved-count')).toHaveText('⭐ 3');
    await expect(await statsRow(page, 'Математика', 'Порівняння')).toContainText('підряд без помилок 3');
  });
});
