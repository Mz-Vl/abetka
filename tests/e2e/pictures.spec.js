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

/** М, А, Л, И, О make exactly three words: мама, лама, мило. */
const THREE_WORDS = ['М', 'А', 'Л', 'И', 'О'];
const PICTURES = { мама: '👩', лама: '🦙', мило: '🧼' };

const hint = (page) => page.locator('#hint-text-pic');
const options = (page) => page.locator('#pic-options .pic-option');
const shownWord = (page) => page.locator('#pic-word').textContent();
const right = (page, word) => page.locator(`#pic-options .pic-option[data-word="${word}"]`);
const wrong = (page, word) => page.locator(`#pic-options .pic-option:not([data-word="${word}"])`);

test.describe('reading: find the picture', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('opens from the reading tabs; three pictures, one of them the word; the voice does not say the word', async ({ page }) => {
    await page.goto('/#/reading/words');
    await page.getByRole('link', { name: 'Картинки' }).click();
    await expect(page).toHaveURL(/#\/reading\/pictures$/);
    await expect(page.getByRole('heading', { name: 'Знайди картинку' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Картинки' })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('[data-nav="reading"]')).toHaveAttribute('aria-current', 'page');
    // too few letters: «Що читаємо» says «перші літери», and why inside it, not over the task
    await expect(page.locator('#screen-pictures .reading-source-value')).toHaveText('перші літери');
    await expect(page.locator('#screen-pictures .reading-source-why'))
      .toHaveText('Вивчених літер поки замало, тому читаємо з А, О, У, И, І, М, Н, В, Л, С, К, П, Р, Т, Е.');
    await expect(page.locator('#pic-note')).toBeHidden();
    await expect(page.locator('#pic-count')).toHaveText('1 / 5');
    await expect(options(page)).toHaveCount(3);
    const word = await shownWord(page);
    await expect(right(page, word)).toHaveCount(1);
    await expect(page.locator('#pic-word')).toHaveAttribute('aria-label', `Слово: ${word}`);
    // the pictures are not named: their names would read the word for the child
    const pictures = page.getByRole('group', { name: 'Картинки' }).getByRole('button');
    await expect(pictures).toHaveCount(3);
    for (let i = 0; i < 3; i++) await expect(pictures.nth(i)).toHaveAttribute('data-picture', /./u);
    for (let i = 0; i < 3; i++) await expect(options(page).nth(i)).toHaveAccessibleName(`Картинка ${i + 1}`);
    await expect(hint(page)).toHaveText('Прочитай слово сам і натисни на його картинку.');
    await expect.poll(() => spoken(page)).toContain('Прочитай і знайди картинку.');
    await page.locator('#btn-speak-pic').click();
    await expect.poll(() => page.evaluate(() => window.__spoken.filter((s) => s === 'Прочитай і знайди картинку.').length)).toBe(2);
    expect(await spoken(page)).not.toContain(word);
  });

  test('a wrong picture is put aside and the word is shown by syllables, never said; the right one says it', async ({ page }) => {
    await learn(page, THREE_WORDS);
    await page.goto('/#/reading/pictures');
    await expect(page.locator('#pic-note')).toBeHidden();
    await expect(page.locator('#pic-count')).toHaveText('1 / 3');
    const word = await shownWord(page);
    expect(Object.keys(PICTURES)).toContain(word);
    await expect(right(page, word)).toHaveAttribute('data-picture', PICTURES[word]);
    const [first, second] = word === 'мило' ? ['ми', 'ло'] : [word.slice(0, 2), word.slice(2)];

    const miss = wrong(page, word).first();
    await miss.click();
    await expect(miss).toBeDisabled();
    await expect(miss).toHaveClass(/wrong/);
    await expect(page.locator('#pic-word .pic-syl')).toHaveText([first, second]);
    await expect(page.locator('#pic-word')).toHaveAttribute('aria-label', `Слово: ${first} - ${second}`);
    await expect(hint(page)).toHaveText(`Ні, не ця. Прочитай ще раз, по складах: «${first}-${second}».`);
    await expect.poll(() => spoken(page)).toContain('Прочитай ще раз.');
    // «Далі» does not skip the word
    await page.getByRole('button', { name: 'Далі' }).click();
    await expect(hint(page)).toHaveText('Спершу прочитай слово і знайди його картинку.');
    await expect(page.locator('#pic-count')).toHaveText('1 / 3');
    expect(await spoken(page)).not.toContain(word);

    await right(page, word).click();
    await expect(hint(page)).toHaveText(`«${word}» ${PICTURES[word]} Правильно ⭐`);
    await expect(page.locator('#hint-pic')).toHaveClass(/success-banner/);
    await expect(right(page, word)).toHaveClass(/right/);
    await expect(right(page, word)).toHaveAccessibleName(`${PICTURES[word]} — ${word}, правильно`);
    await expect(page.locator('#pic-word')).toHaveText(word);
    await expect(page.locator('#pic-word .pic-syl')).toHaveCount(1);
    for (const other of await wrong(page, word).all()) await expect(other).toBeDisabled();
    await expect.poll(() => page.evaluate(() => window.__spoken.at(-1))).toBe(word);
    // the found picture says the word again
    await right(page, word).click();
    await expect.poll(() => page.evaluate((w) => window.__spoken.filter((s) => s === w).length, word)).toBe(2);
    await expect(page.locator('#btn-next-pic')).toHaveClass(/ready/);
    await expect(await statsRow(page, 'Читання', 'Слова')).toHaveText('1 слово');
  });

  test('a round of three words ends with praise, then a new round starts', async ({ page }) => {
    await learn(page, THREE_WORDS);
    await page.goto('/#/reading/pictures');
    const read = [];
    for (let i = 1; i <= 3; i++) {
      await expect(page.locator('#pic-count')).toHaveText(`${i} / 3`);
      const word = await shownWord(page);
      read.push(word);
      await right(page, word).click();
      if (i < 3) await page.getByRole('button', { name: 'Далі' }).click();
    }
    expect(read.sort()).toEqual(['лама', 'мама', 'мило']);
    await expect(hint(page)).toHaveText(/^«(мама|лама|мило)» .+ Молодець — прочитано 3 слова ⭐$/u);
    await expect.poll(() => page.evaluate(() => window.__spoken.at(-1))).toBe('Молодець!');
    await page.getByRole('button', { name: '🔁 Ще слова' }).click();
    await expect(page.locator('#pic-count')).toHaveText('1 / 3');
    await expect(hint(page)).toHaveText('Прочитай слово сам і натисни на його картинку.');
    await expect(await statsRow(page, 'Читання', 'Слова')).toHaveText('3 слова');
  });

  test('works with the keyboard: after a miss the focus goes to a picture still left', async ({ page }) => {
    await learn(page, THREE_WORDS);
    await page.goto('/#/reading/pictures');
    const word = await shownWord(page);
    const miss = wrong(page, word).first();
    await miss.focus();
    await page.keyboard.press('Enter');
    await expect(miss).toBeDisabled();
    const focused = page.locator('#pic-options .pic-option:focus');
    await expect(focused).toHaveCount(1);
    await expect(focused).toBeEnabled();
  });

  test('a touch on a wrong picture singles out no other picture (no focus ring on the answer)', async ({ page }) => {
    await learn(page, THREE_WORDS);
    await page.goto('/#/reading/pictures');
    const word = await shownWord(page);
    // a finger's tap leaves no focus behind (as on iPhone)
    await page.evaluate((w) => document.querySelector(`#pic-options .pic-option:not([data-word="${w}"])`).click(), word);
    await expect(wrong(page, word).first()).toBeDisabled();
    expect(await page.evaluate(() => document.activeElement.classList.contains('pic-option'))).toBe(false);
  });

  test('on a small phone the six reading tabs fit in two rows of three (one row from 375 px), and «Далі» is seen above the tab bar', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 520 });
    await learn(page, THREE_WORDS);
    await page.goto('/#/reading/pictures');
    const tabs = page.locator('#screen-pictures .reading-modes .reading-mode');
    await expect(tabs).toHaveCount(6);
    const boxes = await tabs.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ top: Math.round(r.top), left: r.left, right: r.right })));
    expect(boxes[0].top).toBe(boxes[1].top);
    expect(boxes[1].top).toBe(boxes[2].top);
    expect(boxes[3].top).toBe(boxes[4].top);
    expect(boxes[4].top).toBe(boxes[5].top);
    expect(boxes[3].top).toBeGreaterThan(boxes[0].top);
    for (const b of boxes) {
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.right).toBeLessThanOrEqual(320);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    // each tab's text fits inside it
    expect(await tabs.evaluateAll((els) => els.every((e) => e.scrollWidth <= e.clientWidth))).toBe(true);

    const word = await shownWord(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    // a finger taps the picture; a test click would scroll by itself
    await page.evaluate((w) => document.querySelector(`#pic-options .pic-option[data-word="${w}"]`).click(), word);
    await expect.poll(() => page.evaluate(() => {
      const tab = document.querySelector('.tab-bar')?.offsetHeight || 0;
      return document.getElementById('btn-next-pic').getBoundingClientRect().bottom <= window.innerHeight - tab;
    })).toBe(true);
  });

  test('words do not come back until all have been shown, also after the page is opened again', async ({ page }) => {
    const seen = () => page.evaluate(() => JSON.parse(localStorage.getItem('abetka-reading-seen-v1') || '{}').pictures || []);
    await page.goto('/#/reading/pictures');
    const first = await seen();
    expect(first).toHaveLength(5);
    expect(first).toContain(await shownWord(page));
    // only what is shown counts: the other reading exercises have not made a round
    expect(Object.keys(await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-reading-seen-v1'))))).toEqual(['pictures']);
    // opened again later: a new round, of other words
    await page.reload();
    await expect(page.locator('#pic-count')).toHaveText('1 / 5');
    const both = await seen();
    expect(both).toHaveLength(10);
    expect(new Set(both).size).toBe(10);
    expect(both.slice(0, 5)).toEqual(first);
    const word = await shownWord(page);
    expect(both.slice(5)).toContain(word);
    expect(first).not.toContain(word);
  });

  test('«Усі» is shared with the other reading exercises', async ({ page }) => {
    await page.goto('/#/reading/pictures');
    await readFrom(page, 'Усі літери');
    await expect(page.locator('#pic-note')).toBeHidden();
    await page.getByRole('link', { name: 'Склади' }).click();
    await expect(sourceValue(page)).toHaveText('усі літери');
  });
});
