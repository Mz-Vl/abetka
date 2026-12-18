import { expect, test } from './fixtures.js';
import { digitUrl, spoken, stubSpeech, traceDigit } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const modeBtn = (page, mode) => page.locator(`.mode-btn[data-stage="digit"][data-mode="${mode}"]`);
const next = (page) => page.locator('#btn-next-stage-digit');

/** Watches the morph and the strokes to the end (fake clock) and opens tracing with "Next". */
async function openDigitTrace(page) {
  for (let i = 0; i < 2; i++) {
    await page.clock.runFor(20000);
    await expect(next(page)).toHaveClass(/ready/);
    await next(page).click();
  }
  await expect(modeBtn(page, 'trace')).toHaveAttribute('aria-pressed', 'true');
}

test.describe('Maths: digits', () => {
  test('the «Цифри» tile of the maths home opens the digits in the school order 1 … 9, 0', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Математика' }).click();
    await expect(page).toHaveURL(/#\/math$/);
    await expect(page).toHaveTitle('Математика · Першачок');
    // the header counter counts letters, so it is not shown in maths
    await expect(page.locator('#progress-counter')).toBeHidden();
    await page.getByRole('link', { name: 'Цифри', exact: true }).click();
    await expect(page).toHaveURL(/#\/math\/digits$/);
    await expect(page.getByRole('heading', { name: 'Цифри', level: 1 })).toBeVisible();
    await expect(page.locator('[data-nav="math"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#digit-chips .digit-chip')).toHaveText(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']);
    await expect(page).toHaveTitle('Цифри · Математика · Першачок');

    await page.getByRole('link', { name: 'Цифра 3, три' }).click();
    await expect(page).toHaveURL(/#\/math\/3$/);
    await expect(page.locator('#heading-stage-digit')).toHaveText('Цифра 3');
    await expect(page.locator('[data-nav="math"]')).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle('Цифра 3 · Математика · Першачок');
  });

  test('a digit shows its word and as many dots as it means', async ({ page }) => {
    await page.goto(digitUrl('7'));
    await expect(page.locator('#active-digit-badge')).toHaveText('7');
    await expect(page.locator('#digit-word-pill')).toHaveText('сім');
    await expect(page.locator('#digit-count .count-dot')).toHaveCount(7);
    await expect(page.locator('#digit-count')).toHaveAttribute('aria-label', 'сім: 7 кружечків');
    await page.goto(digitUrl('0'));
    await expect(page.locator('#digit-count .count-dot')).toHaveCount(0);
    await expect(page.locator('#digit-count')).toContainText('жодного');
  });

  test('guided order: morph → strokes → trace, then "Next" goes to the next digit', async ({ page }) => {
    await page.clock.install();
    await page.goto(digitUrl('5'));
    await expect(modeBtn(page, 'morph')).toHaveAttribute('aria-pressed', 'true');
    await expect(modeBtn(page, 'trace')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#text-next-stage-digit')).toHaveText('Далі: Штрихи');
    await modeBtn(page, 'trace').click({ force: true });
    await expect(page.locator('#hint-text-digit')).toHaveText('Спочатку подивись «Перетворення» до кінця, а тоді — «Обведи».');

    await openDigitTrace(page);
    // 5 is written in two strokes: the stick with the belly, then the flag
    await expect(page.locator('#legend-stage-digit .stroke-pill')).toHaveText(['1. Паличка й півовал', '2. Прапорець']);
    await expect(page.locator('#text-next-stage-digit')).toHaveText('Далі: цифра 6');
    await traceDigit(page, '5');
    await expect(page.locator('#hint-text-digit')).toContainText('Чудово! Ти написав цифру 5');
    await expect.poll(() => spoken(page)).toContain('Чудово!');
    await expect(next(page)).toHaveClass(/ready/);
    await next(page).click();
    await expect(page).toHaveURL(/#\/math\/6$/);
    // a new digit starts with the morph again
    await expect(modeBtn(page, 'morph')).toHaveAttribute('aria-pressed', 'true');
    await expect(modeBtn(page, 'trace')).toHaveAttribute('aria-disabled', 'true');
  });

  test('a traced digit is counted on its chip and kept after a reload', async ({ page }) => {
    await page.clock.install();
    await page.goto(digitUrl('1'));
    await openDigitTrace(page);
    await traceDigit(page, '1');
    await expect(page.locator('#hint-text-digit')).toContainText('Чудово!');
    await page.goto('/#/math');
    await expect(page.locator('#digits-count')).toHaveText('⭐ 1 з 10');
    await page.goto('/#/math/digits');
    const chip = page.getByRole('link', { name: 'Цифра 1, один, написано 1 раз' });
    await expect(chip).toHaveClass(/progress-done/);
    await expect(chip.locator('.chip-count')).toHaveText('1');
    await page.reload();
    await expect(page.locator('#digit-chips .digit-chip').first().locator('.chip-count')).toHaveText('1');
    // letters progress is separate
    const letters = await page.evaluate(() => localStorage.getItem('abetka-progress-v1'));
    expect(letters).toBeNull();
  });

  test('arrows, keys and the wrap-around from 0 to 1', async ({ page }) => {
    await page.goto(digitUrl('9'));
    await page.locator('#btn-next-digit').click();
    await expect(page).toHaveURL(/#\/math\/0$/);
    await page.locator('#btn-next-digit').click();
    await expect(page).toHaveURL(/#\/math\/1$/);
    await page.locator('#btn-prev-digit').click();
    await expect(page).toHaveURL(/#\/math\/0$/);
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(/#\/math\/9$/);
    await expect(page.locator('#swipe-toast')).toHaveText('Цифра 9');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#heading-stage-digit')).toHaveText('Цифра 0');
  });

  test('the squared notebook: the digit sits in its outlined cell', async ({ page }) => {
    await page.goto(digitUrl('4'));
    const cell = page.locator('#svg-stage-digit .cell-grid rect');
    await expect(cell).toHaveCount(1);
    await expect(page.locator('#svg-stage-digit .calligraphy-grid')).toHaveCount(0);
  });

  test('an unknown digit address opens the digits list', async ({ page }) => {
    await page.goto('/#/math/42');
    await expect(page.getByRole('heading', { name: 'Математика' })).toBeVisible();
  });

  test('resetting progress clears the digits too', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('abetka-math-v1', JSON.stringify({ digits: { 2: { stars: 3, times: 4 } } }));
    });
    await page.goto('/#/math');
    await expect(page.locator('#digit-chips .digit-chip').nth(1).locator('.chip-count')).toHaveText('4');
    await page.goto('/#/settings');
    page.once('dialog', (d) => d.accept());
    await page.locator('#btn-reset-progress').click();
    await page.goto('/#/math');
    await expect(page.locator('#digit-chips .chip-count')).toHaveCount(0);
  });

  test('touching the canvas stops the page from scrolling under the finger', async ({ page }) => {
    await page.clock.install();
    await page.goto(digitUrl('1'));
    await openDigitTrace(page);
    const [start, end] = await page.evaluate(async () => {
      const svg = document.getElementById('svg-stage-digit');
      window.scrollTo({ top: 0 });
      await new Promise((r) => requestAnimationFrame(r));
      // a smooth scroll is still going on (as right after a mode switch) when the child starts writing
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      const r = svg.getBoundingClientRect();
      const at = { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
      svg.dispatchEvent(new PointerEvent('pointerdown', at));
      const startY = window.scrollY;
      await new Promise((res) => setTimeout(res, 500));
      const endY = window.scrollY;
      svg.dispatchEvent(new PointerEvent('pointerup', at));
      return [startY, endY];
    });
    expect(end).toBe(start);
  });
});
