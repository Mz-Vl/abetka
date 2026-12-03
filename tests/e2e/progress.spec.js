import { expect, test } from '@playwright/test';
import { letterUrl, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const seed = (page, progress) => page.addInitScript((p) => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  localStorage.setItem('abetka-progress-v1', JSON.stringify(p));
}, progress);

test.describe('Progress counter', () => {
  test('starts at 0 of 33 and says what it counts', async ({ page }) => {
    await page.goto('/');
    const counter = page.locator('#progress-counter');
    await expect(counter).toHaveText('0/33');
    await expect(counter).toHaveAccessibleName('Вивчено 0 з 33 літер. Показати поступ');
  });

  test('a letter counts once both forms are traced and the game is solved', async ({ page }) => {
    await seed(page, { 'Л': { upper: 3, lower: 2, game: [] } });
    await page.goto(letterUrl('Л', 'game'));
    await expect(page.locator('#progress-counter')).toHaveText('0/33');
    const correct = ['Л:script-upper', 'Л:script-lower', 'Л:print-upper', 'Л:print-lower'];
    for (const [i, key] of correct.entries()) {
      await page.locator(`[data-option-key="${key}"]`).click();
      if (i < correct.length - 1) {
        await expect(page.locator('#progress-counter')).toHaveText('0/33');
        await page.locator('#btn-next-question').click();
      }
    }
    await expect(page.locator('#progress-counter')).toHaveText('1/33');
  });

  test('opens a sheet that explains the marks and leads to the next letter', async ({ page }) => {
    await seed(page, {
      'А': { upper: 3, lower: 3, game: [0, 1, 2, 3] },
      'О': { upper: 3, lower: 3, game: [0, 1, 2, 3] },
      'М': { upper: 2, lower: 0, game: [] },
    });
    await page.goto('/');
    await expect(page.locator('#progress-counter')).toHaveText('2/33');
    await page.locator('#progress-counter').click();

    const sheet = page.getByRole('dialog', { name: 'Твій поступ' });
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText('Вивчено 2 з 33 літер. Почато ще 1.');
    await expect(sheet).toContainText('знайшли всі 4 пари в грі');
    await expect(page.locator('#btn-progress-close')).toBeFocused();

    // a started letter comes first
    await page.locator('#btn-progress-next').click();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/#\/letter\/(М|%D0%9C)\/upper$/);
  });

  test('suggests a new letter when nothing is started, and closes with Escape', async ({ page }) => {
    await page.goto('/');
    await page.locator('#progress-counter').click();
    await expect(page.locator('#btn-progress-next')).toHaveText('▶ Почати літеру «А»');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Твій поступ' })).toBeHidden();
    await expect(page.locator('#progress-counter')).toBeFocused();
  });
});
