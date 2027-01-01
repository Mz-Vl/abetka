import { expect, test } from './fixtures.js';
import { letterUrl, stubSpeech, toLetterBar } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

test.describe('Lessons', () => {
  test('create a lesson, walk through its letters and exit', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-nav="parents"]').click();
    await page.getByRole('link', { name: '📚 Уроки' }).click();
    await expect(page.locator('.lesson-empty')).toBeVisible();
    await page.locator('#btn-lesson-new').click();
    const dialog = page.getByRole('dialog', { name: 'Новий урок' });
    await expect(dialog).toBeVisible();
    await dialog.locator('#lesson-name').fill('Мама');
    await dialog.locator('#lesson-letters button', { hasText: /^М$/ }).click();
    await dialog.locator('#lesson-letters button', { hasText: /^А$/ }).click();
    await dialog.locator('#lesson-word-input').fill('ма, мама');
    await dialog.locator('#lesson-save').click();

    await expect(page.locator('#lesson-banner')).toBeVisible();
    await expect(page.locator('#lesson-banner-title')).toHaveText('📚 Мама');
    await expect(page.locator('#active-letter-badge')).toHaveText('Аа'); // letters are sorted alphabetically
    await toLetterBar(page);
    await page.locator('#btn-next-letter').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('Мм');
    await toLetterBar(page);
    await page.locator('#btn-next-letter').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('Аа'); // wraps around within the lesson only

    await page.locator('#stepper .step[data-step="words"]').click();
    await expect(page.locator('#word-source-note')).toHaveText('Слова з уроку «Мама» (2)');

    await page.locator('#btn-lesson-exit').click();
    await expect(page.locator('#lesson-banner')).toBeHidden();
    await page.goto('/#/lessons');
    await expect(page.locator('.lesson-item')).toHaveCount(1);
  });

  test('the automatic lesson name follows its letters; a typed name stays', async ({ page }) => {
    await page.goto('/#/lessons');
    await page.locator('#btn-lesson-new').click();
    const dialog = page.getByRole('dialog', { name: 'Новий урок' });
    const name = dialog.locator('#lesson-name');
    const letter = (ch) => dialog.locator('#lesson-letters button', { hasText: new RegExp(`^${ch}$`) });
    await letter('Е').click();
    await letter('А').click();
    await expect(name).toHaveValue('Літери А, Е');
    await dialog.locator('#lesson-save').click();

    // add a letter later: the name gets it too (the lesson in the bug report had no «Т» in its name)
    await page.goto('/#/lessons');
    await page.getByRole('button', { name: 'Редагувати' }).first().click();
    const edit = page.getByRole('dialog', { name: 'Редагувати урок' });
    await edit.locator('#lesson-letters button', { hasText: /^Т$/ }).click();
    await expect(edit.locator('#lesson-name')).toHaveValue('Літери А, Е, Т');
    // once the teacher types a name, letters no longer change it
    await edit.locator('#lesson-name').fill('Мої літери');
    await edit.locator('#lesson-letters button', { hasText: /^М$/ }).click();
    await expect(edit.locator('#lesson-name')).toHaveValue('Мої літери');
    await edit.locator('#lesson-save').click();
    await page.goto('/#/lessons');
    await expect(page.locator('.lesson-item-name').first()).toHaveText(/^Мої літери/);
  });

  test('the lessons screen explains the marks on the letters', async ({ page }) => {
    await page.goto('/#/lessons');
    // no lessons — nothing to explain
    await expect(page.locator('#lesson-legend')).toBeHidden();
    await page.locator('#btn-lesson-new').click();
    await page.locator('#lesson-letters button', { hasText: /^А$/ }).click();
    await page.locator('#lesson-save').click();
    await page.goto('/#/lessons');
    const legend = page.locator('#lesson-legend');
    await expect(legend).toBeVisible();
    await expect(legend).toContainText('почато');
    await expect(legend).toContainText('пройдено: обидві форми й гра');
    await expect(legend).not.toContainText('скільки разів написано');
  });

  test('a lesson without letters is not saved', async ({ page }) => {
    await page.goto('/#/lessons');
    await page.locator('#btn-lesson-new').click();
    await page.locator('#lesson-save').click();
    await expect(page.locator('#lesson-msg')).toHaveText('Обери хоча б одну літеру.');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('review without any progress shows a hint', async ({ page }) => {
    await page.goto('/#/lessons');
    await page.locator('#btn-lesson-review').click();
    await expect(page.locator('#swipe-toast')).toContainText('Спершу пройди кілька літер');
  });
});

test.describe('Settings', () => {
  test('slow speed is applied in the trainer', async ({ page }) => {
    await page.goto('/#/settings');
    await page.locator('[data-speed="slow"]').click();
    await page.goto(letterUrl('А'));
    const slow = page.locator('#btn-speed-1');
    await expect(slow).toHaveAccessibleName('Повільно');
    await expect(slow).toHaveAttribute('aria-pressed', 'true');
    // and back from the trainer: the setting follows the button
    await slow.click();
    await expect(slow).toHaveAttribute('aria-pressed', 'false');
    await page.goto('/#/settings');
    await expect(page.locator('[data-speed="normal"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('resetting progress asks for confirmation', async ({ page }) => {
    await page.goto('/#/settings');
    await page.evaluate(() => {
      localStorage.setItem('abetka-progress-v1', JSON.stringify({ 'Л': { upper: 3, lower: 0, game: [] } }));
      localStorage.setItem('abetka-self-check-v1', JSON.stringify({ ladder: { easy: 2, practice: 1 } }));
    });
    await page.reload();
    page.once('dialog', (d) => d.dismiss());
    await page.locator('#btn-reset-progress').click();
    await page.goto('/');
    await page.getByRole('button', { name: 'Усі літери (33)' }).click(); // Л is in stage 2; the card stays unfolded
    await expect(page.getByRole('link', { name: 'Літера Л, почато' })).toBeVisible();
    await page.goto('/#/settings');
    page.once('dialog', (d) => d.accept());
    await page.locator('#btn-reset-progress').click();
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Літера Л', exact: true })).toBeVisible();
    // the child's own answers go too
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-self-check-v1')))).toEqual({});
  });
});
