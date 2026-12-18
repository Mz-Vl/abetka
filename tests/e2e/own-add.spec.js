import { expect, test } from './fixtures.js';
import { openSource, sourceValue, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const STAGES_1_2 = ['А', 'О', 'У', 'И', 'І', 'М', 'Н', 'В', 'Л', 'С', 'К', 'П', 'Р', 'Т', 'Е'];

/** Seeds this browser once: learned letters and, if given, the own lists. */
async function seed(page, { own = null } = {}) {
  await page.addInitScript(({ learned, own }) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('abetka-progress-v1', JSON.stringify(Object.fromEntries(learned.map((ch) => [ch, { upper: 3, lower: 0, game: [] }]))));
    if (own) localStorage.setItem('abetka-reading-own-v1', JSON.stringify(own));
  }, { learned: STAGES_1_2, own });
}

const ownLists = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('abetka-reading-own-v1') || '{}'));

/** «✏️ Додати своє» opened in «Що читаємо» of an exercise, the text typed in and added. */
async function addOwn(page, id, text) {
  await openSource(page);
  if (await page.locator(`#${id}-own-form`).isHidden()) await page.locator(`#btn-${id}-own`).click();
  await page.locator(`#${id}-own-input`).fill(text);
  await page.locator(`#${id}-own-input`).press('Enter');
}

