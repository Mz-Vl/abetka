import { expect, test } from './fixtures.js';
import { readFrom, spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const STAGES_1_2 = ['А', 'О', 'У', 'И', 'І', 'М', 'Н', 'В', 'Л', 'С', 'К', 'П', 'Р', 'Т', 'Е'];

/** Seeds this browser once: learned letters, the own words, the settings. */
async function seed(page, { learned = [], own = null, settings = null } = {}) {
  await page.addInitScript(({ learned, own, settings }) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('abetka-progress-v1', JSON.stringify(Object.fromEntries(learned.map((ch) => [ch, { upper: 3, lower: 0, game: [] }]))));
    if (own) localStorage.setItem('abetka-reading-own-v1', JSON.stringify(own));
    if (settings) localStorage.setItem('abetka-settings-v1', JSON.stringify(settings));
  }, { learned, own, settings });
}

/** One round of «Картинки»: each word's picture is found. */
async function playPictures(page) {
  const total = Number((await page.locator('#pic-count').textContent()).split('/')[1]);
  for (let i = 0; i < total; i++) {
    const word = (await page.locator('#pic-word').textContent()).trim();
    await page.locator(`#pic-options [data-word="${word}"]`).click();
    if (i < total - 1) await page.locator('#btn-next-pic').click();
  }
  return total;
}

