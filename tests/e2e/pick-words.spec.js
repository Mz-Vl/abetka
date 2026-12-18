import { expect, test } from './fixtures.js';
import { openSource, stubSpeech } from './helpers.js';

const word = (page, text) => page.locator('#pickw-grid').getByRole('button', { name: text, exact: true });
const chosen = (page) => page.getByRole('group', { name: 'Вибрані слова' });
const input = (page) => page.getByRole('textbox', { name: 'Допиши слова' });
const status = (page) => page.locator('#pickw-status');
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('abetka-reading-own-v1') || '{}'));
const settings = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('abetka-settings-v1') || '{}'));

const syllables = (page) => page.locator('#sw-word .sw-syl');
/** Reads the word on «По складах»: each syllable in turn, then the whole word; returns it. */
async function readWord(page) {
  await expect(syllables(page).first()).toBeVisible();
  const n = await syllables(page).count();
  for (let i = 0; i < n; i++) await syllables(page).nth(i).click();
  const text = (await syllables(page).allTextContents()).join('');
  await page.getByRole('button', { name: '🔊 Перевір себе' }).click();
  return text;
}

test.describe('reading: own words picked by a tap or typed in («Свої слова»)', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('opens from «По складах» and the ladder; the built-in words come with pictures, by syllables', async ({ page }) => {
    await page.goto('/#/reading/words');
    await openSource(page);
    await page.locator('#screen-sylwords').getByRole('button', { name: '✏️ Додати своє' }).click();
    await page.locator('#screen-sylwords').getByRole('link', { name: '📋 Вибрати зі списку' }).click();
    await expect(page).toHaveURL(/#\/reading\/pick\/words$/);
    await expect(page.getByRole('heading', { name: 'Свої слова' })).toBeVisible();
    await expect(page).toHaveTitle('Свої слова · Читання · Першачок');
    await expect(page.locator('[data-nav="reading"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('navigation', { name: 'Свої склади, слова чи речення' }).getByRole('link', { name: 'Слова' })).toHaveAttribute('aria-current', 'page');
    // three groups by the number of syllables; each word with its drawing
    await expect(page.locator('#pickw-grid [role="group"]')).toHaveCount(4);
    // the plain words last, with no picture
    await expect(page.getByRole('group', { name: 'Без картинки' }).getByRole('button', { name: 'читає', exact: true })).toBeVisible();
    // a plain word is a short tile: no empty room for a picture
    const plain = page.getByRole('group', { name: 'Без картинки' }).getByRole('button', { name: 'читає', exact: true });
    const withPicture = page.getByRole('button', { name: 'мама', exact: true });
    const [plainBox, pictureBox] = [await plain.boundingBox(), await withPicture.boundingBox()];
    expect(plainBox.height).toBeLessThan(pictureBox.height * 0.75);
    await expect(page.getByRole('group', { name: 'Один склад' }).getByRole('button', { name: 'кіт', exact: true })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Два склади' }).getByRole('button', { name: 'мама', exact: true })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Три склади і більше' }).getByRole('button', { name: 'молоко', exact: true })).toBeVisible();
    await expect(word(page, 'кіт').locator('img.word-pic')).toHaveAttribute('src', 'img/words/kit.svg');
    // 164 with a picture, 54 plain
    await expect(page.locator('#pickw-grid .pickw-word')).toHaveCount(218);
    await expect(page.locator('#pickw-grid .pickw-word:has(.pickw-pic img)')).toHaveCount(164);

    // the tabs lead to the syllables and back
    await page.locator('#screen-pickwords').getByRole('link', { name: 'Склади', exact: true }).click();
    await expect(page).toHaveURL(/#\/reading\/pick$/);
    await page.locator('#screen-pick').getByRole('link', { name: 'Слова', exact: true }).click();
    await expect(page).toHaveURL(/#\/reading\/pick\/words$/);

    await page.goto('/#/reading/ladder');
    await openSource(page);
    await page.locator('#screen-ladder').getByRole('button', { name: '✏️ Додати своє' }).click();
    await page.locator('#screen-ladder').getByRole('link', { name: '📋 Вибрати зі списку' }).click();
    await expect(page).toHaveURL(/#\/reading\/pick\/words$/);
  });

  test('a tap picks a word with its picture, a second tap takes it away; the list is the own words of «Свої склади й слова»', async ({ page }) => {
    await page.goto('/#/reading/pick/words');
    await expect(page.locator('#pickw-count')).toHaveText('Ще нічого не вибрано');
    await expect(page.getByRole('button', { name: 'Читати' })).toBeDisabled();
    await word(page, 'мама').click();
    await word(page, 'кіт').click();
    await expect(word(page, 'мама')).toHaveAttribute('aria-pressed', 'true');
    await expect(word(page, 'тато')).toHaveAttribute('aria-pressed', 'false');
    await expect(chosen(page).getByRole('button')).toHaveText(['мама×', 'кіт×']);
    await expect(page.locator('#pickw-count')).toHaveText('Вибрано 2 слова');
    await expect(page.getByRole('button', { name: 'Читати' })).toBeEnabled();
    expect((await stored(page)).words).toEqual([{ word: 'мама', picture: '👩' }, { word: 'кіт', picture: '🐱' }]);

    await word(page, 'мама').click();
    await expect(word(page, 'мама')).toHaveAttribute('aria-pressed', 'false');
    await chosen(page).getByRole('button', { name: 'Прибрати «кіт»' }).click();
    await expect(chosen(page)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Читати' })).toBeDisabled();

    await word(page, 'сова').click();
    await page.goto('/#/own');
    await expect(page.locator('#own-words')).toHaveValue('сова 🦉');
  });

  test('typed words: a built-in one gets its picture, an emoji is kept; what is not taken is told, with the reason', async ({ page }) => {
    await page.goto('/#/reading/pick/words');
    await word(page, 'кіт').click();
    await input(page).fill('Сова, море 🌊, лото, кіт, ааа1');
    await input(page).press('Enter');
    await expect(status(page).locator('.own-ok')).toHaveText('Додано: сова, море, лото.');
    await expect(status(page).getByRole('list', { name: 'Не додано' }).getByRole('listitem')).toHaveText(['«ааа1» — лише українські літери, одне слово']);
    await expect(input(page)).toHaveValue('');
    await expect(input(page)).toBeFocused();
    await expect(chosen(page).getByRole('button')).toHaveText(['кіт×', 'сова×', 'море×', 'лото×']);
    // a typed built-in word is pressed in the grid too
    await expect(word(page, 'сова')).toHaveAttribute('aria-pressed', 'true');
    expect((await stored(page)).words).toEqual([
      { word: 'кіт', picture: '🐱' }, { word: 'сова', picture: '🦉' }, { word: 'море', picture: '🌊' }, { word: 'лото', picture: '' },
    ]);
  });

  test('«Читати» reads the picked words by syllables, with their pictures', async ({ page }) => {
    await page.goto('/#/reading/pick/words');
    await word(page, 'мама').click();
    await word(page, 'сова').click();
    await word(page, 'кіт').click();
    await page.getByRole('button', { name: 'Читати' }).click();
    await expect(page).toHaveURL(/#\/reading\/words$/);
    expect((await settings(page)).readingLetters).toBe('own');
    await expect(page.locator('#sw-count')).toHaveText('1 / 2');
    const read = await readWord(page);
    expect(['мама', 'сова']).toContain(read);
    await expect(page.locator('#sw-picture')).toBeVisible();
    await expect(page.locator('#sw-picture img.word-pic')).toBeVisible();
    await expect(page.locator('#hint-text-sw')).toHaveText(`«${read}» ${read === 'мама' ? '👩' : '🦉'} Правильно ⭐`);
  });

  test('only one-syllable words picked: «Читати» opens the ladder', async ({ page }) => {
    await page.goto('/#/reading/pick/words');
    await word(page, 'кіт').click();
    await word(page, 'сом').click();
    await page.getByRole('button', { name: 'Читати' }).click();
    await expect(page).toHaveURL(/#\/reading\/ladder$/);
    await expect(page.locator('#ladder-count')).toHaveText('1 / 2');
  });

  test('the picture switch: off — a word read shows no picture, and the hint has none; it is remembered', async ({ page }) => {
    await page.goto('/#/reading/pick/words');
    const box = page.getByRole('checkbox', { name: 'Показувати картинку, коли слово прочитано' });
    await expect(box).toBeChecked();
    await box.uncheck();
    expect((await settings(page)).wordPictures).toBe(false);
    await word(page, 'мама').click();
    await page.getByRole('button', { name: 'Читати' }).click();
    const read = await readWord(page);
    expect(read).toBe('мама');
    await expect(page.locator('#sw-whole')).toHaveClass(/done/);
    await expect(page.locator('#sw-picture')).toBeHidden();
    await expect(page.locator('#hint-text-sw')).toHaveText('«мама» Молодець — прочитано 1 слово ⭐');

    // the ladder too
    await page.goto('/#/reading/ladder');
    const rungs = page.locator('#ladder-rungs > li');
    for (let i = 1; i < 4; i++) {
      await expect(rungs).toHaveCount(i + 1);
      await rungs.nth(i).getByRole('button').click();
    }
    await expect(page.locator('#hint-text-ladder')).toHaveText('«мама» Молодець — прочитано 1 слово ⭐');
    await expect(page.locator('#ladder-rungs .ladder-picture')).toHaveCount(0);

    // remembered after a reload too
    await page.goto('/#/reading/pick/words');
    await page.reload();
    await expect(box).not.toBeChecked();
    await box.check();
    expect((await settings(page)).wordPictures).toBe(true);
  });
});
