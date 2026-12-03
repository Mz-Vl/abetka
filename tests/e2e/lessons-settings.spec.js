import { expect, test } from '@playwright/test';
import { letterUrl, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

test.describe('Уроки', () => {
  test('створення уроку, проходження його літер і вихід', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Уроки' }).click();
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
    await expect(page.locator('#active-letter-badge')).toHaveText('Аа'); // літери впорядковано за алфавітом
    await page.locator('#btn-next-letter').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('Мм');
    await page.locator('#btn-next-letter').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('Аа'); // по колу лише в межах уроку

    await page.locator('#stepper .step[data-step="words"]').click();
    await expect(page.locator('#word-source-note')).toHaveText('Слова з уроку «Мама» (2)');

    await page.locator('#btn-lesson-exit').click();
    await expect(page.locator('#lesson-banner')).toBeHidden();
    await page.goto('/#/lessons');
    await expect(page.locator('.lesson-item')).toHaveCount(1);
  });

  test('урок без літер не зберігається', async ({ page }) => {
    await page.goto('/#/lessons');
    await page.locator('#btn-lesson-new').click();
    await page.locator('#lesson-save').click();
    await expect(page.locator('#lesson-msg')).toHaveText('Обери хоча б одну літеру.');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('«Повторити» без пройдених літер показує підказку', async ({ page }) => {
    await page.goto('/#/lessons');
    await page.locator('#btn-lesson-review').click();
    await expect(page.locator('#swipe-toast')).toContainText('Спершу пройди кілька літер');
  });
});

test.describe('Налаштування', () => {
  test('вигляд сітки «Як у зошиті» зберігається після перезавантаження', async ({ page }) => {
    await page.goto('/#/settings');
    await page.locator('[data-grid="notebook"]').click();
    await page.waitForLoadState('load');
    await expect(page.locator('[data-grid="notebook"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/#\/settings$/);
  });

  test('повільна швидкість застосовується в тренажері', async ({ page }) => {
    await page.goto('/#/settings');
    await page.locator('[data-speed="slow"]').click();
    await page.goto(letterUrl('А'));
    await expect(page.locator('#btn-speed-1')).toHaveAttribute('aria-label', 'Швидкість: повільно');
    await expect(page.locator('#icon-speed-1')).toHaveText('🐢');
  });

  test('скидання прогресу просить підтвердження', async ({ page }) => {
    await page.goto('/#/settings');
    await page.evaluate(() => localStorage.setItem('abetka-progress-v1', JSON.stringify({ 'Л': { upper: 3, lower: 0, game: [] } })));
    await page.reload();
    page.once('dialog', (d) => d.dismiss());
    await page.locator('#btn-reset-progress').click();
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Літера Л, почато' })).toBeVisible();
    await page.goto('/#/settings');
    page.once('dialog', (d) => d.accept());
    await page.locator('#btn-reset-progress').click();
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Літера Л', exact: true })).toBeVisible();
  });
});
