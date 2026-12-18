import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

async function learn(page, letters) {
  await page.addInitScript((list) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('abetka-progress-v1', JSON.stringify(Object.fromEntries(list.map((ch) => [ch, { upper: 3, lower: 0, game: [] }]))));
  }, letters);
}

const LEARNED = ['А', 'О', 'У', 'И', 'І', 'М', 'Н', 'Л', 'С', 'В', 'Р', 'Г'];
const tabs = (page, screen) => page.locator(`#screen-${screen} .reading-modes a`);

test.describe('reading with one letter («Читай з літерою»)', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('«📖 Читай з Г» on the letter opens «Склади» of «г»: every syllable has it', async ({ page }) => {
    await learn(page, LEARNED);
    await page.goto('/#/letter/Г/upper');
    await page.getByRole('link', { name: '📖 Читай з Г' }).click();
    await expect(page).toHaveURL(/#\/reading\/with\/%D0%B3$/);
    await expect(page).toHaveTitle('Склади з літерою Г · Читання · Першачок');
    await expect(page.locator('#blend-note')).toHaveText('Читаємо з літерою Г. ↩ До літери Г');
    // «Що читаємо» says the letter and keeps only the kind of syllables
    await expect(page.locator('#btn-source-reading .reading-source-value')).toHaveText('літера Г');
    await expect(page.locator('#screen-reading .reading-letters')).toBeHidden();
    const kinds = [];
    for (let i = 0; i < 5; i++) {
      const label = await page.locator('#blend-syl').getAttribute('aria-label');
      expect(label).toContain('г');
      kinds.push(label);
      await page.locator('#blend-track').focus();
      await page.keyboard.press('End');
      if (i < 4) await page.getByRole('button', { name: 'Далі' }).click();
    }
    // a closed one («аг») and one of three letters are in the round too
    expect(kinds.some((l) => /Склад [аоуиі]г$/.test(l))).toBe(true);
    expect(kinds.some((l) => [...l.replace('Склад ', '')].length === 3)).toBe(true);
  });

  test('the tabs keep the letter: the ladder, by syllables, pictures, sentences and the dictation — with «г»', async ({ page }) => {
    await learn(page, LEARNED);
    await page.goto('/#/reading/with/г');
    await expect(tabs(page, 'reading').locator('.mode-name')).toHaveText(['Склади', 'Драбинка', 'По складах', 'Картинки', 'Речення', 'Диктант']);
    await tabs(page, 'reading').getByText('Драбинка').click();
    await expect(page).toHaveURL(/#\/reading\/ladder\/with\/%D0%B3$/);
    await expect(page.locator('#ladder-note')).toHaveText('Читаємо з літерою Г. ↩ До літери Г');
    await expect(page.locator('#ladder-rungs .ladder-rung').first()).toBeVisible();

    await tabs(page, 'ladder').getByText('По складах').click();
    await expect(page).toHaveURL(/#\/reading\/words\/with\/%D0%B3$/);
    await expect(page.locator('#sw-word')).toHaveAttribute('aria-label', /г/);

    await tabs(page, 'sylwords').getByText('Картинки').click();
    await expect(page).toHaveURL(/#\/reading\/pictures\/with\/%D0%B3$/);
    await expect(page.locator('#pic-word')).toHaveAttribute('aria-label', /г/);

    await tabs(page, 'pictures').getByText('Речення').click();
    await expect(page).toHaveURL(/#\/reading\/sentences\/with\/%D0%B3$/);
    await expect(page.locator('#sent-words')).toContainText(/г/i);

    await tabs(page, 'sentences').getByText('Диктант').click();
    await expect(page).toHaveURL(/#\/reading\/dictation\/with\/%D0%B3$/);
    await expect(page.locator('#dict-note')).toHaveText('Читаємо з літерою Г. ↩ До літери Г');
    await expect(page.locator('#dict-bank .dict-magnet[data-letter="г"]').first()).toBeVisible();
  });

  test('«↩ До літери Г» goes back to the step it was opened from', async ({ page }) => {
    await learn(page, LEARNED);
    await page.goto('/#/letter/Г/game');
    await page.getByRole('link', { name: '📖 Читай з Г' }).click();
    await tabs(page, 'reading').getByText('Драбинка').click();
    await page.locator('#ladder-note').getByRole('link', { name: '↩ До літери Г' }).click();
    await expect(page).toHaveURL(/#\/letter\/%D0%93\/game$/);
  });

  test('the way back of a lesson word (another letter) is not taken: back to the letter itself', async ({ page }) => {
    await learn(page, LEARNED);
    await page.goto('/#/letter/М/words');
    await page.locator('#btn-read-word').click();
    await page.evaluate(() => { location.hash = '#/reading/with/г'; });
    await expect(page.locator('#blend-note').getByRole('link', { name: '↩ До літери Г' })).toHaveAttribute('href', /#\/letter\/%D0%93\/upper$/);
  });

  test('an exercise with nothing of the letter is not offered («ґ»: no words, one sentence)', async ({ page }) => {
    await learn(page, LEARNED);
    await page.goto('/#/reading/with/ґ');
    await expect(tabs(page, 'reading').filter({ visible: true }).locator('.mode-name')).toHaveText(['Склади', 'Речення']);
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', /ґ/);
    // opened by its address all the same: the usual words, and that is said
    await page.goto('/#/reading/ladder/with/ґ');
    await expect(page.locator('#ladder-note')).toHaveText('Для цієї вправи слів з літерою Ґ ще немає — читаємо з вивчених літер. ↩ До літери Ґ');
  });

  test('й, ь — no syllables yet: their words by syllables («малий»); «я» reads its soft syllables', async ({ page }) => {
    await page.goto('/#/letter/Й/upper');
    await expect(page.locator('#screen-letter h1').first()).toBeVisible();
    await page.getByRole('link', { name: '📖 Читай з Й' }).click();
    await expect(page).toHaveURL(/#\/reading\/words\/with\/%D0%B9$/u);
    await expect(page.locator('#sw-word')).toHaveAttribute('aria-label', /й/u);
    await expect(page.locator('#sw-note')).toContainText('Читаємо з літерою Й.');
    await page.goto('/#/letter/Я/upper');
    await page.getByRole('link', { name: '📖 Читай з Я' }).click();
    await expect(page).toHaveURL(/#\/reading\/with\/%D1%8F$|#\/reading\/with\/я$/u);
    await expect(page.locator('#blend-syl .blend-letter').nth(1)).toHaveText('я');
    await expect(page.locator('#blend-syl .blend-letter').first()).toHaveClass(/is-soft/);
    await page.goto('/#/letter/Ь/upper');
    await expect(page.getByRole('link', { name: '📖 Читай з Ь' })).toHaveAttribute('href', '#/reading/words/with/%D1%8C');
    await page.goto('/#/letter/Б/upper');
    await expect(page.getByRole('link', { name: '📖 Читай з Б' })).toBeVisible();
  });

  test('the usual reading after it: the usual tabs and «Що читаємо»', async ({ page }) => {
    await learn(page, LEARNED);
    await page.goto('/#/reading/with/г');
    await expect(page.locator('#blend-note')).toBeVisible();
    await page.evaluate(() => { location.hash = '#/reading'; });
    await expect(page.locator('#btn-source-reading')).toBeVisible();
    await expect(page.locator('#blend-note')).toBeHidden();
    await expect(tabs(page, 'reading').nth(1)).toHaveAttribute('href', '#/reading/ladder');
    await expect(tabs(page, 'reading').locator('.mode-name')).toHaveText(['Склади', 'Драбинка', 'По складах', 'Картинки', 'Речення', 'Диктант']);
  });
});
