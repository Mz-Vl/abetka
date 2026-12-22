import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  await page.clock.install();
});

const confusions = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('abetka-confusions-v1') || '{}'));
const chip = (page, name) => page.locator('#sim-pairs').getByRole('button', { name });

test.describe('Letters the child mixes up in other exercises reach «Схожі літери» and the grown-up', () => {
  test('«Писані літери»: a letter tapped for the asked one is kept as a pair, once a question', async ({ page }) => {
    await page.goto('/#/script');
    const asked = (await page.locator('#sf-target').textContent())[0].toUpperCase();
    const wrong = asked === 'Ш' ? 'Щ' : 'Ш';
    await page.locator(`#sf-grid .sf-tile[data-letter="${wrong}"]`).click();
    await page.locator(`#sf-grid .sf-tile[data-letter="${wrong}"]`).click(); // the same question: counted once
    const order = ['Ш', 'Щ'].includes(asked) ? 'шщ' : null;
    const data = await confusions(page);
    const [id] = Object.keys(data.pairs);
    expect(Object.keys(data.pairs)).toHaveLength(1);
    if (order) expect(id).toBe(order);
    expect([...id].map((c) => c.toUpperCase()).sort()).toEqual([asked, wrong].sort());
    expect(data.pairs[id]).toEqual({ script: 1, write: 0 });
  });

  test('pairs mixed up twice are offered with 🔎: a built-in one marked, another one added; the grown-up sees them', async ({ page }) => {
    await page.goto('/#/');
    await page.evaluate(() => localStorage.setItem('abetka-confusions-v1', JSON.stringify({
      pairs: { ин: { script: 1, write: 2 }, тш: { script: 2, write: 0 }, ам: { script: 1, write: 0 } },
    })));
    await page.goto('/#/similar');
    await page.reload(); // the stores read this browser's data when the app starts
    await expect(chip(page, 'и · н 🔎')).toHaveAttribute('title', 'Плутає в інших вправах');
    await expect(chip(page, 'т · ш 🔎')).toBeVisible();
    await expect(chip(page, /^а · м/)).toHaveCount(0); // once is not yet a pair
    await chip(page, 'т · ш 🔎').click();
    await expect(page).toHaveURL(/#\/similar\/%D1%82%D1%88$/);
    await expect(page.locator('#sim-answers .sim-answer')).toHaveText([/^[Тт]$/, /^[Шш]$/]);

    await page.goto('/#/stats');
    const section = page.locator('section[aria-labelledby="stats-similar-title"]');
    await expect(section.getByRole('heading', { name: 'Схожі літери' })).toBeVisible();
    await expect(section.locator('.stats-list > div', { hasText: 'В інших вправах' }).locator('dd')).toHaveText('и · н (3), т · ш (2)');
    await expect(page.locator('.stats-tips')).toContainText('Дитина плутає літери «и · н» і «т · ш» у «Писаних літерах» чи «Письмі».');
  });

  test('resetting progress forgets the pairs and the «Схожі літери» answers too', async ({ page }) => {
    await page.goto('/#/settings');
    await page.evaluate(() => {
      localStorage.setItem('abetka-confusions-v1', JSON.stringify({ pairs: { тш: { script: 2, write: 0 } } }));
      localStorage.setItem('abetka-similar-v1', JSON.stringify({ pairs: { ин: { right: 3, wrong: 1, rounds: 0 } }, seen: [] }));
    });
    await page.reload();
    page.once('dialog', (d) => d.accept());
    await page.locator('#btn-reset-progress').click();
    expect(await confusions(page)).toEqual({ pairs: {} });
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-similar-v1')).pairs)).toEqual({});
  });
});
