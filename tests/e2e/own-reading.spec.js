import { expect, test } from './fixtures.js';
import { readFrom, sourceValue, stubSpeech } from './helpers.js';

/** The parent's own lists, stored as «Свої склади й слова» (#/own) stores them. */
async function own(page, value) {
  await page.addInitScript((v) => {
    if (sessionStorage.getItem('own-seeded')) return;
    sessionStorage.setItem('own-seeded', '1');
    localStorage.setItem('abetka-reading-own-v1', typeof v === 'string' ? v : JSON.stringify(v));
    localStorage.setItem('abetka-settings-v1', JSON.stringify({ readingLetters: 'own' }));
  }, value);
}

test.describe('reading: own syllables and words («Мої»)', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('«Свої склади й слова» save what is right and say what was not taken, and why', async ({ page }) => {
    await page.goto('/#/own');
    await page.getByRole('textbox', { name: 'Склади' }).fill('ла, ЛО лу; ал, лак, ль');
    await page.getByRole('textbox', { name: 'Слова' }).fill('лампа 💡\nлото\nкіт cat');
    await page.getByRole('button', { name: 'Зберегти' }).click();
    const status = page.locator('#own-status');
    await expect(status.locator('.own-ok')).toHaveText('Збережено: 5 складів, 2 слова, 0 речень. У вправах читання оберіть «Мої».');
    await expect(status.getByRole('listitem')).toHaveText([
      '«ль» — літер й, ь і апострофа в складах ще немає',
      '«кіт cat» — після слова — лише картинка-емодзі',
    ]);
    // opened again: the saved lists, tidied
    await page.goto('/#/');
    await page.goto('/#/own');
    await expect(page.getByRole('textbox', { name: 'Склади' })).toHaveValue('ла, ло, лу, ал, лак');
    await expect(page.getByRole('textbox', { name: 'Слова' })).toHaveValue('лампа 💡\nлото');
    await expect(page.locator('#own-status')).toBeHidden();
  });

  test('«Мої» reads only the own syllables, and the choice is kept for the other exercises', async ({ page }) => {
    await page.goto('/#/own');
    await page.getByRole('textbox', { name: 'Склади' }).fill('ла, ал, лак');
    await page.getByRole('button', { name: 'Зберегти' }).click();
    await page.goto('/#/reading');
    await readFrom(page, 'Мої склади');
    await expect(page.getByRole('button', { name: 'Мої склади', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(sourceValue(page)).toHaveText('мої склади');
    await expect(page.locator('#blend-note')).toBeHidden();
    const seen = new Set();
    for (let i = 0; i < 5; i++) {
      seen.add((await page.locator('#blend-syl').getAttribute('aria-label')).replace('Склад ', ''));
      await page.locator('#blend-track').focus();
      await page.keyboard.press('End');
      if (i < 4) await page.getByRole('button', { name: 'Далі' }).click();
    }
    expect([...seen].sort()).toEqual(['ал', 'ла', 'лак']);
    // no own words: the ladder reads the learned letters and says where to add words
    await page.getByRole('link', { name: 'Драбинка' }).click();
    await expect(sourceValue(page)).toHaveText('мої слова');
    const note = page.locator('#ladder-note');
    await expect(note).toHaveText('Своїх слів для цієї вправи ще немає — додайте їх у розділі «Батькам» → Свої склади й слова. Поки читаємо з А, О, У, И, І, М, Н, В, Л, С, К, П, Р, Т, Е.');
    await note.getByRole('link', { name: 'Свої склади й слова' }).click();
    await expect(page).toHaveURL(/#\/own$/);
    await expect(page).toHaveTitle('Свої склади й слова · Батькам · Першачок');
    await expect(page.locator('[data-nav="parents"]')).toHaveAttribute('aria-current', 'page');
  });

  test('own words: the ladder, by syllables and the pictures each take theirs', async ({ page }) => {
    await own(page, { syllables: [], words: [{ word: 'лампа', picture: '💡' }, { word: 'лото', picture: '' }, { word: 'кіт', picture: '🐱' }] });
    await page.goto('/#/reading/pictures');
    await expect(page.locator('#pic-note')).toBeHidden();
    await expect(page.locator('#pic-count')).toHaveText('1 / 2');
    const words = [];
    for (let i = 0; i < 2; i++) {
      const word = await page.locator('#pic-word').textContent();
      words.push(word);
      await page.locator(`#pic-options .pic-option[data-word="${word}"]`).click();
      if (i < 1) await page.getByRole('button', { name: 'Далі' }).click();
    }
    expect(words.sort()).toEqual(['кіт', 'лампа']);

    await page.getByRole('link', { name: 'По складах' }).click();
    await expect(page.locator('#sw-count')).toHaveText('1 / 2');
    const sw = (await page.locator('#sw-word .sw-syl').allTextContents()).join('');
    expect(['лампа', 'лото']).toContain(sw);

    await page.getByRole('link', { name: 'Драбинка' }).click();
    await expect(page.locator('#ladder-count')).toHaveText('1 / 3');
    await expect(page.locator('#ladder-note')).toBeHidden();
    // climb the ladder: the top rung is an own word
    const climb = async () => {
      const rungs = page.locator('#ladder-rungs .ladder-word');
      for (let n = 1; n < 12; n++) {
        await rungs.last().click();
        if ((await rungs.count()) === n) break;
      }
      return rungs.last().textContent();
    };
    expect(['кіт', 'лото', 'лампа']).toContain(await climb());

    // other own words: the exercises take them at once
    await page.goto('/#/own');
    await page.getByRole('textbox', { name: 'Слова' }).fill('мило 🧼');
    await page.getByRole('button', { name: 'Зберегти' }).click();
    await page.getByRole('link', { name: 'Літери' }).first().click();
    await page.goto('/#/reading/ladder');
    await expect(page.locator('#ladder-count')).toHaveText('1 / 1');
    expect(await climb()).toBe('мило');
  });

  test('a stored value that is broken or hand-edited is checked again: the exercises still open', async ({ page }) => {
    await own(page, '{"syllables": ["ма", "ль", 5], "words": [{"word": "Кіт", "picture": "🐱"}, {"word": "cat"}, null]}');
    await page.goto('/#/reading');
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад ма');
    await page.goto('/#/reading/pictures');
    await expect(page.locator('#pic-word')).toHaveText('кіт');
    await page.goto('/#/own');
    await expect(page.getByRole('textbox', { name: 'Склади' })).toHaveValue('ма');
    await expect(page.getByRole('textbox', { name: 'Слова' })).toHaveValue('кіт 🐱');
  });

  test('not JSON at all: as if nothing was saved', async ({ page }) => {
    await own(page, 'not json');
    await page.goto('/#/reading');
    await expect(page.locator('#blend-note')).toContainText('Своїх складів для цієї вправи ще немає');
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', /^Склад /);
  });
});
