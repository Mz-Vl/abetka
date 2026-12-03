import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { letterUrl, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const pages = [
  ['головна', '/'],
  ['велика літера', letterUrl('А', 'upper')],
  ['порівняння форм', letterUrl('А', 'forms')],
  ['гра', letterUrl('А', 'game')],
  ['слова', letterUrl('А', 'words')],
  ['уроки', '/#/lessons'],
  ['налаштування', '/#/settings'],
];

for (const [name, url] of pages) {
  test(`доступність: ${name} — без серйозних порушень`, async ({ page }) => {
    await page.goto(url);
    await page.waitForTimeout(300);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    const serious = violations
      .filter((v) => ['serious', 'critical'].includes(v.impact))
      .map((v) => `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`);
    expect(serious).toEqual([]);
  });
}

test('усі кнопки-іконки мають підпис для екранного читача', async ({ page }) => {
  await page.goto(letterUrl('А', 'upper'));
  const unlabeled = await page.locator('.icon-btn:visible').evaluateAll((els) =>
    els.filter((el) => !(el.getAttribute('aria-label') || '').trim()).map((el) => el.id || el.outerHTML.slice(0, 60)));
  expect(unlabeled).toEqual([]);
});
