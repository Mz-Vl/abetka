import { expect, test } from './fixtures.js';
import { readFrom, sourceValue, stubSpeech } from './helpers.js';

/** Letters the child has started: the reading takes its syllables from them. */
async function seed(page, { letters = [], settings = null, own = null } = {}) {
  await page.addInitScript(({ list, set, mine }) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('abetka-progress-v1', JSON.stringify(Object.fromEntries(list.map((ch) => [ch, { upper: 3, lower: 0, game: [] }]))));
    if (set) localStorage.setItem('abetka-settings-v1', JSON.stringify(set));
    if (mine) localStorage.setItem('abetka-reading-own-v1', JSON.stringify(mine));
  }, { list: letters, set: settings, mine: own });
}

const label = (page) => page.locator('#blend-from-label');
const chips = (page) => page.locator('#blend-from-letters .blend-from-chip');
const round = (page) => page.locator('#blend-round li');
const note = (page) => page.locator('#blend-note');
// «Що читаємо: … ▾»: the one place to change where the syllables come from
const edit = (page) => page.locator('#btn-source-reading');
// a kind button by its example («ам») or «Мікс»; it shows the kind's name over the example
const KIND_OF = { Мікс: 'mix', ма: 'open', ля: 'soft', ам: 'closed', мак: 'cvc', ама: 'vcv', сто: 'cluster' };
const kindBtn = (page, text) => page.locator(`[data-blend-kind="${KIND_OF[text]}"]`);
const pickLetter = (page, ch) => page.locator(`.blend-pick-letter[data-letter="${ch}"]`);
const lettersMode = (page, mode) => page.locator(`#screen-reading [data-reading-letters="${mode}"]`);
const roundTexts = async (page) => round(page).allTextContents().then((l) => l.map((t) => t.replace(' ✓', '')));

/** Reads the syllable on the screen with the keyboard and goes on. */
async function readOne(page) {
  await page.locator('#blend-track').focus();
  await page.keyboard.press('End');
}

