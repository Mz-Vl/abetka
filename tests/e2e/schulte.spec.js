import { expect, test } from '@playwright/test';
import { spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  await page.clock.install({ time: new Date('2026-09-01T09:00:00') });
});

/** Opens the page and stops the clock: time goes only with runFor, so the times are exact. */
async function open(page, url) {
  await page.goto(url);
  await page.clock.pauseAt(new Date('2026-09-01T09:05:00'));
}

const SCHULTE = '/#/math/schulte';
const cell = (page, n) => page.locator(`#schulte-grid .schulte-cell[data-n="${n}"]`);
const hint = (page) => page.locator('#hint-text-schulte');
const target = (page) => page.locator('#schulte-target');
const clock = (page) => page.locator('#schulte-time');

/** What was said: the speech runs on timers too, so the paused clock is moved on while waiting. */
const said = (page) => async () => { await page.clock.runFor(300); return spoken(page); };

/** Taps the numbers in the given order, `ms` apart. */
async function tapAll(page, numbers, ms = 1000) {
  for (const [i, n] of numbers.entries()) {
    await cell(page, n).click();
    if (i < numbers.length - 1) await page.clock.runFor(ms);
  }
}
const upTo = (last, step = 1) => Array.from({ length: last }, (_, i) => (i + 1) * step);
/** Taps 1…last in order, `ms` apart. */
const solve = (page, last, ms) => tapAll(page, upTo(last), ms);