test.describe('«✏️ Додати своє» in «Що читаємо»: add your own right there', () => {
  test('«Склади»: a syllable is added, «Мої» is on and the syllable is read first; a wrong one is not saved', async ({ page }) => {
    await seed(page);
    await page.goto('/#/reading');
    const btn = page.locator('#btn-blend-own');
    // it is in «Що читаємо», not on the card
    await expect(btn).toBeHidden();
    await openSource(page);
    await expect(btn).toHaveText('✏️ Додати своє');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByLabel('Свій склад: 2–4 літери, одна голосна')).toBeFocused();
    await expect(page.locator('#blend-own-pick')).toHaveAttribute('href', '#/reading/pick');

    await addOwn(page, 'blend', 'мама');
    await expect(page.locator('#blend-own-status')).toHaveText('«мама»: у складі має бути одна голосна (або так, як «ама»).');
    await expect(page.locator('#blend-own-input')).toHaveValue('мама');
    expect((await ownLists(page)).syllables || []).toEqual([]);

    await addOwn(page, 'blend', 'Сом');
    await expect(page.locator('#blend-own-status')).toHaveText('Додано «сом» — читаємо першим.');
    await expect(page.locator('#blend-own-input')).toHaveValue('');
    await expect(page.locator('#screen-reading [data-reading-letters="own"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(sourceValue(page)).toHaveText('мої склади');
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад сом');
    // the only own syllable: a round of it
    await expect(page.locator('#blend-count')).toHaveText('1 / 5');
    expect((await ownLists(page)).syllables).toEqual(['сом']);

    // the field closes with a second tap, and its message goes
    await btn.click();
    await expect(page.locator('#blend-own-form')).toBeHidden();
    await btn.click();
    await expect(page.locator('#blend-own-status')).toBeHidden();
  });

  test('a syllable already there is read first, not added twice; the round keeps the other own ones', async ({ page }) => {
    await seed(page, { own: { syllables: ['ма', 'ла', 'са'], words: [], sentences: [] } });
    await page.goto('/#/reading');
    await addOwn(page, 'blend', 'са');
    await expect(page.locator('#blend-own-status')).toHaveText('«са» уже є у твоїх — читаємо першим.');
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад са');
    // a round of the own ones: «са» first, the others after it
    const strip = page.locator('#blend-round li');
    await expect(strip.first()).toContainText('са');
    await expect(page.locator('#blend-round')).toContainText('ма');
    await expect(page.locator('#blend-round')).toContainText('ла');
    expect((await ownLists(page)).syllables).toEqual(['ма', 'ла', 'са']);
  });

  test('«По складах»: a word of one syllable does not fit; a longer one comes with its picture', async ({ page }) => {
    await seed(page);
    await page.goto('/#/reading/words');
    await addOwn(page, 'sw', 'кіт');
    await expect(page.locator('#sw-own-status')).toHaveText('«кіт»: для «По складах» — слово з двох складів і більше.');
    expect((await ownLists(page)).words || []).toEqual([]);
    await addOwn(page, 'sw', 'мишка 🐭');
    await expect(page.locator('#sw-own-status')).toHaveText('Додано «мишка» — читаємо першим.');
    await expect(page.locator('#sw-word')).toHaveAttribute('aria-label', 'Слово по складах: ми - шка');
    expect((await ownLists(page)).words).toEqual([{ word: 'мишка', picture: '🐭' }]);
  });

  test('«Картинки»: a word needs a picture — a built-in one gets its own; the ladder takes any word', async ({ page }) => {
    await seed(page);
    await page.goto('/#/reading/pictures');
    await addOwn(page, 'pic', 'мушка');
    await expect(page.locator('#pic-own-status')).toHaveText('«мушка»: для «Картинок» — слово з картинкою-емодзі, як «кіт 🐱».');
    await addOwn(page, 'pic', 'кіт');
    await expect(page.locator('#pic-own-status')).toHaveText('Додано «кіт» — читаємо першим.');
    await expect(page.locator('#pic-word')).toHaveAttribute('aria-label', 'Слово: кіт');
    expect((await ownLists(page)).words).toEqual([{ word: 'кіт', picture: '🐱' }]);

    await page.goto('/#/reading/ladder');
    await addOwn(page, 'ladder', 'мушка');
    await expect(page.locator('#ladder-own-status')).toHaveText('Додано «мушка» — читаємо першим.');
    await expect(page.locator('#ladder-count')).toHaveText('1 / 2');
    // «мушка» before the shorter «кіт»: its first rung is «м»
    await expect(page.locator('#ladder-rungs li').first()).toHaveText(/^м/u);
  });

  test('«Речення»: a sentence is put right and read first', async ({ page }) => {
    await seed(page);
    await page.goto('/#/reading/sentences');
    await addOwn(page, 'sent', 'мама миє раму 🪟');
    await expect(page.locator('#sent-own-status')).toHaveText('Додано «Мама миє раму.» — читаємо першим.');
    await expect(page.locator('#sent-words .sent-word')).toHaveText(['Мама', 'миє', 'раму.']);
    expect((await ownLists(page)).sentences).toEqual([{ text: 'Мама миє раму.', picture: '🪟' }]);
  });

  test('an added word ends the «Що далі?» of the round before', async ({ page }) => {
    await seed(page, { own: { syllables: [], words: [{ word: 'кіт', picture: '🐱' }], sentences: [] } });
    await page.goto('/#/reading/pictures');
    await openSource(page);
    await page.locator('[data-reading-letters="own"]:visible').click();
    await expect(page.locator('#pic-count')).toHaveText('1 / 1');
    await page.locator('#pic-options [data-word="кіт"]').click();
    await expect(page.locator('#pic-end')).toBeVisible();
    // one already there: the same lists, no new round — still read again from it
    await addOwn(page, 'pic', 'кіт');
    await expect(page.locator('#pic-own-status')).toHaveText('«кіт» уже є у твоїх — читаємо першим.');
    await expect(page.locator('#pic-end')).toBeHidden();
    await expect(page.locator('#btn-next-pic')).toBeVisible();
    await page.locator('#pic-options [data-word="кіт"]').click();
    await expect(page.locator('#pic-end')).toBeVisible();
    await addOwn(page, 'pic', 'лампа 💡');
    await expect(page.locator('#pic-end')).toBeHidden();
    await expect(page.locator('#btn-next-pic')).toBeVisible();
    await expect(page.locator('#pic-word')).toHaveAttribute('aria-label', 'Слово: лампа');
    await expect(page.locator('#pic-count')).toHaveText('1 / 2');
  });

  test('no «✏️ Додати своє» while reading with a letter or one item', async ({ page }) => {
    await seed(page);
    await page.goto('/#/reading/pictures/with/%D0%BC');
    await expect(page.locator('#pic-word')).not.toHaveAttribute('aria-label', '');
    await expect(page.locator('#screen-pictures .reading-source')).toBeHidden();
    await expect(page.locator('#btn-pic-own')).toBeHidden();
    await page.goto('/#/reading/one/%D0%BC%D0%B0');
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад ма');
    await openSource(page);
    await expect(page.locator('#btn-blend-own')).toBeHidden();
    await page.goto('/#/reading');
    await openSource(page);
    await expect(page.locator('#btn-blend-own')).toBeVisible();
  });
});
