import { expect, test } from './fixtures.js';
import { letterUrl, spoken, stubSpeech, watchWordAndOpenTrace } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

/** Opens the app with a lesson saved (active or not) in this browser. */
async function withLesson(page, lesson, { active = true } = {}) {
  await page.addInitScript(({ lesson, active }) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('abetka-lessons-v1', JSON.stringify({ lessons: [lesson], activeId: active ? lesson.id : null, customWords: [] }));
  }, { lesson, active });
}

const LESSON = { id: 'l1', name: 'Літери М, А', letters: ['М', 'А'], words: ['ма', 'мама'], parts: ['pictures', 'dictation', 'tongue'] };
const steps = (page) => page.locator('#lesson-steps-list a');
const stepsTitle = (page) => page.locator('#lesson-steps-title');

/** One round of «Картинки»: each word's picture is found. */
async function playPictures(page) {
  const total = Number((await page.locator('#pic-count').textContent()).split('/')[1]);
  for (let i = 0; i < total; i++) {
    await expect(page.locator('#pic-count')).toHaveText(`${i + 1} / ${total}`);
    const word = (await page.locator('#pic-word').textContent()).trim();
    await page.locator(`#pic-options [data-word="${word}"]`).click();
    if (i < total - 1) await page.locator('#btn-next-pic').click();
  }
}

/** The word the voice asked for last in the dictation. */
async function askedWord(page) {
  await expect.poll(() => spoken(page)).toMatch(/Склади слово: [а-щьюяєіїґ]+\./);
  const all = await page.evaluate(() => window.__spoken.filter((t) => t.startsWith('Склади слово:')));
  return all[all.length - 1].match(/Склади слово: ([а-щьюяєіїґ]+)\./)[1];
}

/** One round of the dictation: every word built from its magnets. */
async function playDictation(page) {
  const total = Number((await page.locator('#dict-count').textContent()).split('/')[1]);
  for (let i = 0; i < total; i++) {
    await expect(page.locator('#dict-count')).toHaveText(`${i + 1} / ${total}`);
    const word = await askedWord(page);
    for (const ch of word) await page.locator(`#dict-bank .dict-magnet[data-letter="${ch}"]:not(:disabled)`).first().click();
    await page.evaluate(() => { window.__spoken = []; });
    if (i < total - 1) await page.locator('#btn-next-dict').click();
  }
}

/** A чистомовка said line by line, to the end. */
async function sayRhyme(page) {
  const repeated = page.locator('#btn-tw-repeated');
  while (await repeated.isVisible()) await repeated.click();
}

