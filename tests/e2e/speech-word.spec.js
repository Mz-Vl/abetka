import { expect, settled, test } from './fixtures.js';
import { spoken, stubSpeech } from './helpers.js';

const stage = (page) => page.locator('#bc-stage');
const card = (page, syl) => page.locator('#bc-bank .bc-card', { hasText: new RegExp(`^${syl}$`, 'i') });

/** The grown-up's own words, already saved (so a round is known). */
async function ownWords(page, words) {
  await page.addInitScript((words) => {
    const saved = JSON.parse(localStorage.getItem('abetka-settings-v1') || '{}');
    if (!saved.speechOwnWords) localStorage.setItem('abetka-settings-v1', JSON.stringify({ ...saved, speechWordSource: 'own', speechOwnWords: words }));
  }, words);
}

test.beforeEach(async ({ page }) => stubSpeech(page));

test.describe('«Вимова»: «Слово з кінця» — a long word built from its end', () => {
  test('opens from «Вимова»: a round of 5 words with the child’s sounds, each starting from its last syllable', async ({ page }) => {
    await page.goto('/#/speech');
    await page.locator('#btn-open-backchain').click();
    await settled(page);
    await expect(page).toHaveURL(/#\/speech\/word$/);
    await expect(page).toHaveTitle('Слово з кінця · Літери · Першачок');
    await expect(page.locator('#bc-count')).toHaveText('1 / 5');
    await expect(page.locator('#bc-dir')).toHaveText(/^З кінця · крок 1 з [34]$/);
    // one syllable shown (lit), the others empty slots before it
    await expect(stage(page).locator('.bc-syl')).toHaveCount(1);
    await expect(stage(page).locator('.bc-syl.is-new')).toHaveCount(1);
    expect(await stage(page).locator('.bc-slot').count()).toBeGreaterThanOrEqual(2);
    await expect(page.locator('#bc-settings .ex-settings-sum')).toHaveText('З моїми звуками');
  });

  test('ка-пі-тан: тан → пі-тан → ка-пі-тан, said by syllables and whole; then the syllables in order', async ({ page }) => {
    await ownWords(page, ['ка-пі-тан']);
    await page.goto('/#/speech/word');
    await settled(page);
    await expect(page.locator('#bc-count')).toHaveText('1 / 1');
    await expect(stage(page)).toHaveAttribute('data-text', 'тан');
    await expect(stage(page).locator('.bc-slot')).toHaveCount(2);
    await expect.poll(() => spoken(page)).toContain('тан');
    await expect(page.locator('#btn-bc-next')).toHaveText('⬅️ Ще склад');

    await page.locator('#btn-bc-next').click();
    await expect(stage(page)).toHaveAttribute('data-text', 'пі-тан');
    await expect(stage(page).locator('.bc-syl')).toHaveText(['ПІ', 'ТАН']);
    await expect(stage(page).locator('.bc-syl.is-new')).toHaveText('ПІ');
    await expect(page.locator('#bc-dir')).toHaveText('З кінця · крок 2 з 3');
    await expect.poll(async () => (await spoken(page)).replace(/ \| /g, ' ')).toContain('пі, тан. пітан');

    // «✓ Чисто» goes on too
    await page.locator('#btn-bc-clean').click();
    await expect(stage(page)).toHaveAttribute('data-text', 'ка-пі-тан');
    await expect(stage(page).locator('.bc-slot')).toHaveCount(0);
    await expect(page.locator('#btn-bc-next')).toHaveText('Далі ➡️');

    // in order: the word is heard whole, not by syllables; a wrong syllable shakes and the answer is not shown
    await page.locator('#btn-bc-clean').click();
    await expect(page.locator('#bc-dir')).toHaveText('Склади по порядку');
    await expect(stage(page).locator('.bc-slot')).toHaveCount(3);
    await expect(page.locator('#bc-bank .bc-card')).toHaveCount(3);
    await expect(page.locator('#bc-bank .bc-card')).not.toHaveText(['КА', 'ПІ', 'ТАН']);
    await expect(page.locator('#bc-mark')).toBeHidden();
    await expect(page.locator('#btn-bc-next')).toBeDisabled();
    await card(page, 'тан').click();
    await expect(card(page, 'тан')).toHaveClass(/is-wrong/);
    await expect(page.locator('#hint-text-bc')).toHaveText('Не цей. Послухай слово ще раз 🔊 і скажи його по складах.');
    await expect(stage(page).locator('.bc-slot')).toHaveCount(3);
    await page.locator('#btn-bc-listen').click();
    await expect.poll(() => page.evaluate(() => window.__spoken.at(-1))).toBe('капітан');
    for (const s of ['ка', 'пі', 'тан']) await card(page, s).click();
    await expect(stage(page).locator('.bc-syl')).toHaveText(['КА', 'ПІ', 'ТАН']);
    await expect(page.locator('#hint-text-bc')).toHaveText('Склав! А тепер скажи все слово.');
    await expect(page.locator('#bc-mark')).toBeVisible();
    await expect(page.locator('#btn-bc-next')).toBeEnabled();

    // «✗ Ще раз»: slowly, the syllable by syllable; then clean — the round ends
    await page.locator('#btn-bc-again').click();
    await expect(page.locator('#hint-text-bc')).toHaveText('Ще раз — повільно, склад за складом.');
    await expect.poll(() => page.evaluate(() => window.__rates.at(-1))).toBeLessThan(0.7);
    await page.locator('#btn-bc-clean').click();
    await expect(page.locator('#hint-text-bc')).toHaveText('Молодець! Чисто: 2 з 3 ⭐');
    await expect(page.locator('#btn-bc-next')).toHaveText('🔁 Ще раз');
    await page.locator('#btn-bc-next').click();
    await expect(stage(page)).toHaveAttribute('data-text', 'тан');
    // kept by word, for the progress page
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-speech-v1')).exercises.backchain['ка-пі-тан']);
    expect(saved).toEqual({ clean: 3, again: 1, rounds: 1 });
  });

  test('own words: typed with or without «-», shown as chips, removed; a word of one syllable is not added', async ({ page }) => {
    await page.goto('/#/speech/word');
    await settled(page);
    await page.locator('#bc-settings summary').click();
    await page.locator('#bc-source').getByRole('button', { name: 'Свої слова' }).click();
    await expect(page.locator('#bc-own')).toBeVisible();
    // none yet: what to type, no round
    await expect(page.locator('#hint-text-bc')).toContainText('Напишіть слова');
    await expect(page.locator('#btn-bc-next')).toBeHidden();
    await expect(page.locator('#bc-mark')).toBeHidden();

    await page.locator('#bc-own-input').fill('проблемка, ка-пі-тан кіт');
    await page.locator('#btn-bc-add').click();
    await expect(page.locator('#bc-own-list li > span')).toHaveText(['про-блем-ка', 'ка-пі-тан']);
    await expect(page.locator('#hint-text-bc')).toContainText('Деякі слова не додано');
    await expect(page.locator('#bc-count')).toHaveText('1 / 2');
    await expect(page.locator('#btn-bc-next')).toBeVisible();
    await expect(page.locator('#bc-own-input')).toHaveValue('');

    // kept after a reload
    await page.reload();
    await settled(page);
    await expect(page.locator('#bc-own-list li > span')).toHaveText(['про-блем-ка', 'ка-пі-тан']);
    await page.getByRole('button', { name: 'Прибрати капітан' }).click();
    await expect(page.locator('#bc-own-list li > span')).toHaveText(['про-блем-ка']);
    await expect(page.locator('#bc-count')).toHaveText('1 / 1');
    await expect(stage(page)).toHaveAttribute('data-text', 'ка');

    // back to the bank
    await page.locator('#bc-settings summary').click();
    await page.locator('#bc-source').getByRole('button', { name: 'З моїми звуками' }).click();
    await expect(page.locator('#bc-own')).toBeHidden();
    await expect(page.locator('#bc-count')).toHaveText('1 / 5');
  });

  test('a tap on a letter plays its sound; the microphone tools are there', async ({ page }) => {
    await page.addInitScript(() => {
      window.__played = [];
      window.Audio = class { constructor(src) { this.src = src; } play() { window.__played.push(this.src); return Promise.resolve(); } pause() {} };
    });
    await ownWords(page, ['ка-пі-тан']);
    await page.goto('/#/speech/word');
    await settled(page);
    await stage(page).locator('.bc-letter').first().click();
    await expect.poll(() => page.evaluate(() => window.__played)).toContain('sounds/t.mp3');
    await expect(page.locator('#btn-bc-listen')).toBeVisible();
  });
});
