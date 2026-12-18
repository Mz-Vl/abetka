import { expect, test } from './fixtures.js';
import { openSource, readFrom, sourceValue, spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const slots = (page) => page.locator('#dict-slots .dict-slot');
const bank = (page) => page.locator('#dict-bank .dict-magnet');
const hint = (page) => page.locator('#hint-text-dict');

/** The word the voice asked for last: «Склади слово: сова.» */
async function askedWord(page) {
  await expect.poll(() => spoken(page)).toMatch(/Склади слово: [а-щьюяєіїґ]+\./);
  const all = await page.evaluate(() => window.__spoken.filter((t) => t.startsWith('Склади слово:')));
  return all[all.length - 1].match(/Склади слово: ([а-щьюяєіїґ]+)\./)[1];
}

/** Taps the magnet with the letter that is still in the bank. */
const tap = (page, ch) => page.locator(`#dict-bank .dict-magnet[data-letter="${ch}"]:not(:disabled)`).first().click();

/** A letter of the bank that is not the next one of the word. */
async function wrongLetter(page, word, placed) {
  const letters = await bank(page).evaluateAll((els) => els.filter((b) => !b.disabled).map((b) => b.dataset.letter));
  return letters.find((ch) => ch !== [...word][placed]);
}

async function buildWord(page, word) {
  for (const ch of word) await tap(page, ch);
}

test.describe('Dictation with magnets', () => {
  test('the voice says a word; the magnets are its letters and four more, the places are empty', async ({ page }) => {
    await page.goto('/#/reading/dictation');
    await expect(page.locator('#heading-dictation')).toHaveText('Диктант');
    await expect(page).toHaveTitle(/Диктант/);
    const word = await askedWord(page);
    expect([...word].length).toBeGreaterThanOrEqual(3);
    expect([...word].length).toBeLessThanOrEqual(5);
    await expect(slots(page)).toHaveCount([...word].length);
    await expect(bank(page)).toHaveCount([...word].length + 4);
    const letters = await bank(page).evaluateAll((els) => els.map((b) => b.dataset.letter));
    for (const ch of word) letters.splice(letters.indexOf(ch), 1);
    expect(letters).toHaveLength(4);
    expect(letters.every((ch) => !word.includes(ch))).toBe(true);
    await expect(page.locator('#dict-count')).toHaveText('1 / 5');
    await expect(page.locator('#dict-pic')).not.toHaveAttribute('data-picture', '');
    await expect(page.locator('#dict-pic img, #dict-pic:not(:empty)').first()).toBeVisible();
    // vowels are red magnets, consonants blue
    for (const btn of await bank(page).all()) {
      const ch = await btn.getAttribute('data-letter');
      await expect(btn).toHaveClass('аоуеиіяюєї'.includes(ch) ? /m-red/ : /m-blue/);
    }
    // the big button says the word again
    await page.evaluate(() => { window.__spoken = []; });
    await page.getByRole('button', { name: 'Послухати слово' }).click();
    // (the blank one before it is the silent utterance that wakes speech up after the first touch)
    await expect.poll(() => spoken(page)).toMatch(new RegExp(`^(\\s*\\| )?${word}$`));
  });

  test('right magnets fly to their places in order; the word built: praise, the count, «Далі»', async ({ page }) => {
    await page.goto('/#/reading/dictation');
    const word = await askedWord(page);
    const before = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-reading-v1') || '{}').ladder || 0);
    await tap(page, [...word][0]);
    await expect(slots(page).first()).toHaveClass(/filled/);
    await expect(slots(page).first().locator('.magnet')).toHaveText([...word][0]);
    await expect(slots(page).first()).toHaveAttribute('aria-label', `Місце 1: ${[...word][0]}`);
    await expect(slots(page).nth(1)).toHaveAttribute('aria-label', 'Місце 2, порожнє');
    await expect(bank(page).locator('visible=true')).toHaveCount([...word].length + 3);
    await buildWord(page, [...word].slice(1));
    await expect(page.locator('#dict-slots')).toHaveClass(/done/);
    expect(await slots(page).locator('.magnet').allTextContents()).toEqual([...word]);
    await expect(hint(page)).toContainText(`«${word}»`);
    await expect(hint(page)).toContainText('Правильно');
    await expect(page.locator('#hint-dict')).toHaveClass(/success-banner/);
    await expect.poll(() => spoken(page)).toContain(`${word}. | Правильно!`);
    await expect(page.locator('#btn-next-dict')).toHaveClass(/ready/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-reading-v1')).ladder)).toBe(before + 1);
    // the rest of the magnets cannot be moved any more
    expect(await bank(page).evaluateAll((els) => els.every((b) => b.disabled))).toBe(true);

    await page.evaluate(() => { window.__spoken = []; });
    await page.getByRole('button', { name: 'Далі' }).click();
    await expect(page.locator('#dict-count')).toHaveText('2 / 5');
    const next = await askedWord(page);
    await expect(slots(page)).toHaveCount([...next].length);
    await expect(page.locator('#dict-slots .filled')).toHaveCount(0);
    await expect(page.locator('#btn-next-dict')).not.toHaveClass(/ready/);
  });

  test('a wrong magnet shakes and stays; the voice says the word by syllables; after two the right one lights up', async ({ page }) => {
    await page.goto('/#/reading/dictation');
    const word = await askedWord(page);
    await tap(page, [...word][0]);
    const wrong = await wrongLetter(page, word, 1);
    await page.evaluate(() => { window.__spoken = []; });
    await tap(page, wrong);
    const wrongBtn = page.locator(`#dict-bank .dict-magnet[data-letter="${wrong}"]:not(:disabled)`).first();
    await expect(wrongBtn).toHaveClass(/shake/);
    await expect(page.locator('#dict-slots .filled')).toHaveCount(1);
    await expect(hint(page)).toContainText(`Не «${wrong}». Послухай ще раз:`);
    await expect.poll(() => spoken(page)).toMatch(/^Послухай ще раз: .+\.$/);
    expect(await page.evaluate(() => window.__rates.at(-1))).toBe(0.75);
    await expect(page.locator('#dict-bank .hint')).toHaveCount(0);
    // a second wrong one for the same place: the right magnet lights up
    await tap(page, await wrongLetter(page, word, 1));
    const lit = page.locator('#dict-bank .dict-magnet.hint');
    await expect(lit).toHaveCount(1);
    await expect(lit).toHaveAttribute('data-letter', [...word][1]);
    await expect(hint(page)).toContainText('потрібний магніт світиться');
    // it is placed: the light goes out, and the count of wrong ones starts again for the next place
    await lit.click();
    await expect(page.locator('#dict-bank .hint')).toHaveCount(0);
    if ([...word].length > 2) {
      await tap(page, await wrongLetter(page, word, 2));
      await expect(page.locator('#dict-bank .hint')).toHaveCount(0);
    }
  });

  test('«Далі» before the word is built asks to build it first', async ({ page }) => {
    await page.goto('/#/reading/dictation');
    await askedWord(page);
    await page.getByRole('button', { name: 'Далі' }).click();
    await expect(hint(page)).toHaveText('Спершу склади слово з магнітів.');
    await expect(page.locator('#dict-count')).toHaveText('1 / 5');
  });

  test('five words make a round; then a new round of other words', async ({ page }) => {
    await page.goto('/#/reading/dictation');
    const words = [];
    for (let i = 0; i < 5; i++) {
      const word = await askedWord(page);
      words.push(word);
      await buildWord(page, word);
      if (i === 4) await expect(hint(page)).toContainText('Молодець — складено 5 слів');
      await page.evaluate(() => { window.__spoken = []; });
      // the round over: «Що далі?» in place of «Далі», and «Ще слова» is a new round
      if (i < 4) await page.getByRole('button', { name: 'Далі' }).click();
      else await page.getByRole('button', { name: '🔁 Ще слова' }).click();
    }
    expect(new Set(words).size).toBe(5);
    expect(words.map((w) => [...w].length)).toEqual([...words.map((w) => [...w].length)].sort((a, b) => a - b));
    await expect(page.locator('#dict-count')).toHaveText('1 / 5');
    expect(words).not.toContain(await askedWord(page));
  });

  test('keyboard: the magnets are buttons, and the focus moves on to the bank', async ({ page }) => {
    await page.goto('/#/reading/dictation');
    const word = await askedWord(page);
    const first = page.locator(`#dict-bank .dict-magnet[data-letter="${[...word][0]}"]`).first();
    await first.focus();
    await page.keyboard.press('Enter');
    await expect(slots(page).first()).toHaveClass(/filled/);
    expect(await page.evaluate(() => document.activeElement.matches('#dict-bank .dict-magnet:not(:disabled)'))).toBe(true);
  });

  test('a tab of every reading exercise; with one letter the words have the letter', async ({ page }) => {
    for (const route of ['#/reading', '#/reading/ladder', '#/reading/words', '#/reading/pictures', '#/reading/sentences', '#/reading/dictation']) {
      await page.goto(`/${route}`);
      const screen = page.locator('.screen:not([hidden])');
      await expect(screen.getByRole('link', { name: 'Диктант' })).toHaveAttribute('href', '#/reading/dictation');
    }
    await expect(page.locator('#screen-dictation .reading-mode[aria-current="page"]')).toHaveText(/Диктант/);
    await page.goto('/#/reading/dictation/with/%D0%BC');
    await expect(page.locator('#dict-note')).toContainText('Читаємо з літерою М');
    await expect(page.locator('#screen-dictation').getByRole('link', { name: 'Картинки' })).toHaveAttribute('href', '#/reading/pictures/with/%D0%BC');
    for (let i = 0; i < 3; i++) {
      const word = await askedWord(page);
      expect(word).toContain('м');
      await buildWord(page, word);
      await page.evaluate(() => { window.__spoken = []; });
      await page.getByRole('button', { name: 'Далі' }).click();
    }
  });

  test('«Мої»: every short own word (a picture or not) is in the round, which is topped up to five', async ({ page }) => {
    await page.goto('/#/own');
    await page.getByRole('textbox', { name: 'Слова' }).fill('лото 🎲\nкіт 🐱\nмалина 🍓\nліс');
    await page.getByRole('button', { name: 'Зберегти' }).click();
    await page.goto('/#/reading/dictation');
    await askedWord(page);
    await page.evaluate(() => { window.__spoken = []; });
    await readFrom(page, 'Мої слова');
    await expect(page.locator('#dict-note')).toHaveText('Твоїх слів для диктанту: 3, ще 2 — з вивчених літер.');
    await expect(page.locator('#dict-count')).toHaveText('1 / 5');
    const words = [];
    for (let i = 0; i < 5; i++) {
      const word = await askedWord(page);
      words.push(word);
      await buildWord(page, word);
      await page.evaluate(() => { window.__spoken = []; });
      if (i < 4) await page.getByRole('button', { name: 'Далі' }).click();
    }
    expect(new Set(words).size).toBe(5);
    expect(words).toEqual(expect.arrayContaining(['кіт', 'лото', 'ліс']));
    expect(words).not.toContain('малина');
  });

  test('«Мої» with only long own words: built from the learned letters, and the note says where to add short ones', async ({ page }) => {
    await page.goto('/#/own');
    await page.getByRole('textbox', { name: 'Слова' }).fill('малина 🍓\nкартопля 🥔');
    await page.getByRole('button', { name: 'Зберегти' }).click();
    await page.goto('/#/reading/dictation');
    await readFrom(page, 'Мої слова');
    await expect(page.locator('#dict-note')).toContainText('коротких слів (3–5 літер) ще немає — додай їх у «Що читаємо» → «✏️ Додати своє слово»');
    await expect(slots(page).first()).toBeVisible();
    expect(['малина', 'картопля']).not.toContain(await askedWord(page));
  });

  test('«✏️ Додати своє слово»: the word is added right here, saved to the own words and built first', async ({ page }) => {
    await page.goto('/#/reading/dictation');
    await askedWord(page);
    const own = page.locator('#btn-dict-own');
    await expect(page.locator('#dict-own-form')).toBeHidden();
    await openSource(page);
    await expect(own).toHaveText('✏️ Додати своє слово');
    await own.click();
    await expect(own).toHaveAttribute('aria-expanded', 'true');
    const field = page.getByRole('textbox', { name: 'Слово з 3–5 літер, можна з картинкою' });
    await expect(field).toBeFocused();
    // too long for the dictation: not added
    await field.fill('метелик');
    await field.press('Enter');
    await expect(page.locator('#dict-own-status')).toHaveText('Для диктанту — слова з 3–5 літер.');
    await field.fill('hello');
    await field.press('Enter');
    await expect(page.locator('#dict-own-status')).toContainText('лише українські літери');
    await page.evaluate(() => { window.__spoken = []; });
    // five letters: built first though the round goes shorter words first
    await field.fill('мавпа 🐒');
    await field.press('Enter');
    await expect(page.locator('#dict-own-status')).toHaveText('Додано «мавпа» — складаємо його першим.');
    await expect(field).toHaveValue('');
    expect(await askedWord(page)).toBe('мавпа');
    await expect(page.locator('#dict-pic')).toHaveAttribute('data-picture', '🐒');
    await expect(sourceValue(page)).toHaveText('мої слова');
    await expect(page.locator('#dict-note')).toHaveText('Твоїх слів для диктанту: 1, ще 4 — з вивчених літер.');
    // the same list as in «Свої склади й слова»
    await page.goto('/#/own');
    await expect(page.getByRole('textbox', { name: 'Слова' })).toHaveValue('мавпа 🐒');
    // back at the dictation «Що читаємо» is closed; opened, the field is still there; the button closes it
    await page.goto('/#/reading/dictation');
    await expect(page.locator('#dict-own-form')).toBeHidden();
    await openSource(page);
    await expect(page.locator('#dict-own-form')).toBeVisible();
    await own.click();
    await expect(page.locator('#dict-own-form')).toBeHidden();
    await expect(own).toHaveAttribute('aria-expanded', 'false');
  });

  test('«Писані»: the magnets show copybook letters, the placed ones too, and the choice is kept', async ({ page }) => {
    await page.goto('/#/reading/dictation');
    const word = await askedWord(page);
    await expect(bank(page).first()).toHaveText(/[а-щьюяєіїґ]/);
    await tap(page, [...word][0]);
    await page.getByRole('button', { name: 'Писані' }).click();
    await expect(page.getByRole('button', { name: 'Писані' })).toHaveAttribute('aria-pressed', 'true');
    // every magnet is a drawn letter now, with its name kept for the screen reader
    for (const m of await bank(page).all()) {
      await expect(m.locator('svg.dict-script path').first()).toBeAttached();
      await expect(m).toHaveText('');
    }
    await expect(bank(page).first()).toHaveAttribute('aria-label', /^Літера [а-щьюяєіїґ]$/);
    await expect(slots(page).first().locator('svg.dict-script')).toBeAttached();
    await expect(slots(page).first()).toHaveAttribute('aria-label', `Місце 1: ${[...word][0]}`);
    // a magnet placed now is a script letter in its place too
    await tap(page, [...word][1]);
    await expect(slots(page).nth(1).locator('svg.dict-script')).toBeAttached();
    await expect(slots(page).nth(1)).toHaveText('');
    // the word goes on as before
    for (const ch of [...word].slice(2)) await tap(page, ch);
    await expect(hint(page)).toContainText('Правильно');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Писані' })).toHaveAttribute('aria-pressed', 'true');
    await expect(bank(page).first().locator('svg.dict-script')).toBeAttached();
    await page.getByRole('button', { name: 'Друковані' }).click();
    await expect(bank(page).first().locator('svg')).toHaveCount(0);
    await expect(bank(page).first()).toHaveText(/^[а-щьюяєіїґ]$/);
  });
});
