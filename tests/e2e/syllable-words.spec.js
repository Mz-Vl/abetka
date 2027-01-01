import { expect, test } from './fixtures.js';
import { readFrom, sourceValue, spoken, stubSpeech, statsRow } from './helpers.js';

/** Letters the child has started: the words come from them. */
async function learn(page, letters) {
  await page.addInitScript((list) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const data = Object.fromEntries(list.map((ch) => [ch, { upper: 3, lower: 0, game: [] }]));
    localStorage.setItem('abetka-progress-v1', JSON.stringify(data));
  }, letters);
}

/** М, А, Л, П make exactly three words of two syllables and more: мама, лама, лампа. */
const THREE_WORDS = ['М', 'А', 'Л', 'П'];
const PICTURES = { мама: '👩', лама: '🦙', лампа: '💡' };

const hint = (page) => page.locator('#hint-text-sw');
const syllables = (page) => page.locator('#sw-word .sw-syl');
const lastSaid = (page) => page.evaluate(() => window.__spoken.at(-1));
const shownWord = async (page) => (await syllables(page).allTextContents()).join('');

/** Reads the current word: each syllable in turn, then the whole word. */
async function readWord(page) {
  const n = await syllables(page).count();
  for (let i = 0; i < n; i++) await syllables(page).nth(i).click();
  const word = await shownWord(page);
  await page.getByRole('button', { name: '🔊 Перевір себе' }).click();
  return word;
}

