import { expect, settled, test } from './fixtures.js';
import { spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  // the pause before the next task is skipped with runFor
  await page.clock.install();
});

const question = (page) => page.locator('#sim-question');
const hint = (page) => page.locator('#hint-text-sim');
const count = (page) => page.locator('#sim-count');
const chip = (page, name) => page.locator('#sim-pairs').getByRole('button', { name });

/** Answers the task on the screen: the first letter, and the other one if that was wrong. Returns 'right' | 'wrong'. */
async function answer(page) {
  const btns = page.locator('#sim-answers .sim-answer');
  await btns.first().click();
  if (await page.locator('#sim-answers .sim-answer.right').count()) return 'right';
  await expect(hint(page)).toHaveText(/^Ні\. /);
  await btns.nth(1).click();
  await expect(page.locator('#sim-answers .sim-answer.right')).toHaveCount(1);
  return 'wrong';
}

test.describe('Letters: «Схожі літери» — two letters a child mixes up', () => {
  test('opens from the home screen with и/н: what tells them apart, a letter to name; the round ends with the table', async ({ page }) => {
    await page.goto('/#/');
    await expect(page.locator('#sim-count-home')).toBeHidden();
    await page.locator('#btn-open-similar').click();
    await settled(page);
    await expect(page).toHaveURL(/#\/similar$/);
    await expect(page).toHaveTitle('Схожі літери · Літери · Першачок');
    await expect(page.locator('[data-nav="home"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#sim-pairs .sim-pair')).toHaveCount(12);
    await expect(chip(page, 'и · н')).toHaveAttribute('aria-pressed', 'true');
    // the first time: «Чим відрізняються» is open, both letters with their tips
    await expect(page.locator('#sim-intro')).toHaveAttribute('open', '');
    await expect(page.locator('#sim-compare .sim-tip')).toHaveText(['Ии — риска йде навскіс угору, як гірка', 'Нн — риска рівна посередині, як сходинка']);
    await expect(page.locator('#sim-compare .sim-letter')).toHaveCount(8);
    // what tells them apart is lit on every form
    await expect(page.locator('#sim-compare .sim-letter:has(.sim-diff)')).toHaveCount(8);
    await expect(count(page)).toHaveText('0 / 10');
    await expect(page.locator('#sim-answers .sim-answer')).toHaveText([/^[Ии]$/, /^[Нн]$/]);

    let firstTry = 0;
    for (let i = 0; i < 9; i++) {
      const kind = await page.locator('#sim-stage').getAttribute('data-kind');
      expect(['print', 'script', 'hear', 'gap']).toContain(kind);
      if (kind === 'print') await expect(question(page)).toHaveText('Яка це буква?');
      if (kind === 'hear') await expect.poll(() => spoken(page)).toMatch(/Покажи букву (И|Ен)\./);
      const r = await answer(page);
      if (r === 'right') firstTry += 1;
      await expect(hint(page)).toHaveText(/^Так! /);
      await expect(count(page)).toHaveText(`${i + 1} / 10`);
      await page.clock.runFor(1600);
    }
    // the last task: all of one letter in a table of both, printed and script
    await expect(page.locator('#sim-stage')).toHaveAttribute('data-kind', 'find');
    await expect(page.locator('#sim-answers')).toBeHidden();
    const target = (await question(page).textContent()).endsWith('И') ? 'И' : 'Н';
    const other = target === 'И' ? 'Н' : 'И';
    await expect(page.locator('.sim-tile')).toHaveCount(12);
    await page.locator(`.sim-tile[data-letter="${other}"]`).first().click();
    await expect(hint(page)).toHaveText(/^Ні\. Порівняй: /);
    const right = page.locator(`.sim-tile[data-letter="${target}"]`);
    for (let i = 0; i < 6; i++) await right.nth(i).click();
    await expect(page.locator('.sim-tile.right')).toHaveCount(6);
    await page.clock.runFor(1600);
    await expect(question(page)).toHaveText('🎉');
    await expect(hint(page)).toHaveText(`Готово! З першого разу — ${firstTry} з 10 ⭐`);
    await expect(page.locator('#btn-next-sim')).toBeVisible();
    // counted on the home tile
    await page.goto('/#/');
    await expect(page.locator('#sim-count-home')).toContainText(String(firstTry));
  });

  test('a wrong answer tells both letters apart and never which one is shown', async ({ page }) => {
    await page.goto('/#/similar');
    const btns = page.locator('#sim-answers .sim-answer');
    await expect(btns).toHaveCount(2);
    // whichever is wrong, the words are the same
    const kind = await page.locator('#sim-stage').getAttribute('data-kind');
    await btns.first().click();
    if (!(await page.locator('#sim-answers .sim-answer.right').count())) {
      await expect(hint(page)).toHaveText(kind === 'hear'
        ? 'Ні. Послухай ще раз.'
        : /^Ні\. Порівняй: у «[иИ]» риска йде навскіс угору, як гірка, а у «[нН]» риска рівна посередині, як сходинка\.$/);
      await expect(count(page)).toHaveText('0 / 10');
    }
  });

  test('another pair from the chips: in the address, kept after a reload; «Чим відрізняються» is open only the first time', async ({ page }) => {
    await page.goto('/#/similar');
    await expect(page.locator('#sim-intro')).toHaveAttribute('open', '');
    await chip(page, 'б · д').click();
    await expect(page).toHaveURL(/#\/similar\/%D0%B1%D0%B4$/);
    await expect(chip(page, 'б · д')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#sim-answers .sim-answer')).toHaveText([/^[Бб]$/, /^[Дд]$/]);
    await expect(page.locator('#sim-compare .sim-tip').first()).toContainText('вгорі прапорець');
    await page.reload();
    await expect(chip(page, 'б · д')).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/#/similar/%D0%B8%D0%BD');
    await expect(chip(page, 'и · н')).toHaveAttribute('aria-pressed', 'true');
    // и/н was met already: the child recalls what tells them apart; it opens when asked
    await expect(page.locator('#sim-intro')).not.toHaveAttribute('open', '');
    await page.locator('#sim-intro > summary').click();
    await expect(page.locator('#sim-compare .sim-tip').first()).toBeVisible();
  });

  test('the grown-up adds pairs of their own; what is not a pair is told', async ({ page }) => {
    await page.goto('/#/similar');
    await page.getByText('➕ Свої пари (для дорослого)').click();
    await page.locator('#sim-own-input').fill('вд, аа');
    await page.getByRole('button', { name: 'Зберегти' }).click();
    await expect(page.locator('#sim-own-status')).toHaveText('Збережено пар: 1. Не пара з двох різних літер: «аа».');
    await expect(page.locator('#sim-pairs .sim-pair')).toHaveCount(13);
    await chip(page, 'в · д').click();
    await expect(page.locator('#sim-answers .sim-answer')).toHaveText([/^[Вв]$/, /^[Дд]$/]);
    await expect(page.locator('#sim-compare .sim-tip').first()).toContainText('подивись уважно');
    await page.reload();
    await expect(page.locator('#sim-own-input')).toHaveValue('вд');
    await expect(chip(page, 'в · д')).toHaveAttribute('aria-pressed', 'true');
  });

  test('«Перетворення»: a tap and И becomes Н — the slanted bar lies level; a tap again and it is И', async ({ page }) => {
    await page.goto('/#/similar');
    const btn = page.getByRole('button', { name: '▶ И → Н' });
    const bar = page.locator('#sim-morph .sim-letter').first().locator('.sim-diff');
    await expect(bar).toHaveCount(1);
    const rise = async () => bar.evaluate((p) => { const b = p.getBBox(); return b.height; });
    expect(await rise()).toBeGreaterThan(100);
    await btn.click();
    await page.clock.runFor(1300);
    await expect(page.getByRole('button', { name: '▶ Н → И' })).toBeVisible();
    expect(await rise()).toBeLessThan(5);
    await page.getByRole('button', { name: '▶ Н → И' }).click();
    await page.clock.runFor(1300);
    await expect(btn).toBeVisible();
    expect(await rise()).toBeGreaterThan(100);
  });

  test('only the pairs that differ in one part have «Перетворення»: Ш grows a tail; Б and Д have none', async ({ page }) => {
    await page.goto('/#/similar/%D1%88%D1%89');
    await expect(page.locator('#sim-morph .sim-letter')).toHaveCount(4);
    await expect(page.getByRole('button', { name: '▶ Ш → Щ' })).toBeVisible();
    await page.goto('/#/similar/%D0%B1%D0%B4');
    await expect(page.locator('#sim-morph')).toBeHidden();
    await expect(page.locator('#sim-compare .sim-diff')).toHaveCount(0);
  });

  test('a phone: the pairs are one row that scrolls to the pair learned; the task fits above the tab bar the first time', async ({ page }) => {
    test.skip(page.viewportSize().width > 500, 'a phone');
    await page.goto('/#/similar/%D0%B6%D1%85');
    // the row scrolls inside itself: the page is not wider than the phone (it would zoom out)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
    const row = await page.locator('#sim-pairs').boundingBox();
    const chips = page.locator('#sim-pairs .sim-pair');
    expect(new Set(await chips.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)))).size).toBe(1);
    const on = await chip(page, 'ж · х').boundingBox();
    expect(on.x).toBeGreaterThanOrEqual(row.x);
    expect(on.x + on.width).toBeLessThanOrEqual(row.x + row.width);
    // «Чим відрізняються» is open (the first time), and the letters to answer are still on the screen
    await expect(page.locator('#sim-intro')).toHaveAttribute('open', '');
    const answers = await page.locator('#sim-answers').boundingBox();
    const tabs = await page.locator('.tab-bar').boundingBox();
    expect(answers.y + answers.height).toBeLessThanOrEqual(tabs.y);
  });

  test('with a morph the tips come first and both letters in all forms fold away; without one they are shown', async ({ page }) => {
    await page.goto('/#/similar');
    await expect(page.locator('#sim-compare .sim-tips .sim-tip')).toHaveCount(2);
    const forms = page.locator('#sim-compare .sim-forms');
    await expect(forms).not.toHaveAttribute('open', '');
    await expect(page.locator('#sim-compare .sim-letter').first()).toBeHidden();
    await forms.locator('summary').click();
    await expect(page.locator('#sim-compare .sim-letter')).toHaveCount(8);
    await expect(page.locator('#sim-compare .sim-letter').first()).toBeVisible();
    await page.goto('/#/similar/%D0%B1%D0%B4');
    await expect(page.locator('#sim-compare .sim-forms')).toHaveCount(0);
    await expect(page.locator('#sim-compare .sim-compare-col .sim-tip')).toHaveCount(2);
  });
});
