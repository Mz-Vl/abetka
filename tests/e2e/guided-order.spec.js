import { expect, test } from './fixtures.js';
import { letterUrl, spoken, stubSpeech, traceLetter, watchAnimationsAndOpenTrace, toLetterBar } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const modeBtn = (page, mode, stage = 1) => page.locator(`.mode-btn[data-stage="${stage}"][data-mode="${mode}"]`);

test.describe('Guided order: morph → strokes → trace', () => {
  test('a new letter starts with the morph; later modes are locked', async ({ page }) => {
    await page.goto(letterUrl('А'));
    await expect(modeBtn(page, 'morph')).toHaveAttribute('aria-pressed', 'true');
    await expect(modeBtn(page, 'strokes')).toHaveAttribute('aria-disabled', 'true');
    await expect(modeBtn(page, 'trace')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#text-next-stage-1')).toHaveText('Далі: Штрихи');

    // a child can still tap the locked button (aria-disabled keeps it focusable), so force the click
    await modeBtn(page, 'trace').click({ force: true });
    await expect(modeBtn(page, 'morph')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#hint-text-1')).toHaveText('Спочатку подивись «Перетворення» до кінця, а тоді — «Обведи».');
  });

  test('"Next" cannot skip an animation that is still playing', async ({ page }) => {
    await page.clock.install();
    await page.goto(letterUrl('А'));
    await page.clock.runFor(1500); // in the middle of the morph
    await page.locator('#btn-next-stage-1').click();
    await expect(page.locator('#hint-text-1')).toHaveText('Додивись до кінця — тоді підемо далі.');
    await expect.poll(() => spoken(page)).toContain('Спершу додивись.');
    await expect(modeBtn(page, 'morph')).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/\/upper$/);
  });

  test('"Next" leads through the modes, then to the next step once traced', async ({ page }) => {
    await page.clock.install();
    await page.goto(letterUrl('А'));
    await watchAnimationsAndOpenTrace(page, 1);
    await expect(page.locator('#text-next-stage-1')).toHaveText('Далі: маленька а');
    await traceLetter(page, { stage: 1, letter: 'А', caseKey: 'uppercase' });

    // traced: every mode is open and can be revisited in any order
    for (const mode of ['morph', 'strokes', 'trace']) await expect(modeBtn(page, mode)).not.toHaveAttribute('aria-disabled');
    await modeBtn(page, 'morph').click();
    await expect(modeBtn(page, 'morph')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#text-next-stage-1')).toHaveText('Далі: маленька а');
    await page.locator('#btn-next-stage-1').click();
    await expect(page).toHaveURL(/\/lower$/);
    // the small letter has its own order
    await expect(modeBtn(page, 'trace', 2)).toHaveAttribute('aria-disabled', 'true');
  });

  test('the next letter starts again from the morph, even after tracing', async ({ page }) => {
    await page.clock.install();
    await page.goto(letterUrl('А'));
    await watchAnimationsAndOpenTrace(page, 1);
    await traceLetter(page, { stage: 1, letter: 'А', caseKey: 'uppercase' });
    await expect(modeBtn(page, 'strokes')).not.toHaveAttribute('aria-disabled');
    await toLetterBar(page);
    await page.locator('#btn-next-letter').click();
    await expect(page.locator('#active-letter-badge')).not.toHaveText('Аа');
    await expect(modeBtn(page, 'morph')).toHaveAttribute('aria-pressed', 'true');
    await expect(modeBtn(page, 'trace')).toHaveAttribute('aria-disabled', 'true');
  });

  test('a letter traced on an earlier visit is guided again, capital and small alike', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('abetka-progress-v1', JSON.stringify({ 'А': { upper: 3, lower: 0, game: [] } })));
    await page.goto(letterUrl('А'));
    await expect(modeBtn(page, 'morph')).toHaveAttribute('aria-pressed', 'true');
    await expect(modeBtn(page, 'strokes')).toHaveAttribute('aria-disabled', 'true');
    await expect(modeBtn(page, 'trace')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#text-next-stage-1')).toHaveText('Далі: Штрихи');
  });
});