test.describe('reading: a word by syllables', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('opens from the reading tabs; without enough learned letters reads with NUSH stages 1–2', async ({ page }) => {
    await page.goto('/#/reading/ladder');
    await page.getByRole('link', { name: 'По складах' }).click();
    await expect(page).toHaveURL(/#\/reading\/words$/);
    await expect(page.getByRole('heading', { name: 'Слово по складах' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'По складах' })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('[data-nav="reading"]')).toHaveAttribute('aria-current', 'page');
    // too few letters: «Що читаємо» says «перші літери», and why inside it, not over the task
    await expect(page.locator('#screen-sylwords .reading-source-value')).toHaveText('перші літери');
    await expect(page.locator('#screen-sylwords .reading-source-why'))
      .toHaveText('Вивчених літер поки замало, тому читаємо з А, О, У, И, І, М, Н, В, Л, С, К, П, Р, Т, Е.');
    await expect(page.locator('#sw-note')).toBeHidden();
    await expect(page.locator('#sw-count')).toHaveText('1 / 3');
    expect(await syllables(page).count()).toBeGreaterThanOrEqual(2);
    await expect(syllables(page).first()).toHaveClass(/active/);
    await expect(syllables(page).nth(1)).toHaveClass(/waiting/);
    await expect(page.locator('#sw-whole')).toBeHidden();
    await expect(hint(page)).toHaveText('Читай по складах: натисни на склад, коли прочитаєш, — перевір себе 🔊');
    await expect.poll(() => spoken(page)).toContain('Читай по складах.');
  });

  test('syllables are read in order and checked one by one; then the whole word, and its picture', async ({ page }) => {
    await learn(page, THREE_WORDS);
    await page.goto('/#/reading/words');
    await expect(page.locator('#sw-note')).toBeHidden();
    const [first, second] = await syllables(page).allTextContents();
    const word = first + second;
    expect(Object.keys(PICTURES)).toContain(word);
    await expect(page.locator('#sw-word')).toHaveAttribute('aria-label', `Слово по складах: ${first} - ${second}`);

    // «Далі» or the second syllable first: not yet
    await page.getByRole('button', { name: 'Далі' }).click();
    await expect(hint(page)).toHaveText('Спершу прочитай слово по складах, а потім цілим.');
    await syllables(page).nth(1).click();
    await expect(hint(page)).toHaveText(`Читай по черзі: спершу «${first}».`);
    await expect.poll(() => lastSaid(page)).toBe(`Спершу ${first}.`);
    await expect(syllables(page).nth(1)).toHaveClass(/waiting/);

    await syllables(page).first().click();
    await expect.poll(() => lastSaid(page)).toBe(first);
    await expect(syllables(page).first()).toHaveClass(/read/);
    await expect(syllables(page).nth(1)).toHaveClass(/active/);
    await expect(hint(page)).toHaveText(`«${first}» ✓ Далі — «${second}».`);
    await expect(page.locator('#sw-whole')).toBeHidden();

    await syllables(page).nth(1).click();
    await expect.poll(() => lastSaid(page)).toBe(second);
    // now the whole word, at once
    await expect(page.locator('#sw-whole')).toBeVisible();
    await expect(page.locator('#sw-whole-word')).toHaveText(word);
    await expect(hint(page)).toHaveText('А тепер прочитай слово цілим — разом, без зупинок. Тоді натисни «🔊 Перевір себе».');
    await expect(page.locator('#sw-picture')).toBeHidden();

    await page.getByRole('button', { name: '🔊 Перевір себе' }).click();
    await expect.poll(() => lastSaid(page)).toBe(word);
    await expect(page.locator('#sw-picture')).toHaveAttribute('data-picture', PICTURES[word]);
    await expect(hint(page)).toHaveText(`«${word}» ${PICTURES[word]} Правильно ⭐`);
    await expect(page.getByRole('button', { name: 'Далі' })).toBeInViewport();

    // a syllable read before can be heard again; nothing goes back
    await syllables(page).first().click();
    await expect.poll(() => lastSaid(page)).toBe(first);
    await expect(syllables(page).nth(1)).toHaveClass(/read/);
    await expect(page.locator('#sw-whole')).toBeVisible();

    await page.getByRole('button', { name: 'Далі' }).click();
    await expect(page.locator('#sw-count')).toHaveText('2 / 3');
    await expect(page.locator('#sw-whole')).toBeHidden();
    await expect(syllables(page).first()).toHaveClass(/active/);
    await expect(await statsRow(page, 'Читання', 'Слова')).toHaveText('1 слово');
  });

  test('a round of three words ends with praise; the voice says syllables and words, never a single sound', async ({ page }) => {
    await learn(page, THREE_WORDS);
    await page.goto('/#/reading/words');
    const read = [];
    for (let i = 1; i <= 3; i++) {
      await expect(page.locator('#sw-count')).toHaveText(`${i} / 3`);
      read.push(await readWord(page));
      if (i < 3) await page.getByRole('button', { name: 'Далі' }).click();
    }
    expect(read.sort()).toEqual(['лама', 'лампа', 'мама']);
    await expect(hint(page)).toHaveText(/^«(мама|лама|лампа)» .+ Молодець — прочитано 3 слова ⭐$/u);
    await expect.poll(() => lastSaid(page)).toBe('Молодець!');
    const all = await page.evaluate(() => window.__spoken);
    for (const said of all) expect(said).not.toMatch(/^[а-яіїєґ]\.?$/u);
    expect(all.filter((s) => s === 'Читай по складах.')).toHaveLength(1);
    await page.getByRole('button', { name: '🔁 Ще слова' }).click();
    await expect(page.locator('#sw-count')).toHaveText('1 / 3');
  });

  test('a plain word («мало») is read like the others, with no picture after it', async ({ page }) => {
    // М, А, Л, О: мама, лама — and «мало», a word with nothing to draw, last (the same length, after them)
    await learn(page, ['М', 'А', 'Л', 'О']);
    await page.goto('/#/reading/words');
    const read = [];
    for (let i = 1; i <= 3; i++) {
      read.push(await readWord(page));
      if (i < 3) await page.getByRole('button', { name: 'Далі' }).click();
    }
    expect(read).toEqual(['мама', 'лама', 'мало']);
    await expect(page.locator('#sw-word')).toHaveAttribute('aria-label', 'Слово по складах: ма - ло');
    await expect(page.locator('#sw-picture')).toBeHidden();
    await expect(hint(page)).toHaveText('«мало» Молодець — прочитано 3 слова ⭐');
    await expect.poll(() => lastSaid(page)).toBe('Молодець!');
  });

  test('works with the keyboard: focus goes to the next syllable, then to «Перевір себе»', async ({ page }) => {
    await learn(page, THREE_WORDS);
    await page.goto('/#/reading/words');
    await syllables(page).first().focus();
    await page.keyboard.press('Enter');
    await expect(syllables(page).nth(1)).toBeFocused();
    await expect(syllables(page).first()).toHaveAccessibleName(/прочитано$/);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: '🔊 Перевір себе' })).toBeFocused();
  });

  test('on a small phone the page follows the word: «Перевір себе», then «Далі» are seen above the tab bar', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 520 });
    await learn(page, THREE_WORDS);
    await page.goto('/#/reading/words');
    const aboveTabBar = (selector) => page.evaluate((sel) => {
      const tab = document.querySelector('.tab-bar')?.offsetHeight || 0;
      return document.querySelector(sel).getBoundingClientRect().bottom <= window.innerHeight - tab;
    }, selector);
    // the page at the top: the word is seen, what comes after it is not
    await expect(syllables(page).first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    // a finger taps where the syllables are; a test click would scroll to them by itself
    await page.evaluate(() => document.querySelectorAll('#sw-word .sw-syl').forEach((b) => b.click()));
    await expect.poll(() => aboveTabBar('#btn-sw-check')).toBe(true);
    await page.evaluate(() => document.getElementById('btn-sw-check').click());
    await expect.poll(() => aboveTabBar('#btn-next-sw')).toBe(true);
  });

  test('«Усі» is shared with the other reading exercises', async ({ page }) => {
    await page.goto('/#/reading/words');
    await readFrom(page, 'Усі літери');
    await expect(page.locator('#sw-note')).toBeHidden();
    await page.getByRole('link', { name: 'Драбинка' }).click();
    await expect(sourceValue(page)).toHaveText('усі літери');
  });
});
