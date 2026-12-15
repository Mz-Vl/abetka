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
    // four groups of the voice, and the recorded sounds
    await expect(page.locator('.voicecheck-group')).toHaveCount(5);
    await expect(page.getByRole('heading', { name: 'Д. Записані звуки (читання)' })).toBeVisible();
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

  test('the recorded sounds can be played and their state is shown (to find why an iPhone is silent)', async ({ page }) => {
    await page.addInitScript(() => {
      window.__sounds = [];
      document.addEventListener('slidesound', (e) => window.__sounds.push(`${e.detail.action} ${e.detail.sound}`));
    });
    await page.reload();
    const status = page.locator('#voicecheck-recorded-status');
    await expect(status).toContainText('Стан: ще не грали');
    await page.getByRole('button', { name: '▶ Зіграти «ммм» і «ааа»' }).click();
    await expect.poll(() => page.evaluate(() => window.__sounds.filter((s) => s.startsWith('play')))).toEqual(['play м', 'play а']);
    await expect(status).toContainText('Стан: готово', { timeout: 5000 });
    await expect(status).toContainText('файли: готові');
    await expect(status).toContainText('режим iPhone: немає');
    await expect(status).not.toContainText('помилка');
  });

  test('a sound file that does not load is named on the page', async ({ page }) => {
    await page.route('**/sounds/m.mp3', (route) => route.fulfill({ status: 404, body: '' }));
    await page.reload();
    await page.getByRole('button', { name: '▶ Зіграти «ммм» і «ааа»' }).click();
    await expect(page.locator('#voicecheck-recorded-status')).toContainText('помилка: sounds/m.mp3: 404', { timeout: 5000 });
  });
});
