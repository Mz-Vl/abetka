import { expect, settled, test } from './fixtures.js';
import { spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const COUNT = '/#/math/count';
const hint = (page) => page.locator('#hint-text-count');
const items = (page) => page.locator('#count-field .count-item');
const answerBtn = (page, n) => page.getByRole('button', { name: `Відповідь ${n}`, exact: true });
const next = (page) => page.locator('#btn-next-count');
/** How many objects are on the card: the right answer. */
const howMany = (page) => items(page).count();
/** A wrong answer within the pad shown. */
const wrongOf = (n, max = 10) => (n === max ? n - 1 : n + 1);
/** What was said, without the silent phrase that unlocks the sound at the first tap. */
const said = (page) => page.evaluate(() => window.__spoken.filter((t) => t.trim()));

test.describe('Maths: counting («Лічба»)', () => {
  test('opens from the maths screen and asks aloud; objects in rows of five; the pad shows 1–10', async ({ page }) => {
    await page.goto('/#/math');
    await expect(page.locator('#count-solved-count')).toBeHidden(); // nothing counted yet
    await page.locator('#btn-open-count').click();
    await settled(page); // the exercise loads when its screen first opens
    await expect(page).toHaveURL(/#\/math\/count$/);
    await expect(page.getByRole('heading', { name: 'Порахуй' })).toBeVisible();
    await expect(page.locator('[data-nav="math"]')).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle('Лічба · Математика · Першачок');
    const n = await howMany(page);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(10);
    const rows = await page.locator('#count-field .count-row').evaluateAll((els) => els.map((e) => e.children.length));
    expect(rows).toEqual(n > 5 ? [5, n - 5] : [n]);
    await expect(hint(page)).toHaveText(/^Скільки [а-яіїєґ’]+\? Порахуй\.$/);
    // the speech is said phrase by phrase
    await expect.poll(() => spoken(page)).toMatch(/Скільки [а-яіїєґ’]+\? \| Порахуй\.$/);
    await expect(answerBtn(page, 1)).toBeVisible();
    await expect(answerBtn(page, 10)).toBeVisible();
    await expect(answerBtn(page, 11)).toBeHidden();
    await expect(page.locator('#count-pad .ex-answer:visible')).toHaveCount(10);
  });

  test('7 objects: a row of five and a row of two that starts under the first one, as in a «рамка»', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0.6; }); // within 10: 1 + 6 = 7
    await page.goto(COUNT);
    await expect(items(page)).toHaveCount(7);
    const lefts = await page.locator('#count-field .count-row').evaluateAll((rows) => rows.map((r) => r.firstElementChild.getBoundingClientRect().left));
    expect(lefts).toHaveLength(2);
    expect(Math.abs(lefts[0] - lefts[1])).toBeLessThan(1);
  });

  test('a tap marks an object as counted and a tap again takes it away — the voice does not count', async ({ page }) => {
    await page.goto(COUNT);
    await expect.poll(() => spoken(page)).toContain('Порахуй.');
    const before = await said(page);
    const first = items(page).first();
    await expect(first).toHaveAttribute('aria-pressed', 'false');
    await first.click();
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#count-field .count-item[aria-pressed="true"]')).toHaveCount(1);
    await first.click();
    await expect(first).toHaveAttribute('aria-pressed', 'false');
    expect(await said(page)).toEqual(before);
  });

  test('a wrong number: red for a moment, can be picked again; the hint never tells the number', async ({ page }) => {
    await page.goto(COUNT);
    const n = await howMany(page);
    const wrong = wrongOf(n);
    await answerBtn(page, wrong).click();
    await expect(hint(page)).toHaveText('Ні. Порахуй ще раз: торкайся кожного — порахований позначиться.');
    await expect.poll(() => spoken(page)).toMatch(/Ні\. \| Порахуй ще раз\.$|Ні\. Порахуй ще раз\.$/);
    await expect(answerBtn(page, wrong)).not.toHaveAttribute('aria-disabled', 'true');
    await expect(answerBtn(page, wrong)).not.toHaveClass(/wrong/); // only for a moment
    await expect(next(page)).not.toHaveClass(/ready/);
    // «Далі» waits for the answer
    await next(page).click();
    await expect(hint(page)).toHaveText('Спершу порахуй і вибери число.');
    const counted = JSON.parse(await page.evaluate(() => localStorage.getItem('abetka-math-v1') || '{}'));
    expect(counted.count?.solved || 0).toBe(0);
  });

  test('the right number: praised, counted with no first try after a mistake, then «Далі» is a new card', async ({ page }) => {
    await page.goto(COUNT);
    const n = await howMany(page);
    await answerBtn(page, wrongOf(n)).click();
    await answerBtn(page, n).click();
    await expect(hint(page)).toHaveText(`Правильно! Тут ${n}. ⭐`);
    await expect.poll(() => spoken(page)).toMatch(/Правильно! \| [А-ЯІЇЄҐ][а-яіїєґ’]+\.$/);
    await expect(answerBtn(page, n)).toHaveClass(/right/);
    await expect(answerBtn(page, wrongOf(n))).toHaveAttribute('aria-disabled', 'true');
    // the card is done: a tap marks nothing more
    await items(page).first().click();
    await expect(items(page).first()).toHaveAttribute('aria-pressed', 'false');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-math-v1')).count);
    expect(saved).toEqual({ solved: 1, firstTry: 0, best: 0 });
    await expect(next(page)).toHaveClass(/ready/);
    await next(page).click();
    await expect(hint(page)).toHaveText(/^Скільки/);
    await expect(answerBtn(page, n)).not.toHaveClass(/right/);
    await page.goto('/#/math');
    await expect(page.locator('#count-solved-count')).toBeVisible();
    await expect(page.locator('#count-solved-count')).toHaveText('⭐ 1');
  });

  test('two right at the first try: a streak; the parent sees «Лічба»', async ({ page }) => {
    await page.goto(COUNT);
    for (let i = 0; i < 2; i++) {
      await answerBtn(page, await howMany(page)).click();
      if (i === 0) await next(page).click();
    }
    await expect(page.locator('#count-streak')).toHaveText('Поспіль без помилок: 2 ⭐');
    await page.goto('/#/stats');
    const row = page.locator('section[aria-labelledby="stats-math-title"] .stats-list > div', { has: page.locator('dt', { hasText: /^Лічба$/ }) }).locator('dd');
    await expect(row).toHaveText('розв’язано 2 · з першої спроби 100 % · підряд без помилок 2');
  });

  test('within 20: 11–20 objects, the pad 1–20; the choice is the same for the other maths; a second mistake hints at the rows', async ({ page }) => {
    await page.goto(COUNT);
    await page.locator('[data-count-range="20"]').click();
    await expect(page.locator('[data-count-range="20"]')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => spoken(page)).toMatch(/Порахуй\. \| Скільки|Порахуй\.$/);
    const n = await howMany(page);
    expect(n).toBeGreaterThanOrEqual(11);
    expect(n).toBeLessThanOrEqual(20);
    await expect(page.locator('#count-pad .ex-answer:visible')).toHaveCount(20);
    await answerBtn(page, wrongOf(n, 20)).click();
    await answerBtn(page, wrongOf(n, 20)).click();
    await expect(hint(page)).toHaveText('Ні. У повному рядку — 5. Рахуй рядками: п’ять, а далі — ще по одному.');
    await expect.poll(() => spoken(page)).toMatch(/Рахуй рядками\.$/);
    // one setting for all the maths
    await page.goto('/#/math/compare');
    await expect(page.locator('[data-cmp-range="20"]')).toHaveAttribute('aria-pressed', 'true');
    await page.goto(COUNT);
    await expect(page.locator('[data-count-range="20"]')).toHaveAttribute('aria-pressed', 'true');
  });
});
