import { expect, test } from './fixtures.js';
import { letterUrl, stubSpeech, watchWordAndOpenTrace } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  // instant scrolling, so the position can be checked right away
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

/** The element is fully on the screen: below the sticky header and above the tab bar. */
async function expectOnScreen(page, selector) {
  await expect.poll(() => page.evaluate((sel) => {
    const r = document.querySelector(sel).getBoundingClientRect();
    const top = document.querySelector('.app-bar').offsetHeight;
    const bottom = window.innerHeight - document.querySelector('.tab-bar').offsetHeight;
    return r.top >= top - 1 && r.bottom <= bottom + 1;
  }, selector), { message: `${selector} is fully visible` }).toBe(true);
}

const wordsModes = '#panel-stage-4 .word-work-bar';
const wordsNext = '#btn-next-letter-words';

test.describe('The active task scrolls into view', () => {
  test('the words step: modes sit right above the canvas', async ({ page }) => {
    await page.goto(letterUrl('М', 'words'));
    const nextToCanvas = await page.locator('#panel-stage-4 .word-work-bar').evaluate((el) =>
      el.nextElementSibling.classList.contains('canvas-wrapper') && Boolean(el.querySelector('[data-mode="trace"]')));
    expect(nextToCanvas).toBe(true);
  });

  test('going to the words step shows the modes, the canvas and "Next"', async ({ page }) => {
    await page.goto(letterUrl('М', 'game'));
    await page.locator('#btn-next-letter-game').click();
    await expect(page).toHaveURL(/\/words$/);
    await expectOnScreen(page, wordsModes);
    await expectOnScreen(page, '#panel-stage-4 .canvas-wrapper');
    await expectOnScreen(page, wordsNext);
  });

  test('picking another word scrolls to where it is written', async ({ page }) => {
    await page.goto(letterUrl('М', 'words'));
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('#word-picker .word-chip:not(.active)').first().click();
    await expectOnScreen(page, wordsModes);
    await expectOnScreen(page, wordsNext);
  });

  test('"Next" to the next letter and between steps shows the new task', async ({ page }) => {
    await page.clock.install();
    await page.goto(letterUrl('М', 'words'));
    // the last word of the letter: "Next" leads to the next letter
    await page.locator('#word-picker .word-chip').last().click();
    await watchWordAndOpenTrace(page);
    await page.locator(wordsNext).click();
    await expect(page.locator('#active-letter-badge')).toHaveText('Нн');
    await expectOnScreen(page, '#panel-stage-1 .trainer-card .segmented');
    await expectOnScreen(page, '#btn-next-stage-1');

    // the stepper moves to the next step: its task is on the screen too
    await page.locator('#stepper .step[data-step="lower"]').click();
    await expectOnScreen(page, '#panel-stage-2 .trainer-card .segmented');
    await expectOnScreen(page, '#btn-next-stage-2');
  });

  test('"Next word" in a lesson shows the next word', async ({ page }) => {
    await page.clock.install();
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('abetka-lessons-v1', JSON.stringify({
        lessons: [{ id: 'l1', name: 'Мама', letters: ['А', 'М'], words: ['ма', 'Мама'] }], activeId: 'l1', customWords: [],
      }));
    });
    await page.goto(letterUrl('М', 'words'));
    await watchWordAndOpenTrace(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator(wordsNext).click();
    await expect(page.locator('#heading-stage-4')).toHaveText('Слово «Мама»');
    await expectOnScreen(page, wordsModes);
    await expectOnScreen(page, wordsNext);
  });

  for (const word of ['п’ятдесятий', 'Мармуровий']) {
    test(`a long word (${word}) keeps the printed word, the canvas and "Next" on the screen`, async ({ page }) => {
      await page.addInitScript((w) => {
        localStorage.setItem('abetka-lessons-v1', JSON.stringify({
          lessons: [{ id: 'l1', name: 'Довгі', letters: ['М'], words: [w] }], activeId: 'l1', customWords: [],
        }));
      }, word);
      await page.goto(letterUrl('М', 'words'));
      await expect(page.locator('#word-print')).toHaveText(word);

      // the printed word fits its row: no clipping, nothing past the card edge
      const fits = await page.locator('#word-print').evaluate((el) => {
        const card = el.closest('.trainer-card').getBoundingClientRect();
        const r = el.getBoundingClientRect();
        return el.scrollWidth <= el.clientWidth + 1 && r.left >= card.left - 1 && r.right <= card.right + 1;
      });
      expect(fits).toBe(true);

      await expectOnScreen(page, wordsModes);
      await expectOnScreen(page, '#panel-stage-4 .canvas-wrapper');
      await expectOnScreen(page, wordsNext);
    });
  }
});
