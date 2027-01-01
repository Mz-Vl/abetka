import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures.js';
import { letterUrl, stubSpeech, toLetterBar } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const pages = [
  ['home', '/'],
  ['uppercase step', letterUrl('А', 'upper')],
  ['forms step', letterUrl('А', 'forms')],
  ['game step', letterUrl('А', 'game')],
  ['words step', letterUrl('А', 'words')],
  ['maths', '/#/math'],
  ['digits', '/#/math/digits'],
  ['digit screen', '/#/math/7'],
  ['number line', '/#/math/line'],
  ['examples', '/#/math/examples'],
  ['compare', '/#/math/compare'],
  ['count', '/#/math/count'],
  ['neighbors', '/#/math/neighbors'],
  ['shapes', '/#/math/shapes'],
  ['bonds', '/#/math/bonds'],
  ['scales', '/#/math/scales'],
  ['schulte table', '/#/math/schulte'],
  ['script letters', '/#/script'],
  ['similar letters', '/#/similar'],
  ['speech', '/#/speech'],
  ['speech: there and back', '/#/speech/mirror'],
  ['speech: a word from its end', '/#/speech/word'],
  ['speech: consonants together', '/#/speech/cluster'],
  ['speech: the sound in a word', '/#/speech/sound'],
  ['чистомовки', '/#/say'],
  ['parents', '/#/parents'],
  ['lessons', '/#/lessons'],
  ['own', '/#/own'],
  ['sounds of speech', '/#/sounds'],
  ['settings', '/#/settings'],
  ['voice check', '/#/voice-check'],
  ['parent stats', '/#/stats'],
  ['reading', '/#/reading'],
  ['word ladder', '/#/reading/ladder'],
  ['word by syllables', '/#/reading/words'],
  ['find the picture', '/#/reading/pictures'],
  ['dictation', '/#/reading/dictation'],
  ['own syllables', '/#/reading/pick'],
  ['own words', '/#/reading/pick/words'],
  ['own sentences', '/#/reading/pick/sentences'],
  // random tasks: pin the rare states so they are checked on every run, not only when they happen to come up
  ['compare with zero («нічого»)', '/#/math/compare', 0],
];

for (const [name, url, random] of pages) {
  test(`a11y: ${name} has no serious violations`, async ({ page }) => {
    if (random !== undefined) await page.addInitScript((v) => { Math.random = () => v; }, random);
    await page.goto(url);
    await page.waitForTimeout(300);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    const serious = violations
      .filter((v) => ['serious', 'critical'].includes(v.impact))
      .map((v) => `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`);
    expect(serious).toEqual([]);
  });
}

// the dark board: the same pages, the system asking for dark (the setting is «Як у системі» by default)
test.describe('dark theme', () => {
  test.use({ colorScheme: 'dark' });
  for (const [name, url, random] of pages) {
    test(`a11y (dark): ${name} has no serious violations`, async ({ page }) => {
      if (random !== undefined) await page.addInitScript((v) => { Math.random = () => v; }, random);
      await page.goto(url);
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      await page.waitForTimeout(300);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      const serious = violations
        .filter((v) => ['serious', 'critical'].includes(v.impact))
        .map((v) => `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(', ')}`);
      expect(serious).toEqual([]);
    });
  }
});

test('every icon button has an accessible name: an aria-label, or the caption under its icon', async ({ page }) => {
  await page.goto(letterUrl('А', 'upper'));
  const unlabeled = await page.locator('.icon-btn:visible').evaluateAll((els) =>
    els.filter((el) => !(el.getAttribute('aria-label') || el.querySelector('.tool-label')?.textContent || '').trim())
      .map((el) => el.id || el.outerHTML.slice(0, 60)));
  expect(unlabeled).toEqual([]);
});

test('a11y: progress sheet has no serious violations', async ({ page }) => {
  await page.goto('/');
  await page.locator('#progress-counter').click();
  await page.waitForTimeout(500);
  const { violations } = await new AxeBuilder({ page }).include('#progress-modal').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  const serious = violations
    .filter((v) => ['serious', 'critical'].includes(v.impact))
    .map((v) => `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`);
  expect(serious).toEqual([]);
});

test('a11y: letter info sheet has no serious violations', async ({ page }) => {
  await page.goto(letterUrl('А', 'upper'));
  await toLetterBar(page);
  await page.locator('#btn-letter-info').click();
  await page.waitForTimeout(500);
  const { violations } = await new AxeBuilder({ page }).include('#letter-info-modal').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  const serious = violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id}: ${v.help}`);
  expect(serious).toEqual([]);
});

// «Що читаємо» opened: the choice, the letters, the kinds and the field to add one's own
for (const scheme of ['light', 'dark']) {
  test(`a11y (${scheme}): «Що читаємо» opened has no serious violations`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    for (const [url, screen, own] of [['/#/reading', 'reading', 'blend'], ['/#/reading/dictation', 'dictation', 'dict']]) {
      await page.goto(url);
      await page.locator(`#btn-source-${screen}`).click();
      await page.locator(`#btn-${own}-own`).click();
      await page.waitForTimeout(300);
      const { violations } = await new AxeBuilder({ page }).include(`#screen-${screen} .letter-bar`).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      const serious = violations
        .filter((v) => ['serious', 'critical'].includes(v.impact))
        .map((v) => `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`);
      expect(serious, url).toEqual([]);
    }
  });
}
