import { expect, test } from './fixtures.js';
import { letterUrl, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const headerNav = (page) => page.locator('#bar-letter-nav');

test.describe('A letter\'s screen keeps its nav in sight', () => {
  test('on a laptop the steps are shown together with the task, the letter in its bar or in the header', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(letterUrl('М', 'upper'));
    await expect(page.locator('#stepper')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#panel-stage-1 .controls-bar')).toBeInViewport({ ratio: 1 });
    // the bar does not fit above the canvas: it is under the header, hidden, and the header shows the letter
    await expect(headerNav(page)).toBeVisible();
    await expect(page.locator('#screen-letter .letter-bar')).toBeHidden();
    // «Порівняй» fits whole: the bar is in sight, the header as it was
    await page.goto(letterUrl('М', 'forms'));
    await expect(page.locator('#screen-letter .letter-bar')).toBeInViewport({ ratio: 1 });
    await expect(headerNav(page)).toBeHidden();
  });

  test('scrolled to the task, the header shows the letter, the step and ‹ ›; a tap on it goes back to the steps', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(letterUrl('М', 'words'));
    await expect(page.locator('#stepper')).not.toBeInViewport();
    await expect(headerNav(page)).toBeVisible();
    await expect(page.locator('#bar-letter')).toHaveAccessibleName('Мм 5 Слова — до кроків літери');
    await page.locator('#bar-next-letter').click();
    await expect(page).toHaveURL(/#\/letter\/%D0%9D\/words$/); // Н
    await expect(page.locator('#bar-letter-glyph')).toHaveText('Нн');
    await page.locator('#bar-letter').click();
    await expect(page.locator('#stepper')).toBeInViewport();
    await expect(headerNav(page)).toBeHidden();
    await page.goto('/#/write');
    await expect(headerNav(page)).toBeHidden();
  });
});

test('the letters learned are counted on «Літери» and a letter\'s screens only', async ({ page }) => {
  const counter = page.locator('#progress-counter');
  await page.goto('/#/');
  await expect(counter).toBeVisible();
  await page.goto(letterUrl('А', 'forms'));
  // at the top: on a phone, scrolled to the task, the header gives its room to the letter's nav
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(counter).toBeVisible();
  // «Письмо» counts its own tasks («0 / 33»); «Вимова» and «Схожі літери» are not about the letters learned
  for (const url of ['/#/write', '/#/speech', '/#/similar', '/#/say']) {
    await page.goto(url);
    await expect(counter, url).toBeHidden();
  }
});
