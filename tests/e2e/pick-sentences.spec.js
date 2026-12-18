import { expect, test } from './fixtures.js';
import { openSource, stubSpeech } from './helpers.js';

const sentence = (page, text) => page.locator('#picks-grid').getByRole('button', { name: text, exact: true });
const chosen = (page) => page.getByRole('group', { name: 'Вибрані речення' });
const input = (page) => page.getByRole('textbox', { name: 'Допиши речення' });
const status = (page) => page.locator('#picks-status');
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('abetka-reading-own-v1') || '{}'));
const settings = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('abetka-settings-v1') || '{}'));

const words = (page) => page.locator('#sent-words .sent-word');
/** Reads the sentence on the screen word by word; returns its text. */
async function readSentence(page) {
  await expect(words(page).first()).toBeVisible();
  const n = await words(page).count();
  const text = (await words(page).allTextContents()).join(' ');
  for (let i = 0; i < n; i++) await words(page).nth(i).click();
  return text;
}

test.describe('reading: own sentences picked by a tap or typed in («Свої речення»)', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('opens from «Речення»; the built-in sentences come with pictures, by the letters they need', async ({ page }) => {
    await page.goto('/#/reading/sentences');
    await openSource(page);
    await page.locator('#screen-sentences').getByRole('button', { name: '✏️ Додати своє' }).click();
    await page.locator('#screen-sentences').getByRole('link', { name: '📋 Вибрати зі списку' }).click();
    await expect(page).toHaveURL(/#\/reading\/pick\/sentences$/);
    await expect(page.getByRole('heading', { name: 'Свої речення' })).toBeVisible();
    await expect(page).toHaveTitle('Свої речення · Читання · Першачок');
    await expect(page.locator('[data-nav="reading"]')).toHaveAttribute('aria-current', 'page');
    const tabs = page.locator('#screen-picksentences').getByRole('navigation', { name: 'Свої склади, слова чи речення' });
    await expect(tabs.getByRole('link', { name: 'Речення' })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#picks-grid [role="group"]')).toHaveCount(3);
    await expect(page.getByRole('group', { name: 'Перші літери' }).getByRole('button', { name: 'Кіт на килимі.', exact: true })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Ще й Д З Б Г Ґ Ч Х Ж Ш' }).getByRole('button', { name: 'Жаба в болоті.', exact: true })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Усі літери' }).getByRole('button', { name: 'Сонце світить.', exact: true })).toBeVisible();
    await expect(sentence(page, 'Кіт на килимі.').locator('.picks-pic')).toHaveAttribute('data-picture', '🐈');

    // the tabs of the other pickers lead here, and back
    await tabs.getByRole('link', { name: 'Слова', exact: true }).click();
    await expect(page).toHaveURL(/#\/reading\/pick\/words$/);
    await page.locator('#screen-pickwords').getByRole('link', { name: 'Речення', exact: true }).click();
    await expect(page).toHaveURL(/#\/reading\/pick\/sentences$/);
    await tabs.getByRole('link', { name: 'Склади', exact: true }).click();
    await page.locator('#screen-pick').getByRole('link', { name: 'Речення', exact: true }).click();
    await expect(page).toHaveURL(/#\/reading\/pick\/sentences$/);
    // the arrow leads back to the sentences
    await page.locator('#screen-picksentences').getByRole('link', { name: 'До речень' }).click();
    await expect(page).toHaveURL(/#\/reading\/sentences$/);
  });

  test('a tap picks a sentence with its picture, a second tap takes it away; the list is the one of «Свої склади й слова»', async ({ page }) => {
    await page.goto('/#/reading/pick/sentences');
    await expect(page.locator('#picks-count')).toHaveText('Ще нічого не вибрано');
    await expect(page.getByRole('button', { name: 'Читати' })).toBeDisabled();
    await sentence(page, 'Ось торт.').click();
    await sentence(page, 'Кіт на килимі.').click();
    await expect(sentence(page, 'Ось торт.')).toHaveAttribute('aria-pressed', 'true');
    await expect(sentence(page, 'Ми на морі.')).toHaveAttribute('aria-pressed', 'false');
    await expect(chosen(page).getByRole('button')).toHaveText(['Ось торт.×', 'Кіт на килимі.×']);
    await expect(page.locator('#picks-count')).toHaveText('Вибрано 2 речення');
    expect((await stored(page)).sentences).toEqual([{ text: 'Ось торт.', picture: '🎂' }, { text: 'Кіт на килимі.', picture: '🐈' }]);

    await sentence(page, 'Ось торт.').click();
    await expect(sentence(page, 'Ось торт.')).toHaveAttribute('aria-pressed', 'false');
    await chosen(page).getByRole('button', { name: 'Прибрати «Кіт на килимі.»' }).click();
    await expect(chosen(page)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Читати' })).toBeDisabled();

    await sentence(page, 'Ми на морі.').click();
    await page.goto('/#/own');
    await expect(page.locator('#own-sentences')).toHaveValue('Ми на морі. 🌊');
  });

  test('typed sentences: tidied, a built-in one gets its picture; what is not taken is told, with the reason', async ({ page }) => {
    await page.goto('/#/reading/pick/sentences');
    await input(page).fill('ось торт\nкіт спить 😺 Мама пише!');
    await input(page).press('Shift+Enter');
    await input(page).pressSequentially('Кіт');
    await expect(input(page)).toHaveValue('ось торт\nкіт спить 😺 Мама пише!\nКіт');
    await input(page).press('Enter');
    await expect(status(page).locator('.own-ok')).toHaveText('Додано: «Ось торт.» «Кіт спить.» «Мама пише!»');
    await expect(status(page).getByRole('list', { name: 'Не додано' }).getByRole('listitem')).toHaveText(['«Кіт» — речення — від 2 до 8 слів']);
    await expect(input(page)).toHaveValue('');
    await expect(input(page)).toBeFocused();
    await expect(chosen(page).getByRole('button')).toHaveText(['Ось торт.×', 'Кіт спить.×', 'Мама пише!×']);
    await expect(sentence(page, 'Ось торт.')).toHaveAttribute('aria-pressed', 'true');
    expect((await stored(page)).sentences).toEqual([
      { text: 'Ось торт.', picture: '🎂' }, { text: 'Кіт спить.', picture: '😺' }, { text: 'Мама пише!', picture: '' },
    ]);
  });

  test('«Читати» reads the picked sentences; one without a picture shows none', async ({ page }) => {
    await page.goto('/#/reading/pick/sentences');
    await sentence(page, 'Ось торт.').click();
    await input(page).fill('Мама пише.');
    await input(page).press('Enter');
    await page.getByRole('button', { name: 'Читати' }).click();
    await expect(page).toHaveURL(/#\/reading\/sentences$/);
    expect((await settings(page)).readingLetters).toBe('own');
    await expect(page.locator('#sent-note')).toBeHidden();
    await expect(page.locator('#sent-count')).toHaveText('1 / 2');
    // shorter first: «Ось торт.» (7 letters), then «Мама пише.» (8)
    expect(await readSentence(page)).toBe('Ось торт.');
    const picture = page.locator('#sent-picture');
    const hint = page.locator('#hint-text-sentences');
    await expect(picture).toBeVisible();
    await expect(picture).toHaveAttribute('data-picture', '🎂');
    expect(await hint.textContent()).toBe('Ось торт. 🎂 Правильно ⭐');
    await page.getByRole('button', { name: 'Далі' }).click();
    expect(await readSentence(page)).toBe('Мама пише.');
    await expect(hint).toContainText('Молодець');
    // no picture: the place for it stays hidden, and the hint has no gap for it
    await expect(picture).toHaveAttribute('hidden', '');
    expect(await hint.textContent()).toBe('Мама пише. Молодець — прочитано 2 речення ⭐');
  });

  test('«Свої склади й слова» keep the own sentences beside the syllables and words', async ({ page }) => {
    await page.goto('/#/own');
    await page.getByRole('textbox', { name: 'Речення' }).fill('кіт спить 😺\nКіт 1');
    await page.getByRole('button', { name: 'Зберегти' }).click();
    const st = page.locator('#own-status');
    await expect(st.locator('.own-ok')).toHaveText('Збережено: 0 складів, 0 слів, 1 речення. У вправах читання оберіть «Мої».');
    await expect(st.getByRole('listitem')).toHaveText(['«Кіт 1» — лише українські слова, без цифр і лапок']);
    await page.goto('/#/reading/pick/sentences');
    await expect(chosen(page).getByRole('button')).toHaveText(['Кіт спить.×']);
    // a picker keeps the other lists
    await page.goto('/#/reading/pick/words');
    await page.locator('#pickw-grid').getByRole('button', { name: 'кіт', exact: true }).click();
    expect((await stored(page)).sentences).toEqual([{ text: 'Кіт спить.', picture: '😺' }]);
  });

  test('a broken stored list is checked again on load', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('abetka-reading-own-v1', JSON.stringify({
        sentences: [{ text: 'кіт спить', picture: 5 }, { text: 'Кіт 1.' }, 'Ось сом.', null, { text: 'Ми тут.\nОсь ліс.' }, { text: 'Ось торт.', picture: '🎂' }],
      }));
    });
    await page.goto('/#/reading/pick/sentences');
    await expect(chosen(page).getByRole('button')).toHaveText(['Кіт спить.×', 'Ось торт.×']);
  });
});
