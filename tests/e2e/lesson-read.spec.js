import { expect, test } from '@playwright/test';
import { stubSpeech } from './helpers.js';

const readBtn = (page) => page.locator('#btn-read-word');

test.describe('«📖 Прочитай» on the «Слова» step', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('a syllable is read in «Склади», just it; then back to the same word', async ({ page }) => {
    await page.goto('/#/letter/М/words');
    await page.locator('.word-chip[data-word="ма"]').click();
    await expect(readBtn(page)).toHaveAccessibleName('Прочитай «ма»');
    await readBtn(page).click();
    await expect(page).toHaveURL(/#\/reading\/one\//);
    await expect(page.getByRole('heading', { name: 'Злий звуки' })).toBeVisible();
    await expect(page.locator('#blend-note')).toHaveText('Читаємо «ма». ↩ Назад до слова');
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад ма');
    await expect(page.locator('#blend-count')).toHaveText('1 / 1');
    await page.locator('#blend-track').focus();
    await page.keyboard.press('End');
    await expect(page.locator('#hint-text-reading')).toHaveText('«ма»! Молодець — прочитано 1 склад ⭐');
    await page.getByRole('link', { name: '↩ Назад до слова' }).click();
    await expect(page).toHaveURL(/#\/letter\/(М|%D0%9C)\/words$/);
    await expect(page.locator('#heading-stage-4')).toHaveText('Слово «ма»');
  });

  test('a word of two syllables is read by syllables, with its picture; a one-syllable word on the ladder', async ({ page }) => {
    await page.goto('/#/letter/М/words');
    await page.getByText('＋ Своє слово або склад').click();
    await page.locator('#word-add-input').fill('молоко');
    await page.locator('#word-add-btn').click();
    await page.locator('.word-chip[data-word="молоко"]').click();
    await readBtn(page).click();
    await expect(page).toHaveURL(/#\/reading\/words\//);
    await expect(page.locator('#sw-count')).toHaveText('1 / 1');
    await expect(page.locator('#sw-word .sw-syl')).toHaveText(['мо', 'ло', 'ко']);
    for (let i = 0; i < 3; i++) await page.locator('#sw-word .sw-syl').nth(i).click();
    await page.getByRole('button', { name: '🔊 Перевір себе' }).click();
    await expect(page.locator('#sw-picture')).toHaveAttribute('data-picture', '🥛');
    await expect(page.locator('#sw-picture img')).toHaveAttribute('src', 'img/words/moloko.svg');

    // a one-syllable word the slide cannot read («й»): on the ladder
    await page.getByRole('link', { name: '↩ Назад до слова' }).click();
    await page.locator('.word-chip[data-word="мій"]').click();
    await readBtn(page).click();
    await expect(page).toHaveURL(/#\/reading\/ladder\//);
    await expect(page.locator('#ladder-count')).toHaveText('1 / 1');
    await expect(page.locator('#ladder-note')).toContainText('Читаємо «мій».');
  });

  test('the reading tabs lead back to the usual exercises', async ({ page }) => {
    await page.goto('/#/letter/М/words');
    await page.locator('.word-chip[data-word="ма"]').click();
    await readBtn(page).click();
    await expect(page.locator('#blend-count')).toHaveText('1 / 1');
    await page.getByRole('link', { name: 'Склади' }).click();
    await expect(page).toHaveURL(/#\/reading$/);
    await expect(page.locator('#blend-count')).toHaveText('1 / 5');
    await expect(page.locator('#blend-note')).not.toContainText('Читаємо');
  });
});
