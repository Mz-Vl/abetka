import { expect, test } from './fixtures.js';
import { spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  // Math.random as usual, unless a test queues values in window.__seq (the trainers keep a reference to it)
  await page.addInitScript(() => {
    const orig = Math.random;
    Math.random = () => (window.__seq && window.__seq.length ? window.__seq.shift() : orig());
  });
});

const COMPARE = '/#/math/compare';
const hint = (page) => page.locator('#hint-text-compare');
const signBtn = (page, name) => page.getByRole('button', { name, exact: true });
const range = (page, scope, n) => page.locator(`[data-${scope}-range="${n}"]`);

/** 17 and 13: not equal (0.9), a = 17 (0.85), b = 13 (0.66), the objects. */
const pick17and13 = (page) => page.evaluate(() => { window.__seq = [0.9, 0.85, 0.66, 0.1, 0.5]; });

test.describe('Maths: comparing within 20', () => {
  test('«20»: two numbers with the bigger past ten, rows of ten; one setting with the other screens', async ({ page }) => {
    await page.goto(COMPARE);
    await expect(range(page, 'cmp', 10)).toHaveAttribute('aria-pressed', 'true');
    await pick17and13(page);
    await range(page, 'cmp', 20).click();
    await expect(range(page, 'cmp', 20)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#cmp-a')).toHaveText('17');
    await expect(page.locator('#cmp-b')).toHaveText('13');
    await expect(page.locator('#cmp-row-a .cmp-item')).toHaveCount(17);
    await expect(page.locator('#cmp-row-b .cmp-item')).toHaveCount(13);
    await expect.poll(() => spoken(page)).toContain('Порівняй: сімнадцять і тринадцять.');
    // the objects come after a wrong sign
    await page.getByRole('button', { name: 'Менше', exact: true }).click();
    await expect(page.locator('#cmp-rows')).toBeVisible();
    // the 11th object starts a new line, right under the first: a ten per line
    const first = await page.locator('#cmp-row-a .cmp-item').nth(0).boundingBox();
    const eleventh = await page.locator('#cmp-row-a .cmp-item').nth(10).boundingBox();
    expect(Math.abs(eleventh.x - first.x)).toBeLessThan(1);
    expect(eleventh.y).toBeGreaterThan(first.y);

    // the examples and the number line follow
    await page.goto('/#/math/examples');
    await expect(range(page, 'ex', 20)).toHaveAttribute('aria-pressed', 'true');
    await range(page, 'ex', 10).click();
    await page.goto(COMPARE);
    await expect(range(page, 'cmp', 10)).toHaveAttribute('aria-pressed', 'true');
    expect(Number(await page.locator('#cmp-a').textContent())).toBeLessThanOrEqual(10);
    expect(Number(await page.locator('#cmp-b').textContent())).toBeLessThanOrEqual(10);
  });

  test('both past ten: the second mistake says to compare what comes after the ten', async ({ page }) => {
    await page.goto(COMPARE);
    await pick17and13(page);
    await range(page, 'cmp', 20).click();
    await signBtn(page, 'Менше').click();
    await expect(hint(page)).toHaveText('Ні. Склади пари: зайві предмети там, де більше.');
    // the four pears without a pair light up
    await expect(page.locator('#cmp-row-a .cmp-item.extra')).toHaveCount(4);
    await signBtn(page, 'Дорівнює').click();
    await expect(hint(page)).toHaveText('Ні. В обох числах є десяток — порівняй, що після нього: 7 і 3.');
    await signBtn(page, 'Більше').click();
    await expect(page.locator('#cmp-slot')).toHaveText('>');
    await expect(hint(page)).toHaveText('Правильно! 17 більше, ніж 13. ⭐');
    await expect.poll(() => spoken(page)).toContain('Сімнадцять більше, | ніж тринадцять.');
  });
});