test.describe('«Що далі?» at the end of a round', () => {
  test('pictures: the choice in place of «Далі» — more words, own words, the end; «Ще слова» is a new round', async ({ page }) => {
    await seed(page, { learned: STAGES_1_2 });
    await page.goto('/#/reading/pictures');
    await playPictures(page);
    const choice = page.getByRole('group', { name: 'Що далі?' });
    await expect(choice).toBeVisible();
    await expect(page.locator('#btn-next-pic')).toBeHidden();
    await expect(choice.getByRole('button', { name: '🔁 Ще слова' })).toBeVisible();
    await expect(choice.getByRole('link', { name: '✏️ Вибрати свої слова' })).toHaveAttribute('href', '#/reading/pick/words');
    await expect(choice.getByRole('link', { name: '✔ Завершити' })).toHaveAttribute('href', '#/');
    await choice.getByRole('button', { name: '🔁 Ще слова' }).click();
    await expect(page.locator('#pic-count')).toHaveText(/^1 \//);
    await expect(choice).toBeHidden();
    await expect(page.locator('#btn-next-pic')).toBeVisible();
    await expect(page.locator('#btn-next-pic')).toBeFocused();
    // the next round over, «Завершити» leads home
    await playPictures(page);
    await page.getByRole('link', { name: '✔ Завершити' }).click();
    await expect(page).toHaveURL(/#\/$/);
  });

  test('«Як тобі було?»: the child answers «Легко» or «Ще тренуюся», can change it; the parent sees the answers', async ({ page }) => {
    await seed(page, { learned: STAGES_1_2 });
    await page.goto('/#/reading/pictures');
    const rate = page.getByRole('group', { name: 'Як тобі було?' });
    await expect(rate).toBeHidden();
    await playPictures(page);
    await expect(rate).toBeVisible();
    const easy = rate.getByRole('button', { name: '😊 Легко' });
    const practice = rate.getByRole('button', { name: '💪 Ще тренуюся' });
    await expect(easy).toHaveAttribute('aria-pressed', 'false');
    await expect(practice).toHaveAttribute('aria-pressed', 'false');
    // side by side, also on a phone: in one row (they overlap in height), the second on the right.
    // Both are read in one frame — the page may still be scrolling to the choice.
    const [a, b] = await rate.locator('.rate-btn').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    expect(a.top < b.bottom && b.top < a.bottom).toBe(true);
    expect(b.left).toBeGreaterThanOrEqual(a.right);
    await easy.click();
    await expect(easy).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => spoken(page)).toMatch(/Молодець!$/);
    // changed mind: one answer a round
    await practice.click();
    await expect(practice).toHaveAttribute('aria-pressed', 'true');
    await expect(easy).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => spoken(page)).toMatch(/Потренуємося ще\.$/);
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('abetka-self-check-v1')));
    expect(await saved()).toEqual({ pic: { easy: 0, practice: 1 } });
    // the next round asks afresh
    await page.getByRole('button', { name: '🔁 Ще слова' }).click();
    await playPictures(page);
    await expect(practice).toHaveAttribute('aria-pressed', 'false');
    await practice.click();
    await practice.click();
    expect(await saved()).toEqual({ pic: { easy: 0, practice: 2 } });
    await page.goto('/#/stats');
    const section = page.getByRole('region', { name: 'Як дитина оцінює себе' });
    await expect(section.locator('.stats-list > div', { hasText: 'Картинки' }).locator('dd')).toHaveText('😊 0 · 💪 2');
  });

  test('the parent\'s two words: «Прочитати ще раз»; the own words picker opens from the choice', async ({ page }) => {
    await seed(page, { own: { words: [{ word: 'кіт', picture: '🐱' }, { word: 'лампа', picture: '💡' }] }, settings: { readingLetters: 'own' } });
    await page.goto('/#/reading/pictures');
    expect(await playPictures(page)).toBe(2);
    await expect(page.getByRole('button', { name: '🔁 Ще слова' })).toHaveCount(0);
    await page.getByRole('button', { name: '🔁 Прочитати ще раз' }).click();
    await expect(page.locator('#pic-count')).toHaveText('1 / 2');
    await playPictures(page);
    await page.getByRole('link', { name: '✏️ Вибрати свої слова' }).click();
    await expect(page).toHaveURL(/#\/reading\/pick\/words$/);
  });

  test('the choice goes when the round changes another way (other letters)', async ({ page }) => {
    await seed(page, { learned: STAGES_1_2 });
    await page.goto('/#/reading/pictures');
    await playPictures(page);
    await expect(page.locator('#pic-end')).toBeVisible();
    await readFrom(page, 'Усі літери');
    await expect(page.locator('#pic-end')).toBeHidden();
    await expect(page.locator('#btn-next-pic')).toBeVisible();
    await expect(page.locator('#pic-count')).toHaveText(/^1 \//);
  });

  test('the dictation: «Додати своє слово» opens «Що читаємо» with the field; «Ще слова» says the next word', async ({ page }) => {
    await seed(page, { own: { words: [{ word: 'кіт', picture: '🐱' }, { word: 'сир', picture: '🧀' }, { word: 'лото', picture: '' }, { word: 'мама', picture: '' }, { word: 'сова', picture: '🦉' }] }, settings: { readingLetters: 'own' } });
    await page.goto('/#/reading/dictation');
    for (let i = 0; i < 5; i++) {
      await expect(page.locator('#dict-count')).toHaveText(`${i + 1} / 5`);
      await expect.poll(() => spoken(page)).toMatch(/Склади слово: [а-щьюяєіїґ]+\./);
      const asked = await page.evaluate(() => window.__spoken.filter((t) => t.startsWith('Склади слово:')).at(-1));
      const word = asked.match(/Склади слово: ([а-щьюяєіїґ]+)\./)[1];
      for (const ch of word) await page.locator(`#dict-bank .dict-magnet[data-letter="${ch}"]:not(:disabled)`).first().click();
      await page.evaluate(() => { window.__spoken = []; });
      if (i < 4) await page.locator('#btn-next-dict').click();
    }
    // the five own words are all there are: read them again
    await expect(page.getByRole('button', { name: '🔁 Прочитати ще раз' })).toBeVisible();
    await page.locator('#dict-end').getByRole('button', { name: '✏️ Додати своє слово' }).click();
    await expect(page.locator('#btn-source-dictation')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#dict-own-form')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Слово з 3–5 літер, можна з картинкою' })).toBeFocused();
    await page.getByRole('button', { name: '🔁 Прочитати ще раз' }).click();
    await expect(page.locator('#dict-count')).toHaveText('1 / 5');
    await expect.poll(() => spoken(page)).toMatch(/Склади слово: /);
  });

  test('with one letter «Завершити» leads back to it; one syllable of a lesson word keeps its plain «Далі»', async ({ page }) => {
    await seed(page, { learned: STAGES_1_2 });
    await page.goto('/#/reading/pictures/with/%D0%BC');
    await playPictures(page);
    await expect(page.getByRole('link', { name: '✔ Завершити' })).toHaveAttribute('href', '#/letter/%D0%9C/upper');
    // «📖 Прочитай» of one syllable: a round of it alone, no choice after it
    await page.goto('/#/reading/one/%D0%BC%D0%B0');
    await page.locator('#blend-track').focus();
    await page.keyboard.press('End');
    await expect(page.locator('#btn-next-reading')).toBeVisible();
    await expect(page.locator('#blend-end')).toBeHidden();
  });
});
