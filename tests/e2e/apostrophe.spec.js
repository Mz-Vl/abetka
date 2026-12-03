import { expect, test } from '@playwright/test';
import { letterUrl, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

test.describe('Apostrophe', () => {
  test('a word typed without an apostrophe gets one, in print and in the written word', async ({ page }) => {
    await page.goto(letterUrl('М', 'words'));
    await page.locator('#word-add summary').click();
    await page.locator('#word-add-input').fill('мята');
    await page.locator('#word-add-btn').click();

    await expect(page.locator('#word-add-msg')).toHaveText('Додано до твоїх слів. Поставили апостроф: м’ята.');
    await expect(page.locator('#heading-stage-4')).toHaveText('Слово «м’ята»');
    await expect(page.locator('#word-print')).toHaveText('м’ята');
    await expect(page.locator('#word-print .apostrophe')).toHaveText('’');
  });

  test('an apostrophe typed on the keyboard as \' is accepted as is', async ({ page }) => {
    // own words are listed for the letters they contain
    await page.goto(letterUrl('П', 'words'));
    await page.locator('#word-add summary').click();
    await page.locator('#word-add-input').fill("п'ять");
    await page.locator('#word-add-btn').click();
    await expect(page.locator('#word-add-msg')).toHaveText('Додано до твоїх слів.');
    await expect(page.locator('#heading-stage-4')).toHaveText('Слово «п’ять»');
  });

  test('«піря» typed without an apostrophe becomes «пір’я»', async ({ page }) => {
    await page.goto(letterUrl('П', 'words'));
    await page.locator('#word-add summary').click();
    await page.locator('#word-add-input').fill('піря');
    await page.locator('#word-add-btn').click();
    await expect(page.locator('#word-add-msg')).toHaveText('Додано до твоїх слів. Поставили апостроф: пір’я.');
    await expect(page.locator('#heading-stage-4')).toHaveText('Слово «пір’я»');
  });

  test('an apostrophe in a wrong place is explained', async ({ page }) => {
    await page.goto(letterUrl('М', 'words'));
    await page.locator('#word-add summary').click();
    await page.locator('#word-add-input').fill("ма'ма");
    await page.locator('#word-add-btn').click();
    await expect(page.locator('#word-add-msg')).toHaveText('Апостроф пишемо лише після приголосної перед я, ю, є, ї.');
  });

  test('the lesson editor adds the apostrophe and says so', async ({ page }) => {
    await page.goto('/#/lessons');
    await page.locator('#btn-lesson-new').click();
    await page.locator('#lesson-word-input').fill('сімя');
    await page.locator('#lesson-word-add').click();
    await expect(page.locator('#lesson-msg')).toHaveText('Поставили апостроф: сім’я.');
  });
});

test('words saved earlier without an apostrophe get it on load', async ({ page }) => {
  await stubSpeech(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('abetka-lessons-v1', JSON.stringify({
      lessons: [{ id: 'l1', name: 'Р', letters: ['Р'], words: ['піря', 'рак'] }], activeId: null, customWords: ['піря', 'пір’я'],
    }));
  });
  await page.goto(letterUrl('П', 'words'));
  await expect(page.locator('#word-picker [data-word="пір’я"]')).toHaveCount(1);
  await expect(page.locator('#word-picker [data-word="піря"]')).toHaveCount(0);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-lessons-v1')));
  expect(saved.customWords).toEqual(['пір’я']);
  expect(saved.lessons[0].words).toEqual(['пір’я', 'рак']);
});
