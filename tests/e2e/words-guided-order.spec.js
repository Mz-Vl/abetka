import { expect, test } from './fixtures.js';
import { letterUrl, spoken, stubSpeech, watchWordAndOpenTrace } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const modeBtn = (page, mode) => page.locator(`.mode-btn[data-stage="4"][data-mode="${mode}"]`);
const nextLabel = (page) => page.locator('#text-next-letter-words');

test.describe('Words step: watch → trace → next', () => {
  test('a word starts with watching; «Обведи» is locked and "Next" leads to it', async ({ page }) => {
    await page.goto(letterUrl('М', 'words'));
    await expect(modeBtn(page, 'watch')).toHaveAttribute('aria-pressed', 'true');
    await expect(modeBtn(page, 'trace')).toHaveAttribute('aria-disabled', 'true');
    await expect(nextLabel(page)).toHaveText('Далі: Обведи');

    await modeBtn(page, 'trace').click({ force: true });
    await expect(modeBtn(page, 'watch')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#hint-text-4')).toHaveText('Спочатку подивись, як пишеться слово, до кінця, а тоді — «Обведи».');
  });

  test('"Next" does not skip the animation, and does not go to the next letter', async ({ page }) => {
    await page.clock.install();
    await page.goto(letterUrl('М', 'words'));
    await page.clock.runFor(800); // in the middle of the animation
    await page.locator('#btn-next-letter-words').click();
    await expect(page.locator('#hint-text-4')).toHaveText('Додивись до кінця — тоді підемо далі.');
    await expect.poll(() => spoken(page)).toContain('Спершу додивись.');
    await expect(page.locator('#active-letter-badge')).toHaveText('Мм');
    await expect(page).toHaveURL(/\/words$/);
  });

  test('after watching, "Next" opens «Обведи», then the next word of the letter; after the last one — the next letter', async ({ page }) => {
    await page.clock.install();
    await page.goto(letterUrl('М', 'words'));
    const chips = page.locator('#word-picker .word-chip');
    const words = (await chips.allTextContents()).map((w) => w.trim());
    expect(words.length).toBeGreaterThan(1);
    await watchWordAndOpenTrace(page);
    await expect(modeBtn(page, 'trace')).not.toHaveAttribute('aria-disabled');
    await expect(page.locator('#hint-text-4')).toContainText('Обведи слово по буквах');
    await expect(nextLabel(page)).toHaveText(`Наступне слово: ${words[1]}`);
    await page.locator('#btn-next-letter-words').click();
    // the next word, from watching again, on the same letter
    await expect(page.locator('#active-letter-badge')).toHaveText('Мм');
    await expect(page).toHaveURL(/\/words$/);
    await expect(chips.nth(1)).toHaveClass(/active/);
    await expect(modeBtn(page, 'watch')).toHaveAttribute('aria-pressed', 'true');
    await expect(nextLabel(page)).toHaveText('Далі: Обведи');
    // the last word: then the next letter
    await chips.last().click();
    await watchWordAndOpenTrace(page);
    await expect(nextLabel(page)).toHaveText('Наступна літера: Н');
    await page.locator('#btn-next-letter-words').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('Нн');
  });

  test('another word starts again with watching', async ({ page }) => {
    await page.clock.install();
    await page.goto(letterUrl('М', 'words'));
    await watchWordAndOpenTrace(page);
    await page.locator('#word-picker .word-chip:not(.active)').first().click();
    await expect(modeBtn(page, 'watch')).toHaveAttribute('aria-pressed', 'true');
    await expect(modeBtn(page, 'trace')).toHaveAttribute('aria-disabled', 'true');
    await expect(nextLabel(page)).toHaveText('Далі: Обведи');
  });
});
