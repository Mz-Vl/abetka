import { expect, test } from './fixtures.js';
import { openSource, stubSpeech } from './helpers.js';

const grid = (page) => page.locator('#pick-grid');
const chosen = (page) => page.getByRole('group', { name: 'Вибрані склади' });
const syl = (page, text) => grid(page).getByRole('button', { name: text, exact: true });
const status = (page) => page.locator('#pick-status');

test.describe('reading: own syllables picked on the «Склади» screen («Свої склади»)', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('opens from «Склади»; a tap picks a syllable and a second tap takes it away', async ({ page }) => {
    await page.goto('/#/reading');
    await openSource(page);
    await page.getByRole('button', { name: '✏️ Додати своє' }).click();
    await page.getByRole('link', { name: '📋 Вибрати зі списку' }).click();
    await expect(page).toHaveURL(/#\/reading\/pick$/);
    await expect(page.getByRole('heading', { name: 'Свої склади' })).toBeVisible();
    await expect(page).toHaveTitle('Свої склади · Читання · Першачок');
    await expect(page.locator('[data-nav="reading"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#pick-count')).toHaveText('Ще нічого не вибрано');
    await expect(page.getByRole('button', { name: 'Читати' })).toBeDisabled();
    await expect(page.getByRole('group', { name: 'Склади з «м»' }).getByRole('button')).toHaveText(['ма', 'мо', 'му', 'ми', 'мі', 'ме']);

    await syl(page, 'ма').click();
    await syl(page, 'ше').click();
    await expect(syl(page, 'ма')).toHaveAttribute('aria-pressed', 'true');
    await expect(syl(page, 'мо')).toHaveAttribute('aria-pressed', 'false');
    await expect(chosen(page).getByRole('button')).toHaveText(['ма×', 'ше×']);
    await expect(page.locator('#pick-count')).toHaveText('Вибрано 2 склади');
    await expect(page.getByRole('button', { name: 'Читати' })).toBeEnabled();

    await syl(page, 'ма').click();
    await expect(syl(page, 'ма')).toHaveAttribute('aria-pressed', 'false');
    await expect(chosen(page).getByRole('button')).toHaveText(['ше×']);
  });

  test('typed syllables are added after the picked ones; what is not taken is told, with the reason', async ({ page }) => {
    await page.goto('/#/reading/pick');
    await syl(page, 'ло').click();
    await page.getByRole('textbox', { name: 'Допиши склади' }).fill('Сом, ал, ло, мя, ааа');
    await page.getByRole('textbox', { name: 'Допиши склади' }).press('Enter');
    await expect(status(page).locator('.own-ok')).toHaveText('Додано: сом, ал.');
    await expect(status(page).getByRole('listitem')).toHaveText([
      '«мя» — я, ю, є після приголосного — лише в складах на зразок «ля», «ню», «тє»',
      '«ааа» — у складі має бути одна голосна (або так, як «ама»)',
    ]);
    await expect(page.getByRole('textbox', { name: 'Допиши склади' })).toHaveValue('');
    await expect(page.getByRole('textbox', { name: 'Допиши склади' })).toBeFocused();
    await expect(chosen(page).getByRole('button')).toHaveText(['ло×', 'сом×', 'ал×']);
    // a typed open syllable is the grid's one
    await page.getByRole('textbox', { name: 'Допиши склади' }).fill('ну');
    await page.locator('#pick-form').getByRole('button', { name: 'Додати' }).click();
    await expect(syl(page, 'ну')).toHaveAttribute('aria-pressed', 'true');
  });

  test('× takes a picked syllable away and the focus stays in the list', async ({ page }) => {
    await page.goto('/#/reading/pick');
    for (const s of ['ма', 'са', 'ла']) await syl(page, s).click();
    await chosen(page).getByRole('button', { name: 'Прибрати «са»' }).click();
    await expect(chosen(page).getByRole('button')).toHaveText(['ма×', 'ла×']);
    await expect(chosen(page).getByRole('button', { name: 'Прибрати «ла»' })).toBeFocused();
    await expect(syl(page, 'са')).toHaveAttribute('aria-pressed', 'false');
    await chosen(page).getByRole('button', { name: 'Прибрати «ла»' }).click();
    await chosen(page).getByRole('button', { name: 'Прибрати «ма»' }).click();
    await expect(chosen(page)).toBeHidden();
    await expect(page.getByRole('textbox', { name: 'Допиши склади' })).toBeFocused();
  });

  test('«Читати» reads only the picked syllables, in «Мої»', async ({ page }) => {
    await page.goto('/#/reading/pick');
    await syl(page, 'ма').click();
    await page.getByRole('textbox', { name: 'Допиши склади' }).fill('сом');
    await page.getByRole('textbox', { name: 'Допиши склади' }).press('Enter');
    await page.getByRole('button', { name: 'Читати' }).click();
    await expect(page).toHaveURL(/#\/reading$/);
    await expect(page.locator('#screen-reading [data-reading-letters="own"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#blend-note')).toBeHidden();
    // a round of five from the two picked ones (they come again, never twice in a row)
    await expect(page.locator('#blend-count')).toHaveText('1 / 5');
    const seen = [];
    for (let i = 0; i < 5; i++) {
      seen.push(await page.locator('#blend-syl').getAttribute('aria-label'));
      await page.locator('#blend-track').focus();
      await page.keyboard.press('End');
      if (i < 4) await page.getByRole('button', { name: 'Далі' }).click();
    }
    expect(new Set(seen)).toEqual(new Set(['Склад ма', 'Склад сом']));
    seen.slice(1).forEach((s, i) => expect(s).not.toBe(seen[i]));
  });

  test('the picks are the own syllables of «Свої склади й слова»: saved at once, kept after a reload', async ({ page }) => {
    await page.goto('/#/reading/pick');
    await syl(page, 'ра').click();
    await syl(page, 'ру').click();
    await page.reload();
    await expect(chosen(page).getByRole('button')).toHaveText(['ра×', 'ру×']);
    await page.goto('/#/own');
    await expect(page.getByRole('textbox', { name: 'Склади' })).toHaveValue('ра, ру');
    // and back: what «Свої склади й слова» saved is picked here
    await page.getByRole('textbox', { name: 'Склади' }).fill('ру, ал');
    await page.getByRole('button', { name: 'Зберегти' }).click();
    await page.goto('/#/reading/pick');
    await expect(chosen(page).getByRole('button')).toHaveText(['ру×', 'ал×']);
    await expect(syl(page, 'ра')).toHaveAttribute('aria-pressed', 'false');
  });

  test('the own words are kept when syllables are picked', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('abetka-reading-own-v1', JSON.stringify({ syllables: [], words: [{ word: 'лампа', picture: '💡' }] }));
    });
    await page.goto('/#/reading/pick');
    await syl(page, 'ла').click();
    await page.goto('/#/own');
    await expect(page.getByRole('textbox', { name: 'Слова' })).toHaveValue('лампа 💡');
    await expect(page.getByRole('textbox', { name: 'Склади' })).toHaveValue('ла');
  });

  test('«Очистити» asks first; «Скасувати» keeps the picks', async ({ page }) => {
    await page.goto('/#/reading/pick');
    await syl(page, 'ма').click();
    await syl(page, 'мо').click();
    page.once('dialog', (d) => { expect(d.message()).toBe('Прибрати всі вибрані склади?'); d.dismiss(); });
    await page.getByRole('button', { name: 'Очистити' }).click();
    await expect(chosen(page).getByRole('button')).toHaveCount(2);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Очистити' }).click();
    await expect(chosen(page)).toBeHidden();
    await expect(page.locator('#pick-count')).toHaveText('Ще нічого не вибрано');
    await expect(status(page)).toHaveText('Усі склади прибрано.');
    await expect(page.getByRole('button', { name: 'Очистити' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Читати' })).toBeDisabled();
  });

  test('the phone «Back» goes back to «Склади»', async ({ page }) => {
    await page.goto('/#/reading');
    await openSource(page);
    await page.getByRole('button', { name: '✏️ Додати своє' }).click();
    await page.getByRole('link', { name: '📋 Вибрати зі списку' }).click();
    await expect(page).toHaveURL(/#\/reading\/pick$/);
    await page.goBack();
    await expect(page).toHaveURL(/#\/reading$/);
    await expect(page.getByRole('heading', { name: 'Злий звуки' })).toBeVisible();
  });
});
