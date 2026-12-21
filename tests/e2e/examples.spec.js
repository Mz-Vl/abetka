import { expect, settled, test } from './fixtures.js';
import { spoken, stubSpeech, statsRow } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const EXAMPLES = '/#/math/examples';
const eq = (page) => page.locator('#ex-equation');
const hint = (page) => page.locator('#hint-text-examples');
const answerBtn = (page, n) => page.getByRole('button', { name: `Відповідь ${n}`, exact: true });
const next = (page) => page.locator('#btn-next-examples');

/** The example on the screen: "3 + 4 = ?" → { a: 3, b: 4, dir: 1, result: 7 }. */
async function readExample(page) {
  const m = (await eq(page).textContent()).match(/^(\d+) ([+−]) (\d+) = \?$/);
  expect(m, 'an unsolved example').not.toBeNull();
  const a = Number(m[1]), b = Number(m[3]), dir = m[2] === '+' ? 1 : -1;
  return { a, b, dir, result: a + dir * b };
}

test.describe('Maths: examples', () => {
  test('opens from the maths screen and asks the question aloud', async ({ page }) => {
    await page.goto('/#/math');
    await page.locator('#btn-open-examples').click();
    await settled(page); // the exercise loads when its screen first opens
    await expect(page).toHaveURL(/#\/math\/examples$/);
    await expect(page.getByRole('heading', { name: 'Розв’яжи приклад' })).toBeVisible();
    await expect(page.locator('[data-nav="math"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#brand-title')).toHaveText('Математика');
    await expect(page).toHaveTitle('Приклади · Математика · Першачок');
    const ex = await readExample(page);
    await expect(hint(page)).toHaveText(`Скільки буде ${ex.a} ${ex.dir > 0 ? '+' : '−'} ${ex.b}? Натисни відповідь.`);
    await expect.poll(() => spoken(page)).toMatch(/(плюс|мінус) [^|]+\?/);
    // the pad has every answer 0–10
    await expect(page.locator('#ex-pad .ex-answer:visible')).toHaveText(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });

  test('the right answer: the example is shown solved, praised and counted', async ({ page }) => {
    await page.goto(EXAMPLES);
    const ex = await readExample(page);
    await next(page).click(); // not solved yet: no new example
    await expect(hint(page)).toHaveText('Спершу розв’яжи приклад. Не знаєш — натисни «На промені».');
    await expect(next(page)).not.toHaveClass(/ready/);

    await answerBtn(page, ex.result).click();
    await expect(eq(page)).toHaveText(new RegExp(`= ${ex.result}$`));
    await expect(answerBtn(page, ex.result)).toHaveClass(/right/);
    await expect(hint(page)).toHaveText(new RegExp(`^Правильно! .* = ${ex.result} ⭐$`));
    await expect.poll(() => spoken(page)).toContain('Правильно!');
    await expect(next(page)).toHaveClass(/ready/);
    // the other answers can no longer be picked
    await expect(answerBtn(page, ex.result === 0 ? 1 : 0)).toHaveAttribute('aria-disabled', 'true');

    await next(page).click();
    const second = await readExample(page);
    expect(second).not.toEqual(ex);
    await expect(answerBtn(page, ex.result)).not.toHaveClass(/right/);
    await expect(next(page)).not.toHaveClass(/ready/);

    await page.goto('/#/math');
    await expect(page.locator('#examples-solved-count')).toHaveText('⭐ 1');
  });

  test('a wrong answer shakes with a hint and is not crossed out; the number line is offered', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0.3; }); // 3 + 3
    await page.goto(EXAMPLES);
    await expect(eq(page)).toHaveText('3 + 3 = ?');
    await answerBtn(page, 5).click();
    // a miss by one is not named: «Майже» would give the answer away
    await expect(hint(page)).toHaveText('Ні, не 5. Спробуй ще раз.');
    // red for a moment, then an answer like the others: no guessing by crossing out
    const five = answerBtn(page, 5);
    await expect(five).not.toHaveClass(/wrong/);
    await expect(five).not.toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#btn-ex-line')).toHaveClass(/nudge-on/);
    // the second mistake points to the number line
    await answerBtn(page, 0).click();
    await expect(hint(page)).toHaveText('Ні, не 0. Тут плюс — додаємо, число стає більшим. Натисни «На промені» — жабка порахує.');
    // the same slip again is a mistake again
    await five.click();
    await expect(hint(page)).toHaveText('Ні, не 5. Спробуй ще раз. Натисни «На промені» — жабка порахує.');
    // the right answer still works; with mistakes it does not start a run
    await answerBtn(page, 6).click();
    await expect(eq(page)).toHaveText('3 + 3 = 6');
    await expect(page.locator('#ex-streak')).toBeHidden();
  });

  test('with reduced motion a wrong answer is not left crossed out; a quick second tap is a mistake too', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => { Math.random = () => 0.3; }); // 3 + 3
    await page.goto(EXAMPLES);
    const five = answerBtn(page, 5);
    // a second tap while still red counts: the red is no lock
    await five.click();
    await five.click();
    await expect(hint(page)).toHaveText('Ні, не 5. Спробуй ще раз. Натисни «На промені» — жабка порахує.');
    // no shake to end: the red goes by itself
    await expect(five).toHaveClass(/wrong/);
    await expect(five).not.toHaveClass(/wrong/);
  });

  test('«На промені» shows this example on the number line and comes back to it', async ({ page }) => {
    // the number line starts with its own example (3 + 3), the examples screen with another one
    await page.addInitScript(() => {
      const seq = [0.3, 0.3, 0.3, 0.9, 0.7, 0.2];
      Math.random = () => (seq.length ? seq.shift() : 0.5);
    });
    await page.clock.install();
    await page.goto(EXAMPLES);
    const ex = await readExample(page);
    const text = await eq(page).textContent();
    expect(text).not.toBe('3 + 3 = ?');
    const wrong = ex.result === 0 ? 1 : ex.result - 1;
    await answerBtn(page, wrong).click();
    await page.getByRole('button', { name: 'Покажи на промені' }).click();
    await expect(page).toHaveURL(/#\/math\/line$/);
    await expect(page.locator('#line-equation')).toHaveText(text);
    const back = page.getByRole('link', { name: '← До прикладу' });
    await expect(back).toBeVisible();
    // the choice of examples is not offered for one given example
    await expect(page.locator('[data-line-kind]').first()).toBeHidden();
    await page.clock.runFor(30000);
    await expect(page.locator('#line-equation')).toHaveText(text.replace('?', String(ex.result)));

    await back.click();
    await expect(page).toHaveURL(/#\/math\/examples$/);
    // the same example waits, still to be solved
    await expect(eq(page)).toHaveText(text);
    await expect(page.locator('#btn-ex-line')).toHaveClass(/nudge-on/);
    await answerBtn(page, ex.result).click();
    await expect(eq(page)).toHaveText(text.replace('?', String(ex.result)));

    // the number line opened from the maths screen has no way back to an example
    await page.goto('/#/math');
    await page.locator('#btn-open-line').click();
    await expect(page.locator('#btn-line-back-example')).toBeHidden();
    await expect(page.locator('[data-line-kind]').first()).toBeVisible();
  });

  test('only subtraction; a run without mistakes is shown', async ({ page }) => {
    await page.goto(EXAMPLES);
    await page.getByRole('button', { name: 'Лише віднімання' }).click();
    for (let i = 0; i < 3; i++) {
      const ex = await readExample(page);
      expect(ex.dir).toBe(-1);
      await answerBtn(page, ex.result).click();
      await expect(next(page)).toHaveClass(/ready/);
      if (i < 2) await next(page).click();
    }
    await expect(page.locator('#ex-streak')).toHaveText('Поспіль без помилок: 3 ⭐');
    await page.goto('/#/math');
    await expect(page.locator('#examples-solved-count')).toHaveText('⭐ 3');
    await expect(await statsRow(page, 'Математика', 'Приклади')).toContainText('підряд без помилок 3');
  });
});
