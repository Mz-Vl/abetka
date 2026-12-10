import { expect, test } from '@playwright/test';
import { spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const LINE = '/#/math/line';
const eq = (page) => page.locator('#line-equation');
const next = (page) => page.locator('#btn-next-numline');
const modeBtn = (page, mode) => page.locator(`.line-mode-btn[data-mode="${mode}"]`);
const num = (page, n) => page.locator(`#svg-numline .line-number[data-n="${n}"]`);

/** Reads the current example from the equation: "2 + 3 = ?" → { a: 2, b: 3, dir: 1 }. */
async function readExample(page) {
  const text = await eq(page).textContent();
  const [, a, op, b] = text.match(/^(\d+) ([+−]) (\d+) = /);
  return { a: Number(a), b: Number(b), dir: op === '+' ? 1 : -1 };
}

/** Watches the jumps to the end (fake clock) and opens «Спробуй» with "Next". */
async function watchAndOpenTry(page) {
  await page.clock.runFor(30000);
  await expect(next(page)).toHaveClass(/ready/);
  await next(page).click();
  await expect(modeBtn(page, 'try')).toHaveAttribute('aria-pressed', 'true');
}

/** Taps the jumps one by one, letting each jump finish. */
async function jumpTo(page, ex) {
  for (let i = 1; i <= ex.b; i++) {
    await num(page, ex.a + ex.dir * i).click();
    await page.clock.runFor(1500);
  }
}

test.describe('Maths: the number line', () => {
  test('opens from the maths screen; the tab stays on «Математика»', async ({ page }) => {
    await page.goto('/#/math');
    await page.getByRole('link', { name: '🐸 Стрибати' }).click();
    await expect(page).toHaveURL(/#\/math\/line$/);
    await expect(page.getByRole('heading', { name: 'Числовий промінь' })).toBeVisible();
    await expect(page.locator('[data-nav="math"]')).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle('Числовий промінь · Математика · Першачок');
    await expect(page.locator('#brand-title')).toHaveText('Математика');
    await expect(page.locator('#svg-numline .line-number')).toHaveCount(11);
    // the ray ends in an arrowhead to the right of 10 and stays inside the picture
    const arrow = await page.locator('#svg-numline .line-arrow').boundingBox();
    const ten = await num(page, 10).locator('line').boundingBox();
    const svgBox = await page.locator('#svg-numline').boundingBox();
    expect(arrow.x).toBeGreaterThan(ten.x);
    expect(arrow.x + arrow.width).toBeLessThanOrEqual(svgBox.x + svgBox.width + 0.5);
    await expect(eq(page)).toHaveText(/^\d+ [+−] \d+ = \?$/);
  });

  test('«Дивись»: a small arc per jump, then one big arc with the whole move and the answer', async ({ page }) => {
    await page.clock.install();
    await page.goto(LINE);
    const ex = await readExample(page);
    await expect(modeBtn(page, 'try')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#text-next-numline')).toHaveText('Далі: Спробуй');
    await page.clock.runFor(30000);
    const result = ex.a + ex.dir * ex.b;
    await expect(eq(page)).toHaveText(new RegExp(`= ${result}$`));
    // one small arc per jump to count them; after the last jump they fade, without arrowheads or «+1»
    await expect(page.locator('#svg-numline path[data-jump]')).toHaveCount(ex.b);
    await expect(page.locator('#svg-numline .line-arcs')).toHaveClass(/faded/);
    await expect(page.locator('#svg-numline polygon[data-head]:visible')).toHaveCount(0);
    await expect(page.locator('#svg-numline text[data-label]')).toHaveCount(0);
    // one big arc from the first number to the frog shows the whole move: «+3», «−2»
    await expect(page.locator('#svg-numline path[data-total]')).toHaveAttribute('data-total', `${ex.a}-${result}`);
    await expect(page.locator('#svg-numline polygon[data-total-head]')).toBeVisible();
    await expect(page.locator('#svg-numline text[data-total-label]')).toHaveText(`${ex.dir > 0 ? '+' : '−'}${ex.b}`);
    await expect(num(page, ex.a)).toHaveClass(/start/);
    await expect(num(page, result)).toHaveClass(/result/);
    await expect(page.locator('#hint-numline')).toHaveClass(/success-banner/);
    // the frog's jumps are counted aloud, then the answer is said
    await expect.poll(() => spoken(page)).toMatch(/один.*буде [^|]+!$/);
    await expect(modeBtn(page, 'try')).not.toHaveAttribute('aria-disabled', 'true');
  });

  test('"Next" cannot skip the jumps that are still playing', async ({ page }) => {
    await page.clock.install();
    await page.goto(LINE);
    await page.clock.runFor(500);
    await next(page).click();
    await expect(page.locator('#hint-text-numline')).toHaveText('Додивись до кінця — тоді спробуєш сам.');
    await expect(modeBtn(page, 'watch')).toHaveAttribute('aria-pressed', 'true');
  });

  test('«Спробуй»: the child taps each jump; the answer appears and is counted', async ({ page }) => {
    await page.clock.install();
    await page.goto(LINE);
    const ex = await readExample(page);
    await watchAndOpenTry(page);
    await expect(eq(page)).toHaveText(/= \?$/);
    // the numbers are buttons now (keyboard and screen readers too)
    await expect(page.getByRole('button', { name: `Число ${ex.a + ex.dir}`, exact: true })).toBeVisible();
    await jumpTo(page, ex);
    const result = ex.a + ex.dir * ex.b;
    await expect(eq(page)).toHaveText(new RegExp(`= ${result}$`));
    await expect(page.locator('#hint-text-numline')).toContainText('Молодець!');
    await expect(page.locator('#svg-numline text[data-total-label]')).toHaveText(`${ex.dir > 0 ? '+' : '−'}${ex.b}`);
    await expect(page.locator('#text-next-numline')).toHaveText('Новий приклад');
    await expect(next(page)).toHaveClass(/ready/);

    await page.goto('/#/math');
    await expect(page.locator('#line-solved-count')).toHaveText('Розв’язано на промені: 1 ⭐');
  });

  test('«Спробуй»: a jump too far or the wrong way gets a hint and the frog stays', async ({ page }) => {
    await page.clock.install();
    await page.addInitScript(() => { Math.random = () => 0.3; }); // 3 + 3 (an addition with room on both sides)
    await page.goto(LINE);
    const ex = await readExample(page);
    expect(ex.dir).toBe(1);
    await watchAndOpenTry(page);
    await num(page, ex.a + 2).click(); // skipping a step
    await expect(page.locator('#hint-text-numline')).toHaveText('Не поспішай: стрибай по одному кроку вправо, на сусіднє число.');
    await num(page, ex.a - 1).click(); // the wrong way
    await expect(page.locator('#hint-text-numline')).toHaveText('Жабка стрибає вправо — ми додаємо.');
    await expect(page.locator('#svg-numline path[data-jump]')).toHaveCount(0);
    await next(page).click(); // not solved yet
    await expect(page.locator('#hint-text-numline')).toHaveText('Спершу допоможи жабці доскакати — тоді буде новий приклад.');
    // the keyboard works too
    await num(page, ex.a + 1).focus();
    await page.keyboard.press('Enter');
    await page.clock.runFor(1500);
    await expect(page.locator('#svg-numline path[data-jump]')).toHaveCount(1);
    // only the jump the frog has just made carries an arrowhead (it points at the frog)
    await expect(page.locator('#svg-numline polygon[data-head]:visible')).toHaveCount(1);
  });

  test('"Новий приклад" gives another example and starts with watching again', async ({ page }) => {
    await page.clock.install();
    await page.goto(LINE);
    const ex = await readExample(page);
    await watchAndOpenTry(page);
    await jumpTo(page, ex);
    const before = await eq(page).textContent();
    await next(page).click();
    await expect(eq(page)).not.toHaveText(before.replace(/= \d+$/, '= ?'));
    await expect(eq(page)).toHaveText(/= \?$/);
    await expect(modeBtn(page, 'watch')).toHaveAttribute('aria-pressed', 'true');
    await expect(modeBtn(page, 'try')).toHaveAttribute('aria-disabled', 'true');
  });

  test('only addition or only subtraction', async ({ page }) => {
    await page.goto(LINE);
    await page.getByRole('button', { name: 'Лише віднімання' }).click();
    await expect(page.getByRole('button', { name: 'Лише віднімання' })).toHaveAttribute('aria-pressed', 'true');
    for (let i = 0; i < 5; i++) {
      await expect(eq(page)).toHaveText(/^\d+ − \d+ = \?$/);
      await page.getByRole('button', { name: 'Лише додавання' }).click();
      await expect(eq(page)).toHaveText(/^\d+ \+ \d+ = \?$/);
      await page.getByRole('button', { name: 'Лише віднімання' }).click();
    }
  });
});
