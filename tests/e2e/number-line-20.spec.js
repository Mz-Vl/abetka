import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  // Math.random as usual, unless a test queues values in window.__seq (the trainers keep a reference to it)
  await page.addInitScript(() => {
    const orig = Math.random;
    Math.random = () => (window.__seq && window.__seq.length ? window.__seq.shift() : orig());
  });
});

const LINE = '/#/math/line';
const eq = (page) => page.locator('#line-equation');
const next = (page) => page.locator('#btn-next-numline');
const num = (page, n) => page.locator(`#svg-numline .line-number[data-n="${n}"]`);
const labels = (page) => page.locator('#svg-numline .line-number text');
const range = (page, n) => page.getByRole('button', { name: `У межах ${n}`, exact: true });

/** «8 + 5»: op '+' (0.1), the sum 13 (0.25), 5 jumps (0.45). */
async function pick8plus5(page) {
  await page.evaluate(() => { window.__seq = [0.1, 0.25, 0.45]; });
}

/** x of the centre of an element's box. */
const centreX = async (loc) => { const b = await loc.boundingBox(); return b.x + b.width / 2; };

test.describe('Maths: the number line within 20', () => {
  test('within 20: a stretch of 11 numbers around the example, 10 stands out; the choice is kept', async ({ page }) => {
    await page.clock.install();
    await page.goto(LINE);
    await expect(range(page, 10)).toHaveAttribute('aria-pressed', 'true');
    await expect(labels(page)).toHaveText(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    await expect(num(page, 10)).not.toHaveClass(/ten/);

    await pick8plus5(page);
    await range(page, 20).click();
    await expect(range(page, 20)).toHaveAttribute('aria-pressed', 'true');
    await expect(eq(page)).toHaveText('8 + 5 = ?');
    await expect(labels(page)).toHaveText(['6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16']);
    await expect(num(page, 10)).toHaveClass(/ten/);
    await expect(page.locator('#svg-numline')).toHaveAttribute('aria-label', 'Числовий промінь, числа від 6 до 16. Жабка на числі 8.');
    // the frog stands on 8, then lands on 13 — on the numbers, not on the slots
    const frog = page.locator('#svg-numline .line-frog');
    expect(Math.abs(await centreX(frog) - await centreX(num(page, 8).locator('line')))).toBeLessThan(3);
    // two wrong taps open «Дивись»: the frog shows the jumps
    await num(page, 10).click();
    await num(page, 10).click();
    await page.locator('.line-mode-btn[data-mode="watch"]').dispatchEvent('click');
    await page.clock.runFor(30000);
    await expect(eq(page)).toHaveText('8 + 5 = 13');
    expect(Math.abs(await centreX(frog) - await centreX(num(page, 13).locator('line')))).toBeLessThan(3);
    await expect(page.locator('#svg-numline [data-total-label]')).toHaveText('+5');

    // kept after a reload; every example is in the second ten
    await page.reload();
    await expect(range(page, 20)).toHaveAttribute('aria-pressed', 'true');
    const [, a, op, b] = (await eq(page).textContent()).match(/^(\d+) ([+−]) (\d+) = \?$/);
    const r = op === '+' ? Number(a) + Number(b) : Number(a) - Number(b);
    expect(Math.max(Number(a), r)).toBeGreaterThan(10);
    await expect(num(page, Number(a))).toHaveClass(/start/);
    await expect(num(page, r)).toHaveCount(1); // the answer is on the stretch shown

    // back to 10: the whole line 0–10 again
    await range(page, 10).click();
    await expect(labels(page)).toHaveText(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });

  test('«Спробуй» within 20: tapping the numbers past ten solves the example', async ({ page }) => {
    await page.clock.install();
    await page.goto(LINE);
    await pick8plus5(page);
    await range(page, 20).click();
    await expect(page.getByRole('button', { name: 'Число 9', exact: true })).toBeVisible();
    // a number two steps ahead is not a jump
    await page.getByRole('button', { name: 'Число 10', exact: true }).click();
    await expect(page.locator('#hint-text-numline')).toContainText('Не поспішай');
    for (const n of [9, 10, 11, 12, 13]) {
      await page.getByRole('button', { name: `Число ${n}`, exact: true }).click();
      await page.clock.runFor(1500);
    }
    await expect(eq(page)).toHaveText('8 + 5 = 13');
    await expect(page.locator('#hint-text-numline')).toHaveText('Молодець! 8 + 5 = 13 ⭐');
    await expect(num(page, 13)).toHaveClass(/result/);
  });
});
