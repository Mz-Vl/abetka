import { expect, test } from './fixtures.js';
import { stubSpeech, statsRow } from './helpers.js';

const STAGES_1_2 = ['А', 'О', 'У', 'И', 'І', 'М', 'Н', 'В', 'Л', 'С', 'К', 'П', 'Р', 'Т', 'Е'];

async function learn(page, letters) {
  await page.addInitScript((list) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('abetka-progress-v1', JSON.stringify(Object.fromEntries(list.map((ch) => [ch, { upper: 3, lower: 0, game: [] }]))));
  }, letters);
}

const words = (page) => page.locator('#sent-words .sent-word');
const hint = (page) => page.locator('#hint-text-sentences');
const lastSaid = (page) => page.evaluate(() => window.__spoken.at(-1));
/** The words of the sentence on the screen, as they are said. */
const sayOf = async (page) => (await words(page).allTextContents()).map((t) => t.replace(/[.!]$/u, '').toLowerCase());

test.describe('reading: sentences, word by word', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('opens from the reading tabs; only sentences of the learned letters', async ({ page }) => {
    await learn(page, STAGES_1_2);
    await page.goto('/#/reading');
    await page.locator('#screen-reading .reading-modes').getByRole('link', { name: 'Речення' }).click();
    await expect(page).toHaveURL(/#\/reading\/sentences$/);
    await expect(page.getByRole('heading', { name: 'Прочитай речення' })).toBeVisible();
    await expect(page.locator('#sent-count')).toHaveText('1 / 3');
    await expect.poll(() => lastSaid(page)).toBe('Читай речення по словах.');
    const allowed = new Set(STAGES_1_2.map((c) => c.toLowerCase()));
    for (const w of await sayOf(page)) expect([...w].every((c) => allowed.has(c)), w).toBe(true);
  });

  test('a word is read in order: tap it — it is said and marked, the next one is marked to read', async ({ page }) => {
    await learn(page, STAGES_1_2);
    await page.goto('/#/reading/sentences');
    const say = await sayOf(page);
    await expect(words(page).nth(0)).toHaveAttribute('data-state', 'active');
    await expect(words(page).nth(1)).toHaveAttribute('data-state', 'later');
    // a later word first: not read, the marked one is named
    await words(page).nth(1).click();
    await expect(words(page).nth(1)).toHaveAttribute('data-state', 'later');
    const first = (await words(page).nth(0).textContent()).replace(/[.!]$/u, '');
    await expect(hint(page)).toHaveText(`Читай по порядку — спершу «${first}».`);
    await words(page).nth(0).click();
    await expect.poll(() => lastSaid(page)).toBe(say[0]);
    await expect(words(page).nth(0)).toHaveAttribute('data-state', 'read');
    await expect(words(page).nth(0)).toHaveAttribute('aria-label', `${first}, прочитано`);
    await expect(words(page).nth(1)).toHaveAttribute('data-state', 'active');
    // a word already read is said again
    await page.evaluate(() => { window.__spoken = []; });
    await words(page).nth(0).click();
    await expect.poll(() => lastSaid(page)).toBe(say[0]);
    await expect(words(page).nth(1)).toHaveAttribute('data-state', 'active');
  });

  test('the last word: it is said, then the whole sentence; its picture shows; «Далі» — the next sentence', async ({ page }) => {
    await learn(page, STAGES_1_2);
    await page.goto('/#/reading/sentences');
    // «Далі» before the end: read first
    await page.getByRole('button', { name: 'Далі' }).click();
    await expect(hint(page)).toHaveText('Спершу прочитай усе речення — до останнього слова.');
    const text = (await words(page).allTextContents()).join(' ');
    const say = await sayOf(page);
    const n = await words(page).count();
    await expect(page.locator('#sent-picture')).toBeHidden();
    for (let i = 0; i < n; i++) await words(page).nth(i).click();
    // the last word is heard when tapped, like the others, and then the whole sentence
    await expect.poll(() => page.evaluate(() => window.__spoken.filter((t) => t.trim()).slice(-2))).toEqual([`${say[n - 1]}.`, text]);
    await expect(page.locator('#sent-picture')).toBeVisible();
    await expect(hint(page)).toContainText(`${text} `);
    await expect(hint(page)).toContainText('Правильно ⭐');
    await page.getByRole('button', { name: 'Далі' }).click();
    await expect(page.locator('#sent-count')).toHaveText('2 / 3');
    await expect(page.locator('#sent-picture')).toBeHidden();
    await expect(words(page).nth(0)).toHaveAttribute('data-state', 'active');
  });

  test('a round of three ends with praise; the sentences read are counted on the home screen', async ({ page }) => {
    await learn(page, STAGES_1_2);
    await page.goto('/#/reading/sentences');
    const seen = [];
    let lastWord = '';
    for (let k = 0; k < 3; k++) {
      seen.push((await words(page).allTextContents()).join(' '));
      lastWord = (await sayOf(page)).at(-1);
      const n = await words(page).count();
      for (let i = 0; i < n; i++) await words(page).nth(i).click();
      if (k < 2) await page.getByRole('button', { name: 'Далі' }).click();
    }
    expect(new Set(seen).size).toBe(3);
    await expect(hint(page)).toContainText('Молодець — прочитано 3 речення ⭐');
    // the last word, the sentence, then the praise
    await expect.poll(() => page.evaluate(() => window.__spoken.slice(-3).join(' '))).toBe(`${lastWord}. ${seen[2]} Молодець!`);
    // not a new round by itself: the choice of what next, in place of «Далі»
    await expect(page.locator('#btn-next-sentences')).toBeHidden();
    await expect(page.getByRole('group', { name: 'Що далі?' })).toBeVisible();
    await expect(page.getByRole('button', { name: '🔁 Ще речення' })).toBeVisible();
    await expect(page.getByRole('link', { name: '✏️ Вибрати інші речення' })).toHaveAttribute('href', '#/reading/pick/sentences');
    await expect(page.getByRole('link', { name: '✔ Завершити' })).toHaveAttribute('href', '#/');
    // «Ще речення»: a new round of other sentences, the first word ready to read
    await page.getByRole('button', { name: '🔁 Ще речення' }).click();
    await expect(page.locator('#sent-count')).toHaveText('1 / 3');
    await expect(page.locator('#sent-end')).toBeHidden();
    await expect(page.locator('#btn-next-sentences')).toBeVisible();
    await expect(words(page).nth(0)).toHaveAttribute('data-state', 'active');
    await expect(words(page).nth(0)).toBeFocused();
    expect(seen).not.toContain((await words(page).allTextContents()).join(' '));
    await expect(await statsRow(page, 'Читання', 'Речення')).toHaveText('3 речення');
  });

  test('a parent\'s three sentences: «Прочитати ще раз» reads them again; «Завершити» leads home', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('abetka-reading-own-v1', JSON.stringify({ sentences: [{ text: 'Ось торт.', picture: '🎂' }, { text: 'Мама пише.', picture: '' }, { text: 'Кіт спить.', picture: '😺' }] }));
      localStorage.setItem('abetka-settings-v1', JSON.stringify({ readingLetters: 'own' }));
    });
    await page.goto('/#/reading/sentences');
    const readRound = async () => {
      const seen = [];
      for (let k = 0; k < 3; k++) {
        seen.push((await words(page).allTextContents()).join(' '));
        const n = await words(page).count();
        for (let i = 0; i < n; i++) await words(page).nth(i).click();
        if (k < 2) await page.getByRole('button', { name: 'Далі' }).click();
      }
      return seen.sort();
    };
    const first = await readRound();
    await expect(page.getByRole('button', { name: '🔁 Ще речення' })).toHaveCount(0);
    await page.getByRole('button', { name: '🔁 Прочитати ще раз' }).click();
    expect(await readRound()).toEqual(first);
    await page.getByRole('link', { name: '✔ Завершити' }).click();
    await expect(page).toHaveURL(/#\/$/);
  });

  test('«Вибрати інші речення» opens the own sentences picker', async ({ page }) => {
    await learn(page, STAGES_1_2);
    await page.goto('/#/reading/sentences');
    for (let k = 0; k < 3; k++) {
      const n = await words(page).count();
      for (let i = 0; i < n; i++) await words(page).nth(i).click();
      if (k < 2) await page.getByRole('button', { name: 'Далі' }).click();
    }
    await page.getByRole('link', { name: '✏️ Вибрати інші речення' }).click();
    await expect(page).toHaveURL(/#\/reading\/pick\/sentences$/);
  });

  test('with too few learned letters, the sentences of NUSH stages 1–2, and that is said', async ({ page }) => {
    await page.goto('/#/reading/sentences');
    // too few letters: «Що читаємо» says «перші літери», and why inside it, not over the task
    await expect(page.locator('#screen-sentences .reading-source-value')).toHaveText('перші літери');
    await expect(page.locator('#screen-sentences .reading-source-why')).toHaveText('Вивчених літер поки замало, тому читаємо з А, О, У, И, І, М, Н, В, Л, С, К, П, Р, Т, Е.');
    await expect(page.locator('#sent-note')).toBeHidden();
  });

  test('with «Мої»: there are no own sentences — the learned letters are read, and where to add them is said', async ({ page }) => {
    await learn(page, STAGES_1_2);
    await page.addInitScript(() => localStorage.setItem('abetka-settings-v1', JSON.stringify({ readingLetters: 'own' })));
    await page.goto('/#/reading/sentences');
    await expect(page.locator('#sent-note')).toHaveText('Своїх речень для цієї вправи ще немає — додайте їх у розділі «Батькам» → Свої склади й слова. Поки читаємо з вивчених літер.');
    await expect(words(page).first()).toBeVisible();
  });

  test('«Читай з літерою»: sentences with it, and the tab keeps the letter', async ({ page }) => {
    await learn(page, STAGES_1_2);
    await page.goto('/#/reading/with/с');
    await page.locator('#screen-reading .reading-modes').getByRole('link', { name: 'Речення' }).click();
    await expect(page).toHaveURL(/#\/reading\/sentences\/with\/%D1%81$/);
    await expect(page.locator('#sent-note')).toHaveText('Читаємо з літерою С. ↩ До літери С');
    for (let k = 0; k < 3; k++) {
      expect((await sayOf(page)).join(' ')).toContain('с');
      const n = await words(page).count();
      for (let i = 0; i < n; i++) await words(page).nth(i).click();
      if (k < 2) await page.getByRole('button', { name: 'Далі' }).click();
    }
    // the letter has more sentences than a round: «Ще речення», and the end of the round leads back to the letter
    await expect(page.getByRole('button', { name: '🔁 Ще речення' })).toBeVisible();
    await page.getByRole('link', { name: '✔ Завершити' }).click();
    await expect(page).toHaveURL(/#\/letter\/%D0%A1/);
  });

  test('every reading screen has the six tabs', async ({ page }) => {
    await page.goto('/#/reading');
    for (const screen of ['reading', 'ladder', 'sylwords', 'pictures', 'sentences', 'dictation']) {
      await expect(page.locator(`#screen-${screen} .reading-modes .mode-name`)).toHaveText(['Склади', 'Драбинка', 'По складах', 'Картинки', 'Речення', 'Диктант']);
    }
  });
});