test.describe('A lesson of steps', () => {
  test('the editor: what the lesson is made of, a new one with letters, words, writing, syllables, pictures and the dictation', async ({ page }) => {
    await page.goto('/#/lessons');
    await page.locator('#btn-lesson-new').click();
    const dialog = page.getByRole('dialog', { name: 'Новий урок' });
    const parts = dialog.getByRole('group', { name: /Що буде в уроці/ });
    await expect(parts.getByRole('button')).toHaveText(['✍️ Літери', '✏️ Слова уроку', '📝 Напиши', '🧲 Склади', '🪜 Драбинка', '📖 По складах', '🖼️ Картинки', '💬 Речення', '🔊 Диктант', '🗣 Чистомовка', '👄 Вимова']);
    const pressed = await parts.getByRole('button', { pressed: true }).allTextContents();
    expect(pressed).toEqual(['✍️ Літери', '✏️ Слова уроку', '📝 Напиши', '🧲 Склади', '🖼️ Картинки', '🔊 Диктант']);
    await dialog.getByRole('button', { name: 'М', exact: true }).click();
    // nothing picked: not saved
    for (const name of pressed) await parts.getByRole('button', { name }).click();
    await dialog.locator('#lesson-save').click();
    await expect(dialog.locator('#lesson-msg')).toHaveText('Обери, що буде в уроці: хоча б одну частину.');
    // only the words, and no words: not saved either
    await parts.getByRole('button', { name: '✏️ Слова уроку' }).click();
    await dialog.locator('#lesson-save').click();
    await expect(dialog.locator('#lesson-msg')).toHaveText('Додай слова уроку або обери ще щось.');
    await parts.getByRole('button', { name: '🗣 Чистомовка' }).click();
    await parts.getByRole('button', { name: '💬 Речення' }).click();
    await expect(parts.getByRole('button', { name: '💬 Речення' })).toHaveAttribute('aria-pressed', 'true');
    await dialog.locator('#lesson-save').click();
    // saved in the order of the parts, and started from its first step
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-lessons-v1')).lessons[0]);
    expect(saved.parts).toEqual(['words', 'sentences', 'tongue']);
    await expect(page).toHaveURL(/#\/reading\/sentences\/lesson$/);
    await expect(stepsTitle(page)).toHaveText('📚 Урок: 1 з 2');
    await expect(steps(page)).toHaveText(['💬 Речення', '🗣 Чистомовка']);
    // the editor shows the parts again
    await page.goto('/#/lessons');
    await page.getByRole('button', { name: 'Редагувати урок «Літери М»' }).click();
    await expect(page.getByRole('dialog', { name: 'Редагувати урок' }).getByRole('group', { name: /Що буде в уроці/ }).getByRole('button', { pressed: true }))
      .toHaveText(['✏️ Слова уроку', '💬 Речення', '🗣 Чистомовка']);
  });

  test('steps one after another: a round, «Далі в уроці», the next step; the last one ends the lesson', async ({ page }) => {
    await withLesson(page, LESSON, { active: false });
    await page.goto('/#/lessons');
    await page.getByRole('button', { name: 'Почати урок «Літери М, А»' }).click();
    await expect(page).toHaveURL(/#\/reading\/pictures\/lesson$/);
    const nav = page.getByRole('navigation', { name: '📚 Урок: 1 з 3' });
    await expect(nav).toBeVisible();
    await expect(page.locator('#lesson-steps-name')).toHaveText('Літери М, А');
    await expect(steps(page)).toHaveText(['🖼️ Картинки', '🔊 Диктант', '🗣 Чистомовка']);
    await expect(steps(page).first()).toHaveAttribute('aria-current', 'step');
    // the lesson's steps take the place of the reading tabs; its letters are read
    await expect(page.locator('#screen-pictures .reading-modes')).toBeHidden();
    await expect(page.locator('#pic-note')).toHaveText('Урок «Літери М, А»: читаємо з літерами М, А.');
    await playPictures(page);
    const next = page.locator('#btn-next-pic');
    await expect(next).toContainText('Далі в уроці: Диктант');
    await expect(steps(page).first()).toHaveText('✔ Картинки');
    await expect(steps(page).first()).toHaveAttribute('aria-label', '1. Картинки, пройдено');
    await next.click();

    await expect(page).toHaveURL(/#\/reading\/dictation\/lesson$/);
    await expect(stepsTitle(page)).toHaveText('📚 Урок: 2 з 3');
    // own words are added out of a lesson
    await expect(page.locator('#btn-dict-own')).toHaveAttribute('hidden', '');
    await playDictation(page);
    await expect(page.locator('#btn-next-dict')).toContainText('Далі в уроці: Чистомовка');
    await page.locator('#btn-next-dict').click();

    // the чистомовка of the first lesson letter that has one
    await expect(page).toHaveURL(/#\/say\/%D0%BC\/lesson$/);
    await expect(stepsTitle(page)).toHaveText('📚 Урок: 3 з 3');
    await sayRhyme(page);
    await expect(page.locator('#btn-next-tw')).toContainText('Завершити урок');
    await page.locator('#btn-next-tw').click();
    const dialog = page.getByRole('dialog', { name: 'Урок «Літери М, А» пройдено!' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('3 кроки: Картинки, Диктант, Чистомовка. Молодець!');
    // no words step: no «words again»
    await expect(page.locator('#btn-lesson-done-words')).toBeHidden();
    await expect(steps(page)).toHaveText(['✔ Картинки', '✔ Диктант', '✔ Чистомовка']);
    // «again from the start»: the first step, nothing ticked
    await page.locator('#btn-lesson-done-restart').click();
    await expect(page).toHaveURL(/#\/reading\/pictures\/lesson$/);
    await expect(steps(page)).toHaveText(['🖼️ Картинки', '🔊 Диктант', '🗣 Чистомовка']);
  });

  test('any step opens from the strip; a step opened again after its round starts a new one', async ({ page }) => {
    await withLesson(page, LESSON);
    await page.goto('/#/reading/pictures/lesson');
    // own words are added out of a lesson
    await expect(page.locator('#btn-pic-own')).toHaveAttribute('hidden', '');
    await playPictures(page);
    await steps(page).nth(2).click();
    await expect(page).toHaveURL(/#\/say\/%D0%BC\/lesson$/);
    await expect(steps(page).nth(2)).toHaveAttribute('aria-current', 'step');
    // another rhyme stays in the lesson
    await page.locator('#tw-chips .tw-chip[data-letter="Л"]').click();
    await expect(page).toHaveURL(/#\/say\/%D0%BB\/lesson$/);
    await expect(stepsTitle(page)).toHaveText('📚 Урок: 3 з 3');
    await steps(page).first().click();
    await expect(page).toHaveURL(/#\/reading\/pictures\/lesson$/);
    await expect(page.locator('#pic-count')).toHaveText(/^1 \//);
    await expect(page.locator('#btn-next-pic')).toContainText('Далі');
    await expect(page.locator('#btn-next-pic')).not.toContainText('в уроці');
    // the done step stays ticked
    await expect(steps(page).first()).toHaveText('✔ Картинки');
  });

  test('out of the lesson the same screen is the usual exercise; ✕ leaves the lesson', async ({ page }) => {
    await withLesson(page, LESSON);
    await page.goto('/#/reading/pictures');
    await expect(page.locator('#lesson-steps')).toBeHidden();
    await expect(page.locator('#screen-pictures .reading-modes')).toBeVisible();
    await page.goto('/#/reading/dictation/lesson');
    await expect(page.locator('#lesson-steps')).toBeVisible();
    await expect(page.locator('#screen-dictation .reading-modes')).toBeHidden();
    await page.getByRole('button', { name: 'Вийти з уроку' }).click();
    await expect(page).toHaveURL(/#\/reading\/dictation$/);
    await expect(page.locator('#lesson-steps')).toBeHidden();
    await expect(page.locator('#screen-dictation .reading-modes')).toBeVisible();
    // own words can be added again: «✏️ Додати своє слово» is back in «Що читаємо»
    await page.locator('#btn-source-dictation').click();
    await expect(page.locator('#btn-dict-own')).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-lessons-v1')).activeId)).toBeNull();
    // a lesson step link without a lesson: the usual exercise
    await page.goto('/#/reading/pictures/lesson');
    await expect(page.locator('#lesson-steps')).toBeHidden();
    await expect(page.locator('#screen-pictures .reading-modes')).toBeVisible();
  });

  test('letters, then reading: the game of the last letter leads to the next step; the strip is on the letter screen too', async ({ page }) => {
    await withLesson(page, { ...LESSON, words: [], parts: ['letters', 'words', 'sentences'] });
    await page.goto(letterUrl('М', 'upper'));
    // no words: no words step
    await expect(stepsTitle(page)).toHaveText('📚 Урок: 1 з 2');
    await expect(steps(page)).toHaveText(['✍️ Літери', '💬 Речення']);
    // the letter screen has its own exit on the lesson strip
    await expect(page.locator('#btn-lesson-steps-exit')).toBeHidden();
    await page.goto(letterUrl('М', 'game'));
    await expect(page.locator('#text-next-letter-game')).toHaveText('Далі: літера А');
    await page.goto(letterUrl('А', 'game'));
    await expect(page.locator('#text-next-letter-game')).toHaveText('Далі в уроці: Речення');
    await page.locator('#btn-next-letter-game').click();
    await expect(page).toHaveURL(/#\/reading\/sentences\/lesson$/);
    await expect(steps(page)).toHaveText(['✔ Літери', '💬 Речення']);
    // a round of sentences in a lesson: no «Що далі?», but the end of the lesson
    for (let k = 0; k < 3; k++) {
      // the next sentence is on the screen before its words are counted (else the old ones are tapped)
      await expect(page.locator('#sent-count')).toHaveText(`${k + 1} / 3`);
      const words = page.locator('#sent-words .sent-word');
      const n = await words.count();
      for (let i = 0; i < n; i++) await words.nth(i).click();
      if (k < 2) await page.locator('#btn-next-sentences').click();
    }
    await expect(page.locator('#sent-end')).toBeHidden();
    await expect(page.locator('#btn-next-sentences')).toContainText('Завершити урок');
    await page.locator('#btn-next-sentences').click();
    await expect(page.getByRole('dialog', { name: 'Урок «Літери М, А» пройдено!' })).toContainText('2 кроки: Літери, Речення.');
  });

  test('letters, words, then a reading step: the last word leads on; «continue» on the home screen opens the step not done', async ({ page }) => {
    await page.clock.install();
    await withLesson(page, { ...LESSON, words: ['ма'], parts: ['letters', 'words', 'pictures'] });
    await page.goto(letterUrl('А', 'game'));
    await expect(page.locator('#text-next-letter-game')).toHaveText('Далі: слова уроку');
    await page.locator('#btn-next-letter-game').click();
    await expect(page).toHaveURL(/#\/letter\/%D0%90\/words$/);
    await expect(stepsTitle(page)).toHaveText('📚 Урок: 2 з 3');
    await expect(steps(page).first()).toHaveText('✔ Літери');
    await watchWordAndOpenTrace(page);
    await expect(page.locator('#btn-next-letter-words')).toContainText('Далі в уроці: Картинки');
    await page.locator('#btn-next-letter-words').click();
    await expect(page).toHaveURL(/#\/reading\/pictures\/lesson$/);
    await expect(steps(page)).toHaveText(['✔ Літери', '✔ Слова уроку', '🖼️ Картинки']);
    await page.goto('/#/');
    await page.locator('#btn-home-lesson-continue').click();
    await expect(page).toHaveURL(/#\/reading\/pictures\/lesson$/);
  });

  test('a lesson saved before the steps: its letters and words, and the end as before', async ({ page }) => {
    await page.clock.install();
    await withLesson(page, { id: 'old', name: 'Мама', letters: ['А', 'М'], words: ['ма'] });
    await page.goto(letterUrl('М', 'words'));
    await expect(stepsTitle(page)).toHaveText('📚 Урок: 2 з 2');
    await expect(steps(page)).toHaveText(['✍️ Літери', '✏️ Слова уроку']);
    await watchWordAndOpenTrace(page);
    await expect(page.locator('#btn-next-letter-words')).toContainText('Завершити урок');
    await page.locator('#btn-next-letter-words').click();
    const dialog = page.getByRole('dialog', { name: 'Урок «Мама» пройдено!' });
    await expect(dialog).toContainText('2 літери і 1 слово');
    await expect(page.locator('#btn-lesson-done-words')).toBeVisible();
  });
});
