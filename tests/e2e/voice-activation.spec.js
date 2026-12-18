import { expect, test } from './fixtures.js';
import { spoken, stubSpeech } from './helpers.js';

// A page opened by a link (or reloaded) has not been tapped yet: the browser refuses the voice then, and Chrome warns
// that calling speechSynthesis.speak() without a tap is deprecated (Lighthouse counts it against «Best practices»).
// The app does not try: it shows what to do, and speaks from the first tap on.
test.beforeEach(async ({ page }) => stubSpeech(page, { activated: false }));

test('before the first tap the voice is not called; the notice says to tap; after a tap the hint is spoken', async ({ page }) => {
  await page.goto('/#/math/shapes');
  await expect(page.locator('#shapes-field .shape-btn').first()).toBeVisible();
  // the task would be said on opening: not before a tap
  await expect(page.locator('#voice-notice')).toHaveClass(/visible/);
  await expect(page.locator('#voice-notice')).toContainText('Торкніться будь-якої кнопки');
  expect(await spoken(page)).toBe('');

  await page.locator('#btn-speak-shapes').click();
  await expect.poll(() => spoken(page)).toContain('Знайди всі');
});

test('a screen opened after a tap speaks its task at once, as before', async ({ page }) => {
  await page.goto('/#/math');
  expect(await spoken(page)).toBe('');
  await page.locator('a[href="#/math/shapes"]').first().click();
  await expect.poll(() => spoken(page)).toContain('Знайди всі');
});
