import { expect, test } from '@playwright/test';
import { letterUrl, stubSpeech, watchWordAndOpenTrace } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

/** Opens the app with an active lesson already saved in this browser. */
async function withLesson(page, words) {
  await page.addInitScript((words) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('abetka-lessons-v1', JSON.stringify({
      lessons: [{ id: 'l1', name: 'Мама', letters: ['А', 'М'], words }], activeId: 'l1', customWords: [],
    }));
  }, words);
}

test.describe('End of a lesson', () => {
  test('the last word offers to finish the lesson instead of starting over', async ({ page }) => {
    await page.clock.install();
    await withLesson(page, ['ма', 'Мама']);
    await page.goto(letterUrl('М', 'words'));
    const next = page.locator('#btn-next-letter-words');
    await watchWordAndOpenTrace(page);
    await expect(next).toContainText('Наступне слово: Мама');
    await next.click();
    await expect(page.locator('#heading-stage-4')).toHaveText('Слово «Мама»');
    await watchWordAndOpenTrace(page);
    await expect(next).toContainText('Завершити урок');

    await next.click();
    const dialog = page.getByRole('dialog', { name: 'Урок «Мама» пройдено!' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('2 літери і 2 слова');
    await expect(page.getByRole('button', { name: /Завершити урок/ }).last()).toBeFocused();
  });

  test('"Finish" leaves the lesson and returns home', async ({ page }) => {
    await page.clock.install();
    await withLesson(page, ['ма']);
    await page.goto(letterUrl('М', 'words'));
    await watchWordAndOpenTrace(page);
    await page.locator('#btn-next-letter-words').click();
    await page.locator('#btn-lesson-done-finish').click();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByRole('heading', { name: 'Обери літеру' })).toBeVisible();
    await expect(page.locator('#home-lesson')).toBeHidden();
  });

  test('"Words again" goes back to the first word; "Restart" to the first letter', async ({ page }) => {
    await page.clock.install();
    await withLesson(page, ['ма', 'ам', 'Мама']);
    await page.goto(letterUrl('М', 'words'));
    await page.locator('#word-picker [data-word="Мама"]').click();
    await watchWordAndOpenTrace(page);
    await page.locator('#btn-next-letter-words').click();
    await page.locator('#btn-lesson-done-words').click();
    await expect(page.locator('#lesson-done-modal')).toBeHidden();
    await expect(page.locator('#heading-stage-4')).toHaveText('Слово «ма»');

    await page.locator('#word-picker [data-word="Мама"]').click();
    await watchWordAndOpenTrace(page);
    await page.locator('#btn-next-letter-words').click();
    await page.locator('#btn-lesson-done-restart').click();
    await expect(page).toHaveURL(/#\/letter\/%D0%90\/upper$/);
    await expect(page.locator('#lesson-banner')).toBeVisible();
  });

  test('Escape closes the dialog and keeps the lesson', async ({ page }) => {
    await page.clock.install();
    await withLesson(page, ['ма']);
    await page.goto(letterUrl('М', 'words'));
    await watchWordAndOpenTrace(page);
    await page.locator('#btn-next-letter-words').click();
    await expect(page.locator('#lesson-done-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#lesson-done-modal')).toBeHidden();
    await expect(page.locator('#lesson-banner')).toBeVisible();
  });
});

test.describe('Words with a capital letter', () => {
  test('a custom word keeps its capital and is traced as a capital', async ({ page }) => {
    await page.goto(letterUrl('О', 'words'));
    await page.locator('#word-add summary').click();
    await page.locator('#word-add-input').fill('Оля');
    await page.locator('#word-add-btn').click();
    await expect(page.locator('#heading-stage-4')).toHaveText('Слово «Оля»');
    await expect(page.locator('#word-print')).toHaveText('Оля');
    await expect(page.locator('#word-picker [data-word="Оля"]')).toHaveClass(/active/);
  });

  test('built-in suggestions include a word with a capital', async ({ page }) => {
    await page.goto(letterUrl('М', 'words'));
    const words = await page.locator('#word-picker .word-chip').evaluateAll((els) => els.map((e) => e.dataset.word));
    expect(words.some((w) => w[0] !== w[0].toLowerCase())).toBe(true);
    expect(words[0][0]).toBe(words[0][0].toLowerCase());
  });
});

test.describe('How many times a letter was written', () => {
  const seed = (progress) => async ({ page }) => {
    await page.addInitScript((p) => localStorage.setItem('abetka-progress-v1', JSON.stringify(p)), progress);
  };

  test('shows how many times each letter was written instead of a star', async ({ page }) => {
    await seed({
      'А': { upper: 3, lower: 2, upperTimes: 4, lowerTimes: 3, game: [0, 1, 2, 3] },
      'О': { upper: 3, lower: 3, upperTimes: 1, lowerTimes: 1, game: [0, 1, 2, 3] },
      'М': { upper: 2, lower: 0, game: [] }, // saved before the counter existed
    })({ page });
    await page.goto('/');
    const chip = (ch) => page.locator('#letter-groups-container .letter-chip-btn', { hasText: new RegExp(`^${ch}`) });
    await expect(chip('А').locator('.chip-count')).toHaveText('3');
    await expect(chip('А')).toHaveAttribute('aria-label', 'Літера А, пройдено, написано 3 рази');
    await expect(chip('О').locator('.chip-count')).toHaveText('1');
    await expect(chip('О')).toHaveAttribute('aria-label', 'Літера О, пройдено, написано 1 раз');
    // progress saved before the counter existed: only a capital was traced → started, not counted yet
    await expect(chip('М').locator('.chip-count')).toHaveCount(0);
    await expect(chip('М')).toHaveClass(/progress-partial/);
  });

  test('tracing a letter again increases the counter', async ({ page }) => {
    await seed({ 'А': { upper: 3, lower: 3, upperTimes: 1, lowerTimes: 1, game: [] } })({ page });
    await page.goto('/');
    await page.evaluate(async () => {
      const { ProgressStore } = await import('/js/state/progress.js');
      ProgressStore.setStars('А', 'uppercase', 2);
      ProgressStore.setStars('А', 'lowercase', 3);
    });
    const progress = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-progress-v1'))['А']);
    expect(progress).toMatchObject({ upper: 3, lower: 3, upperTimes: 2, lowerTimes: 2 });
  });
});