test.describe('«Склади»: where the syllables come from', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('«ля»: soft syllables once я, ю or є is learned; without them the kind says it is not made', async ({ page }) => {
    await seed(page, { letters: ['М', 'Н', 'Л', 'А', 'О', 'Я', 'Ю'], settings: { blendKind: 'soft' } });
    await page.goto('/#/reading');
    await expect(chips(page)).toHaveText(['А', 'Л', 'М', 'Н', 'О', 'Ю', 'Я']);
    await expect(page.locator('#blend-from-letters .is-vowel')).toHaveText(['А', 'О', 'Ю', 'Я']);
    const texts = await roundTexts(page);
    expect(texts).toHaveLength(5);
    for (const t of texts) expect(['ля', 'лю', 'ня', 'ню']).toContain(t);
    await expect(note(page)).toBeHidden();
    // «Я» and «Ю» taken away: no soft syllables — a mix, and that is said
    await edit(page).click();
    await expect(kindBtn(page, 'ля')).toHaveAttribute('aria-pressed', 'true');
    await pickLetter(page, 'Я').click();
    await pickLetter(page, 'Ю').click();
    await expect(note(page)).toContainText('Складів на зразок «ля» з цих літер не виходить — читаємо мікс.');
  });

  test('the letters read with are shown in «Що читаємо», vowels and consonants by colour; over the task just the round', async ({ page }) => {
    await seed(page, { letters: ['М', 'Н', 'А', 'О', 'У', 'И', 'Л'] });
    await page.goto('/#/reading');
    await expect(page.locator('#blend-round li')).toHaveCount(5);
    await expect(label(page)).toBeHidden();
    await expect(page.locator('#source-panel-reading #blend-from-letters')).toHaveCount(1);
    await expect(page.locator('#panel-reading .blend-from')).toHaveCount(0);
    await edit(page).click();
    await expect(label(page)).toBeVisible();
    await expect(page.locator('#screen-reading .reading-source-why')).toBeHidden(); // enough letters: nothing to explain
    await expect(label(page)).toHaveText('Склади з вивчених літер:');
    await expect(chips(page)).toHaveText(['А', 'И', 'Л', 'М', 'Н', 'О', 'У']);
    await expect(page.locator('#blend-from-letters .is-vowel')).toHaveText(['А', 'И', 'О', 'У']);
    await expect(note(page)).toBeHidden();
  });

  test('the round in a row: the syllable now, then ✓ once read; «Далі» moves on', async ({ page }) => {
    await seed(page, { letters: ['М', 'Н', 'А', 'О', 'У'] });
    await page.goto('/#/reading');
    await expect(round(page)).toHaveCount(5);
    const syl = (await page.locator('#blend-syl').getAttribute('aria-label')).replace('Склад ', '');
    expect((await roundTexts(page))[0]).toBe(syl);
    await expect(round(page).nth(0)).toHaveClass(/now/);
    await expect(round(page).nth(0)).toHaveAttribute('aria-current', 'step');
    await expect(round(page).nth(1)).toHaveClass(/later/);
    await readOne(page);
    await expect(round(page).nth(0)).toHaveClass(/read/);
    await expect(round(page).nth(0)).toHaveAttribute('aria-label', `${syl} — прочитано`);
    await page.getByRole('button', { name: 'Далі' }).click();
    await expect(round(page).nth(1)).toHaveClass(/now/);
    const next = (await page.locator('#blend-syl').getAttribute('aria-label')).replace('Склад ', '');
    expect((await roundTexts(page))[1]).toBe(next);
  });

  test('«Що читаємо»: a tap on a letter reads from the picked letters («Вибрані»), kept after a reload', async ({ page }) => {
    await seed(page, { letters: ['М', 'Н', 'А', 'О', 'У'] });
    await page.goto('/#/reading');
    await expect(edit(page)).toHaveText('Що читаємо: вивчені літери ▾');
    await edit(page).click();
    await expect(edit(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#blend-editor')).toBeVisible();
    // the letters read with now are pressed
    await expect(pickLetter(page, 'М')).toHaveAttribute('aria-pressed', 'true');
    await expect(pickLetter(page, 'Ф')).toHaveAttribute('aria-pressed', 'false');
    // я, ю, є, ї can be picked (vowels, red); й, ь cannot: the slide does not read them
    await expect(pickLetter(page, 'Я')).toHaveClass(/is-vowel/);
    await expect(pickLetter(page, 'Ї')).toHaveCount(1);
    await expect(pickLetter(page, 'Й')).toHaveCount(0);
    await expect(pickLetter(page, 'Ь')).toHaveCount(0);
    await pickLetter(page, 'Ф').click();
    await pickLetter(page, 'М').click();
    await pickLetter(page, 'Н').click();
    await expect(lettersMode(page, 'chosen')).toHaveAttribute('aria-pressed', 'true');
    await expect(sourceValue(page)).toHaveText('вибрані літери');
    await expect(label(page)).toHaveText('Склади з вибраних літер:');
    await expect(chips(page)).toHaveText(['А', 'О', 'У', 'Ф']);
    for (const t of await roundTexts(page)) expect(t, t).toMatch(/^[аоуф]+$/u);
    await page.reload();
    await expect(chips(page)).toHaveText(['А', 'О', 'У', 'Ф']);
    await expect(lettersMode(page, 'chosen')).toHaveAttribute('aria-pressed', 'true');
    // the panel opens when asked; a second tap, «✔ Готово» or Esc closes it (and the button has the focus again)
    await expect(page.locator('#blend-editor')).toBeHidden();
    await edit(page).click();
    await edit(page).click();
    await expect(page.locator('#blend-editor')).toBeHidden();
    await expect(edit(page)).toHaveAttribute('aria-expanded', 'false');
    await edit(page).click();
    await page.locator('#source-panel-reading').getByRole('button', { name: '✔ Готово' }).click();
    await expect(page.locator('#source-panel-reading')).toBeHidden();
    await expect(edit(page)).toBeFocused();
    await edit(page).click();
    await pickLetter(page, 'Ф').focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('#source-panel-reading')).toBeHidden();
    await expect(edit(page)).toBeFocused();
    // another exercise opens with it closed
    await edit(page).click();
    await page.getByRole('link', { name: 'Драбинка' }).click();
    await expect(page.locator('#btn-source-ladder')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#source-panel-ladder')).toBeHidden();
  });

  test('«Вибрані» with nothing picked yet starts from the letters read now and opens the panel', async ({ page }) => {
    await seed(page, { letters: ['М', 'Н', 'А', 'О', 'У'] });
    await page.goto('/#/reading');
    await readFrom(page, 'Вибрані літери');
    await expect(page.locator('#blend-editor')).toBeVisible();
    await expect(chips(page)).toHaveText(['А', 'М', 'Н', 'О', 'У']);
  });

  test('picked letters that make no syllable: the first letters, and that is said', async ({ page }) => {
    await seed(page, { settings: { readingLetters: 'chosen', readingChosen: ['А', 'О'] } });
    await page.goto('/#/reading');
    // said inside «Що читаємо», which reads «перші літери»
    await expect(sourceValue(page)).toHaveText('перші літери');
    await expect(page.locator('#screen-reading .reading-source-why')).toHaveText('Вибраних літер поки замало, тому читаємо з А, О, У, И, І, М, Н.');
    await expect(note(page)).toBeHidden();
    await expect(label(page)).toHaveText('Склади з літер:');
    // the panel shows what was picked, not the letters read with meanwhile
    await edit(page).click();
    await expect(pickLetter(page, 'А')).toHaveAttribute('aria-pressed', 'true');
    await expect(pickLetter(page, 'М')).toHaveAttribute('aria-pressed', 'false');
    // a consonant picked: syllables of the picked letters
    await pickLetter(page, 'М').click();
    await expect(page.locator('#screen-reading .reading-source-why')).toBeHidden();
    await expect(sourceValue(page)).toHaveText('вибрані літери');
    await expect(chips(page)).toHaveText(['А', 'М', 'О']);
  });

  test('a kind the letters make only once («ля» from Л, О, Я): it takes turns with «ло», and that is said', async ({ page }) => {
    await seed(page, { settings: { readingLetters: 'chosen', readingChosen: ['Л', 'О', 'Я'], blendKind: 'soft' } });
    await page.goto('/#/reading');
    await expect(chips(page)).toHaveText(['Л', 'О', 'Я']);
    await expect(round(page)).toHaveText(['ля', 'ло', 'ля', 'ло', 'ля']);
    await expect(note(page)).toHaveText('Складів на зразок «ля» з цих літер лише 1 — чергуємо їх з іншими.');
    // one soft syllable more: still too few, two of them now
    await edit(page).click();
    await pickLetter(page, 'Н').click();
    await expect(note(page)).toHaveText('Складів на зразок «ля» з цих літер лише 2 — чергуємо їх з іншими.');
    const texts = await roundTexts(page);
    for (const i of [0, 2, 4]) expect(['ля', 'ня'], texts.join(' ')).toContain(texts[i]);
    // and a third: a round of soft ones only, no note
    await pickLetter(page, 'Т').click();
    await expect(note(page)).toBeHidden();
    for (const t of await roundTexts(page)) expect(t, t).toMatch(/^[лнт]я$/u);
  });

  test('own syllables: one of the kind takes turns with the others; the note speaks of my syllables', async ({ page }) => {
    await seed(page, { settings: { readingLetters: 'own', blendKind: 'cluster' }, own: { syllables: ['ма', 'ам', 'сто'], words: [] } });
    await page.goto('/#/reading');
    await expect(note(page)).toHaveText('Складів на зразок «сто» серед моїх складів лише 1 — чергуємо їх з іншими.');
    const texts = await roundTexts(page);
    expect([texts[0], texts[2], texts[4]]).toEqual(['сто', 'сто', 'сто']);
    for (const i of [1, 3]) expect(['ма', 'ам']).toContain(texts[i]);
  });

  test('the kind of syllables: a round of «ам» only; a kind the letters do not make — a mix, and that is said', async ({ page }) => {
    await seed(page, { letters: ['М', 'Н', 'А', 'О', 'У'] });
    await page.goto('/#/reading');
    await edit(page).click();
    await expect(kindBtn(page, 'Мікс')).toHaveAttribute('aria-pressed', 'true');
    await kindBtn(page, 'ам').click();
    await expect(kindBtn(page, 'ам')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#blend-kind-name')).toHaveText('З голосної: голосний + приголосний (ам)');
    for (const t of await roundTexts(page)) expect(t, t).toMatch(/^[аоу][мн]$/u);
    await kindBtn(page, 'ама').click();
    for (const t of await roundTexts(page)) expect(t, t).toMatch(/^[аоу][мн][аоу]$/u);
    // «м», «н» start no syllable together
    await kindBtn(page, 'сто').click();
    await expect(note(page)).toHaveText('Складів на зразок «сто» з цих літер не виходить — читаємо мікс.');
    await pickLetter(page, 'С').click();
    await pickLetter(page, 'Т').click();
    await expect(note(page)).toBeHidden();
    // «ст», «см», «сн»: they start syllables
    for (const t of await roundTexts(page)) expect(t, t).toMatch(/^с[тмн][аоу]$/u);
    // kept
    await page.reload();
    await expect(page.locator('#blend-editor')).toBeHidden();
    for (const t of await roundTexts(page)) expect(t, t).toMatch(/^с[тмн][аоу]$/u);
  });

  test('own syllables («Мої»): their count; the kinds, but no letters to pick', async ({ page }) => {
    await seed(page, { settings: { readingLetters: 'own' }, own: { syllables: ['ма', 'ам', 'сто'], words: [] } });
    await page.goto('/#/reading');
    await expect(label(page)).toHaveText('Мої склади: 3');
    await expect(chips(page)).toHaveCount(0);
    await edit(page).click();
    await expect(page.locator('#blend-letters-part')).toBeHidden();
    await kindBtn(page, 'сто').click();
    // the only «сто» takes every other place
    const texts = await roundTexts(page);
    expect([texts[0], texts[2], texts[4]]).toEqual(['сто', 'сто', 'сто']);
  });

  test('own syllables: the panel leads to «Свої склади» to add or pick more; kinds none of them is are off', async ({ page }) => {
    await seed(page, { settings: { readingLetters: 'own', blendKind: 'cvc' }, own: { syllables: ['ма', 'ам', 'сто'], words: [] } });
    await page.goto('/#/reading');
    // «мак» was picked before: none of the own syllables is like it
    await expect(note(page)).toHaveText('Складів на зразок «мак» серед моїх складів немає — читаємо мікс.');
    await edit(page).click();
    await expect(kindBtn(page, 'ма')).toBeEnabled();
    await expect(kindBtn(page, 'ам')).toBeEnabled();
    await expect(kindBtn(page, 'сто')).toBeEnabled();
    await expect(kindBtn(page, 'Мікс')).toBeEnabled();
    for (const t of ['ля', 'мак', 'ама']) await expect(kindBtn(page, t), t).toBeDisabled();
    await page.locator('#btn-blend-own').click();
    await page.getByRole('link', { name: '📋 Вибрати зі списку' }).click();
    await expect(page).toHaveURL(/#\/reading\/pick$/);
    await expect(page.getByRole('heading', { name: 'Свої склади' })).toBeVisible();
  });

  test('the kinds have names over their examples', async ({ page }) => {
    await seed(page, { letters: ['М', 'Н', 'А', 'О', 'У'] });
    await page.goto('/#/reading');
    await edit(page).click();
    await expect(page.locator('[data-blend-kind] .blend-kind-title')).toHaveText(['Мікс', 'Злиття', 'М’які', 'З голосної', 'Закриті', 'Два склади', 'Збіг']);
    await expect(page.locator('[data-blend-kind] .blend-kind-ex')).toHaveText(['усі види', 'ма', 'ля', 'ам', 'мак', 'ама', 'сто']);
    await expect(kindBtn(page, 'мак')).toHaveAccessibleName('Закриті мак');
    // with letters every kind can be picked (a kind they do not make gives a mix and a note)
    for (const t of Object.keys(KIND_OF)) await expect(kindBtn(page, t), t).toBeEnabled();
  });

  test('one letter («Читай з Г»): its syllables; one syllable from a lesson: no source', async ({ page }) => {
    await seed(page, { letters: ['М', 'Н', 'А', 'О', 'У', 'Р'] });
    await page.goto('/#/reading/with/г');
    await expect(label(page)).toHaveText('Склади з літерою Г');
    // «Що читаємо» stays for the kind of syllables: the letter is said, there is nothing else to choose
    await expect(sourceValue(page)).toHaveText('літера Г');
    await edit(page).click();
    await expect(page.locator('#blend-letters-part')).toBeHidden();
    await expect(page.locator('#screen-reading .reading-letters')).toBeHidden();
    await expect(page.locator('#btn-blend-own')).toBeHidden();
    await kindBtn(page, 'сто').click();
    for (const t of await roundTexts(page)) expect(t, t).toMatch(/^гр[аоу]$/u);
    await page.goto(`/#/reading/one/${encodeURIComponent('ма')}`);
    await expect(page.locator('#blend-source')).toBeHidden();
  });
});

test.describe('«Склади» on a wide screen', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test('one centred column: where the syllables come from above the syllable, no empty half', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the desktop layout');
    await stubSpeech(page);
    await page.goto('/#/reading');
    const card = await page.locator('#panel-reading .trainer-card').boundingBox();
    const source = await page.locator('#blend-source').boundingBox();
    const syl = await page.locator('#blend-syl').boundingBox();
    expect(source.y + source.height).toBeLessThanOrEqual(syl.y);
    expect(source.width).toBeGreaterThan(card.width * 0.85);
    expect(Math.abs(syl.x + syl.width / 2 - (card.x + card.width / 2))).toBeLessThan(30);
  });
});
