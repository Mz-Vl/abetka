import { expect, test } from './fixtures.js';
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

  test('is linked from «Батькам» only, not from the child’s screens', async ({ page }) => {
    await page.goto('/#/');
    await expect(page.locator('a[href*="voice-check"]:visible')).toHaveCount(0);
    await page.goto('/#/parents');
    await page.getByRole('link', { name: '🔊 Перевірити' }).click();
    await expect(page).toHaveURL(/#\/voice-check$/);
    await expect(page.locator('[data-nav="parents"]')).toHaveAttribute('aria-current', 'page');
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
    // how the wake-up ended and whether the audio clock moved: a silent iPhone shows which part is stuck
    await expect(status).toContainText(/звук сторінки: \w+, \d+ Гц/);
    // (a desktop browser makes the audio awake, an iPhone must wake it: «ok», or the reason it failed)
    await expect(status).toContainText(/пробудження: (не потрібне|ok)/);
    await expect(status).toContainText(/годинник: іде \(\+\d\.\d\d с\)/);
    await expect(status).not.toContainText('помилка');
  });

  test('the same sound can be played without Web Audio, by a plain audio element', async ({ page }) => {
    const status = page.locator('#voicecheck-plain-status');
    await expect(status).toHaveText('Стан: ще не грали');
    const file = page.waitForRequest('**/sounds/m.mp3');
    await page.getByRole('button', { name: '▶ Зіграти «ммм» звичайним способом' }).click();
    await file;
    await expect(status).toHaveText(/Стан: (грає|дограв до кінця)/);
    await expect(status).toHaveText('Стан: дограв до кінця', { timeout: 5000 });
  });

  test('a plain audio element that is not allowed to play says why', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('denied by the device', 'NotAllowedError'));
    });
    await page.reload();
    await page.getByRole('button', { name: '▶ Зіграти «ммм» звичайним способом' }).click();
    await expect(page.locator('#voicecheck-plain-status')).toHaveText('Стан: не грає · NotAllowedError denied by the device');
  });

  test('a sound file that does not load is named on the page', async ({ page }) => {
    await page.route('**/sounds/m.mp3', (route) => route.fulfill({ status: 404, body: '' }));
    await page.reload();
    await page.getByRole('button', { name: '▶ Зіграти «ммм» і «ааа»' }).click();
    await expect(page.locator('#voicecheck-recorded-status')).toContainText('помилка: sounds/m.mp3: 404', { timeout: 5000 });
  });
});
