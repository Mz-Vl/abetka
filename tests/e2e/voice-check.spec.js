import { expect, test } from '@playwright/test';
import { stubSpeech } from './helpers.js';

test.describe('voice check page', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page);
    await page.goto('/#/voice-check');
  });

  test('shows the device voice and numbered variants', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Перевірка голосу' })).toBeVisible();
    await expect(page.locator('#voicecheck-voice-name')).toHaveText('Test UA (uk-UA)');
    await expect(page.locator('.voicecheck-group')).toHaveCount(4);
    await expect(page.getByRole('button', { name: 'А1: м', exact: true })).toBeVisible();
  });

  test('a variant is spoken exactly, a turtle variant slowly', async ({ page }) => {
    await page.getByRole('button', { name: 'Б3: мммааа' }).click();
    await expect.poll(() => page.evaluate(() => window.__spoken.at(-1))).toBe('мммааа');
    await page.getByRole('button', { name: 'Б2: ма 🐢' }).click();
    await expect.poll(() => page.evaluate(() => [window.__spoken.at(-1), window.__rates.at(-1)])).toEqual(['ма', 0.5]);
  });

  test('is not linked from the menu', async ({ page }) => {
    await expect(page.locator('a[href*="voice-check"]')).toHaveCount(0);
  });
});
