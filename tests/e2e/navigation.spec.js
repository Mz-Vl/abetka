import { expect, test } from '@playwright/test';
import { letterUrl, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

test.describe('Navigation', () => {
  test('home shows all 33 letters grouped by NUSH and alphabetically', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Обери літеру' })).toBeVisible();
    const chips = page.locator('#letter-groups-container .letter-chip-btn');
    await expect(chips).toHaveCount(33);
    await expect(page.locator('.letter-group-box')).toHaveCount(4);
    await page.locator('#screen-home [data-grouping="alphabet"]').click();
    await expect(page.locator('.letter-group-box')).toHaveCount(1);
    await expect(chips.first()).toHaveText('А');
    await expect(chips.last()).toHaveText('Я');
  });

  test('walks through all 5 steps with the Next button', async ({ page }) => {
    // a letter traced before: "Next" goes straight to the next step (no guided order)
    await page.addInitScript(() => localStorage.setItem('abetka-progress-v1', JSON.stringify({ 'М': { upper: 3, lower: 3, game: [] } })));
    await page.goto('/');
    await page.getByRole('link', { name: /^Літера М,/ }).click();
    await expect(page).toHaveURL(/#\/letter\/(М|%D0%9C)\/upper$/);
    await expect(page.locator('#active-letter-badge')).toHaveText('Мм');
    await expect(page.locator('#stepper .step[aria-current="step"]')).toHaveAttribute('data-step', 'upper');

    const flow = [
      ['#btn-next-stage-1', 'lower', '#heading-stage-2', 'Маленька літера «м»'],
      ['#btn-next-stage-2', 'forms', '#heading-stage-3', 'Усі 4 форми літери «Мм»'],
      ['#btn-next-forms', 'game', '#heading-game', 'Гра «Знайди пару»'],
      ['#btn-next-letter-game', 'words', '#heading-stage-4', /^Слово «/],
    ];
    for (const [button, step, heading, title] of flow) {
      await page.locator(button).click();
      await expect(page).toHaveURL(new RegExp(`/${step}$`));
      await expect(page.locator(heading)).toHaveText(title);
      await expect(page.locator(`.stage-panel[data-step="${step}"]`)).toBeVisible();
    }
    // The last step leads to the next letter in NUSH order (М → Н)
    await expect(page.locator('#text-next-letter-words')).toHaveText('Наступна літера: Н');
    await page.locator('#btn-next-letter-words').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('Нн');
    await expect(page).toHaveURL(/\/upper$/);
  });

  test('steps open via deep link and browser Back returns to the previous step', async ({ page }) => {
    await page.goto(letterUrl('Ш', 'forms'));
    await expect(page.locator('#active-letter-badge')).toHaveText('Шш');
    await expect(page.locator('#reference-grid .form-card')).toHaveCount(4);
    await page.locator('#stepper .step[data-step="game"]').click();
    await expect(page.locator('#heading-game')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#panel-stage-3')).toBeVisible();
  });

  test('◀ ▶ buttons and arrow keys change the letter and keep the step', async ({ page }) => {
    await page.goto(letterUrl('А', 'lower'));
    await page.locator('#btn-next-letter').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('Оо');
    await expect(page).toHaveURL(/\/lower$/);
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#active-letter-badge')).toHaveText('Аа');
    await page.locator('#btn-prev-letter').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('ь'); // wraps from the first letter to the last one (Ь)
  });

  test('an unknown letter in the URL leads home', async ({ page }) => {
    await page.goto('/#/letter/Q/upper');
    await expect(page.locator('#screen-home')).toBeVisible();
  });

  test('Continue on home returns to the last letter and step', async ({ page }) => {
    await page.goto(letterUrl('К', 'game'));
    await expect(page.locator('#heading-game')).toBeVisible();
    await page.getByRole('link', { name: 'Усі літери' }).click();
    const cont = page.locator('#btn-continue');
    await expect(cont).toContainText('літера «К»');
    await cont.click();
    await expect(page).toHaveURL(/\/game$/);
    await expect(page.locator('#active-letter-badge')).toHaveText('Кк');
  });
});

test.describe('Tab bar', () => {
  test('switches sections and marks the current tab', async ({ page }) => {
    await page.goto('/#/');
    const tabs = page.getByRole('navigation', { name: 'Розділи' });
    await expect(tabs.getByRole('link', { name: 'Літери' })).toHaveAttribute('aria-current', 'page');

    await tabs.getByRole('link', { name: 'Налаштування' }).click();
    await expect(page).toHaveURL(/#\/settings$/);
    await expect(page.getByRole('heading', { name: 'Налаштування' })).toBeVisible();
    await expect(tabs.getByRole('link', { name: 'Налаштування' })).toHaveAttribute('aria-current', 'page');
    await expect(tabs.getByRole('link', { name: 'Літери' })).not.toHaveAttribute('aria-current', 'page');

    await tabs.getByRole('link', { name: 'Уроки' }).click();
    await expect(page.getByRole('heading', { name: 'Уроки' })).toBeVisible();
  });

  test('keeps "Letters" highlighted while a letter is open', async ({ page }) => {
    await page.goto('/#/letter/М/upper');
    const tabs = page.getByRole('navigation', { name: 'Розділи' });
    await expect(tabs.getByRole('link', { name: 'Літери' })).toHaveAttribute('aria-current', 'page');
  });

  test('settings no longer offer a grid style', async ({ page }) => {
    await page.goto('/#/settings');
    await expect(page.locator('[data-grid]')).toHaveCount(0);
  });
});