test.describe('Maths: the Schulte table', () => {
  test('opens from the maths screen: 1–16 scattered, find 1, asked aloud', async ({ page }) => {
    await open(page, '/#/math');
    await expect(page.locator('#schulte-done-count')).toBeHidden();
    await page.locator('#btn-open-schulte').click();
    await expect(page).toHaveURL(/#\/math\/schulte$/);
    await expect(page.getByRole('heading', { name: 'Знайди по черзі' })).toBeVisible();
    await expect(page.locator('[data-nav="math"]')).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle('Таблиця Шульте · Математика · Першачок');
    const cells = page.locator('#schulte-grid .schulte-cell');
    await expect(cells).toHaveCount(16);
    const numbers = (await cells.allTextContents()).map(Number);
    expect([...numbers].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(numbers, 'not in order').not.toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    await expect(target(page)).toHaveText('1');
    await expect(clock(page)).toHaveText('0 с');
    await expect(page.getByRole('button', { name: '4×4' })).toHaveAttribute('aria-pressed', 'true');
    await expect(hint(page)).toHaveText('Знайди числа від 1 до 16 по порядку. Почни з 1.');
    await expect.poll(said(page)).toContain('Знайди числа від одного до шістнадцяти по порядку.');
  });

  test('found numbers stay coloured; the clock goes from the first tap; the end is praised and kept', async ({ page }) => {
    await open(page, SCHULTE);
    await page.clock.runFor(5000); // looking before the first tap is not counted
    await expect(clock(page)).toHaveText('0 с');
    await cell(page, 1).click();
    await expect(cell(page, 1)).toHaveClass(/found/);
    await expect(cell(page, 1)).toHaveAttribute('aria-disabled', 'true');
    await expect(target(page)).toHaveText('2');
    await expect(hint(page)).toHaveText('Молодець! Тепер шукай 2.');
    await page.clock.runFor(3000);
    await expect(clock(page)).toHaveText('3 с');
    await cell(page, 1).dispatchEvent('click'); // found already: nothing happens
    await expect(hint(page)).toHaveText('Молодець! Тепер шукай 2.');
    await expect(page.locator('#btn-next-schulte')).not.toHaveClass(/ready/);

    for (let n = 2; n <= 16; n++) await cell(page, n).click();
    await expect(page.locator('#schulte-grid .schulte-cell.found')).toHaveCount(16);
    await expect(hint(page)).toHaveText('Готово! Твій час: 3 с ⭐');
    await expect(clock(page)).toHaveText('3 с');
    await expect(target(page)).toHaveText('✓');
    await expect(page.locator('#hint-schulte')).toHaveClass(/success-banner/);
    await expect(page.locator('#btn-next-schulte')).toHaveClass(/ready/);
    await expect(page.locator('#schulte-best')).toHaveText('Рекорд: 3 с');
    await expect.poll(said(page)).toContain('Готово!');
    await expect.poll(said(page)).toContain('Твій час: 3 секунди.');
    // the clock has stopped
    await page.clock.runFor(4000);
    await expect(clock(page)).toHaveText('3 с');

    await page.goto('/#/math');
    await expect(page.locator('#schulte-done-count')).toHaveText('Таблиць пройдено: 1 ⭐ · рекорд 1–16: 3 с');
  });

  test('a wrong tap shakes and says which number it was; after three the right cell calls', async ({ page }) => {
    await open(page, SCHULTE);
    await cell(page, 7).click();
    await expect(cell(page, 7)).not.toHaveClass(/found/);
    await expect(hint(page)).toHaveText('Це 7. Шукай 1.');
    await expect.poll(said(page)).toContain('Це сім.');
    await expect(target(page)).toHaveText('1');
    await cell(page, 9).click();
    await expect(cell(page, 1)).not.toHaveClass(/nudge/);
    await cell(page, 12).click();
    await expect(cell(page, 1)).toHaveClass(/nudge/);
    await cell(page, 1).click();
    await expect(cell(page, 1)).not.toHaveClass(/nudge/);
    // the count of misses starts again for the next number
    await cell(page, 5).click();
    await cell(page, 6).click();
    await expect(cell(page, 2)).not.toHaveClass(/nudge/);
  });

  test('1–9: a 3×3 table, kept after a reload, with its own record', async ({ page }) => {
    await open(page, SCHULTE);
    await page.getByRole('button', { name: '3×3' }).click();
    await expect(page.getByRole('button', { name: '3×3' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#schulte-grid .schulte-cell')).toHaveCount(9);
    await expect(hint(page)).toHaveText('Знайди числа від 1 до 9 по порядку. Почни з 1.');
    await expect.poll(said(page)).toContain('від одного до дев’яти');
    await solve(page, 9, 2000);
    await expect(hint(page)).toHaveText('Готово! Твій час: 16 с ⭐');

    await page.reload();
    await page.clock.pauseAt(new Date('2026-09-01T09:10:00'));
    await expect(page.locator('#schulte-grid .schulte-cell')).toHaveCount(9);
    await expect(page.locator('#schulte-best')).toHaveText('Рекорд: 16 с');
    await page.getByRole('button', { name: '4×4' }).click();
    await expect(page.locator('#schulte-grid .schulte-cell')).toHaveCount(16);
    await expect(page.locator('#schulte-best')).toBeHidden();
    await page.goto('/#/math');
    await expect(page.locator('#schulte-done-count')).toHaveText('Таблиць пройдено: 1 ⭐ · рекорд 1–9: 16 с');
  });

  test('a faster table is a new record, a slower one shows the record to beat', async ({ page }) => {
    await open(page, SCHULTE);
    await page.getByRole('button', { name: '3×3' }).click();
    await solve(page, 9, 2000);
    await page.locator('#btn-next-schulte').click();
    await expect(page.locator('#schulte-grid .schulte-cell.found')).toHaveCount(0);
    await expect(clock(page)).toHaveText('0 с');
    await solve(page, 9, 1000);
    await expect(hint(page)).toHaveText('Новий рекорд: 8 с! 🏆');
    await expect.poll(said(page)).toContain('Новий рекорд!');
    await expect(page.locator('#schulte-best')).toHaveText('Рекорд: 8 с');
    await page.locator('#btn-next-schulte').click();
    await solve(page, 9, 1500);
    await expect(hint(page)).toHaveText('Готово! Твій час: 12 с. Рекорд: 8 с ⭐');
  });

  test('«Нова таблиця» or leaving the screen mid-way starts a fresh table', async ({ page }) => {
    await open(page, SCHULTE);
    await cell(page, 1).click();
    await cell(page, 2).click();
    await page.clock.runFor(2000);
    const before = await page.locator('#schulte-grid .schulte-cell').allTextContents();
    await page.locator('#btn-next-schulte').click();
    await expect(page.locator('#schulte-grid .schulte-cell.found')).toHaveCount(0);
    await expect(target(page)).toHaveText('1');
    await expect(clock(page)).toHaveText('0 с');
    expect(await page.locator('#schulte-grid .schulte-cell').allTextContents()).not.toEqual(before);

    await cell(page, 1).click();
    await page.locator('.letter-bar a[href="#/math"]').filter({ visible: true }).click();
    await expect(page).toHaveURL(/#\/math$/);
    await page.locator('#btn-open-schulte').click();
    await expect(page.locator('#schulte-grid .schulte-cell.found')).toHaveCount(0);
    await expect(clock(page)).toHaveText('0 с');
    await page.goto('/#/math');
    await expect(page.locator('#schulte-done-count')).toBeHidden();
  });

  test('backwards: 16 first, then 15…; a number already passed is no mistake; its own record', async ({ page }) => {
    await open(page, SCHULTE);
    await page.getByRole('button', { name: 'Назад' }).click();
    await expect(page.getByRole('button', { name: 'Назад' })).toHaveAttribute('aria-pressed', 'true');
    await expect(target(page)).toHaveText('16');
    await expect(hint(page)).toHaveText('Знайди числа від 16 до 1 у зворотному порядку. Почни з 16.');
    await expect.poll(said(page)).toContain('від шістнадцяти до одного у зворотному порядку.');
    await cell(page, 1).click();
    await expect(hint(page)).toHaveText('Це 1. Шукай 16.');
    await cell(page, 16).click();
    await expect(target(page)).toHaveText('15');
    await cell(page, 16).dispatchEvent('click'); // found already
    await expect(hint(page)).toHaveText('Молодець! Тепер шукай 15.');
    await page.clock.runFor(1000);
    await tapAll(page, upTo(15).reverse(), 1000);
    await expect(hint(page)).toHaveText('Готово! Твій час: 15 с ⭐');
    await expect(page.locator('#schulte-best')).toHaveText('Рекорд: 15 с');
    // forwards has no record yet
    await page.getByRole('button', { name: 'Вперед' }).click();
    await expect(target(page)).toHaveText('1');
    await expect(page.locator('#schulte-best')).toBeHidden();
    await page.goto('/#/math');
    await expect(page.locator('#schulte-done-count')).toHaveText('Таблиць пройдено: 1 ⭐ · рекорд 16–1: 15 с');
  });

  test('by tens: 10, 20 … 90 in a 3×3 table, said in words; kept after a reload', async ({ page }) => {
    await open(page, SCHULTE);
    await page.getByRole('button', { name: '3×3' }).click();
    await page.getByRole('button', { name: 'по 10', exact: true }).click();
    const cells = page.locator('#schulte-grid .schulte-cell');
    await expect(cells).toHaveCount(9);
    expect((await cells.allTextContents()).map(Number).sort((a, b) => a - b)).toEqual(upTo(9, 10));
    await expect(target(page)).toHaveText('10');
    await expect(hint(page)).toHaveText('Знайди десятки від 10 до 90 по порядку. Почни з 10.');
    await expect.poll(said(page)).toContain('Знайди десятки від десяти до дев’яноста по порядку.');
    await cell(page, 40).click();
    await expect(hint(page)).toHaveText('Це 40. Шукай 10.');
    await page.clock.runFor(1000); // the clock is going: a fixed second, so the time stays exact
    expect(await spoken(page)).toContain('Шукай десять.');
    await tapAll(page, upTo(9, 10), 1000);
    await expect(hint(page)).toHaveText('Готово! Твій час: 9 с ⭐');

    await page.reload();
    await page.clock.pauseAt(new Date('2026-09-01T09:10:00'));
    await expect(page.getByRole('button', { name: 'по 10', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: '3×3' })).toHaveAttribute('aria-pressed', 'true');
    await expect(cells).toHaveCount(9);
    await expect(page.locator('#schulte-best')).toHaveText('Рекорд: 9 с');
    await page.goto('/#/math');
    await expect(page.locator('#schulte-done-count')).toHaveText('Таблиць пройдено: 1 ⭐ · рекорд 10–90: 9 с');
  });

  test('by hundreds, backwards: 1600 first; every number fits its cell', async ({ page }) => {
    await open(page, SCHULTE);
    await page.getByRole('button', { name: 'Назад' }).click();
    await page.getByRole('button', { name: 'по 100' }).click();
    await expect(page.locator('#schulte-grid .schulte-cell')).toHaveCount(16);
    await expect(target(page)).toHaveText('1600');
    await expect(hint(page)).toHaveText('Знайди сотні від 1600 до 100 у зворотному порядку. Почни з 1600.');
    await expect.poll(said(page)).toContain('Почни з тисячі шестисот.');
    // four digits stay inside the cell, also on the smallest phone
    await page.setViewportSize({ width: 320, height: 568 });
    const fits = await page.locator('#schulte-grid .schulte-cell').evaluateAll((els) => els.every((el) => el.scrollWidth <= el.clientWidth));
    expect(fits).toBe(true);
    await cell(page, 1600).click();
    await cell(page, 1400).click();
    await expect(hint(page)).toHaveText('Це 1400. Шукай 1500.');
    await expect.poll(said(page)).toContain('Шукай 1500.');
  });
});
