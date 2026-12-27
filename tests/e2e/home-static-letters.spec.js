import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

// index.html has the letters of the home page for a new pupil, so they are seen before the scripts load (the largest
// content is painted early and nothing jumps down). The script must draw the very same, and keep them.
test.describe('the home letters in index.html', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('are what the script draws for a new pupil', async ({ page }) => {
    const html = await (await page.request.get('/index.html')).text();
    await page.goto('/#/');
    await expect(page.locator('#letter-groups-container .letter-chip-btn')).toHaveCount(33);
    const { written, drawn } = await page.evaluate((source) => {
      const doc = new DOMParser().parseFromString(source, 'text/html');
      const norm = (s) => s.replace(/>\s+</g, '><').trim();
      return { written: norm(doc.getElementById('letter-groups-container').innerHTML), drawn: norm(document.getElementById('letter-groups-container').innerHTML) };
    }, html);
    expect(written.length).toBeGreaterThan(1000);
    expect(drawn).toBe(written);
  });

  test('the «Заняття на 5 хвилин» card is in index.html too, as the script draws it for a new pupil', async ({ page }) => {
    const html = await (await page.request.get('/index.html')).text();
    await page.goto('/#/');
    await expect(page.locator('#home-daily-steps .daily-step')).toHaveCount(2);
    const { written, drawn, hidden } = await page.evaluate((source) => {
      const doc = new DOMParser().parseFromString(source, 'text/html');
      const norm = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').trim();
      return {
        written: norm(doc.getElementById('home-daily').innerHTML),
        drawn: norm(document.getElementById('home-daily').innerHTML),
        hidden: doc.getElementById('home-daily').hidden,
      };
    }, html);
    // shown from the start: the largest content is painted early, and the letters below do not jump down
    expect(hidden).toBe(false);
    expect(drawn).toBe(written);
  });

  test('are kept, not drawn again, for a new pupil; with progress or «А–Я» they are drawn anew', async ({ page }) => {
    // the parsed page, before the module script runs (readyState «interactive» comes first)
    await page.addInitScript(() => {
      document.addEventListener('readystatechange', () => {
        if (document.readyState === 'interactive') window.__staticChip = document.querySelector('#letter-groups-container .letter-chip-btn');
      });
    });
    await page.goto('/#/');
    await expect(page.locator('#letter-groups-container .letter-chip-btn')).toHaveCount(33);
    expect(await page.evaluate(() => window.__staticChip?.isConnected)).toBe(true);

    await page.getByRole('button', { name: 'А–Я' }).click();
    await expect(page.locator('#letter-groups-container .letter-group-box')).toHaveCount(1);
    await page.getByRole('button', { name: 'За НУШ' }).click();
    await expect(page.locator('#letter-groups-container .letter-group-box')).toHaveCount(4);

    await page.evaluate(() => localStorage.setItem('abetka-progress-v1', JSON.stringify({ А: { upper: 3, lower: 0, game: [] } })));
    await page.reload();
    await expect(page.getByRole('link', { name: /^Літера А, почато/ })).toBeVisible();
    expect(await page.evaluate(() => window.__staticChip?.isConnected)).toBe(false);
  });
});
