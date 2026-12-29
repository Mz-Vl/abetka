import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

// «Вимова» outside its own screens: a lesson step, a step of «Заняття на 5 хвилин» and a section of «Успіхи дитини».
test.beforeEach(async ({ page }) => stubSpeech(page));

/** Seeds the stores once per test (a reload keeps what the test did). */
async function seed(page, stores) {
  await page.addInitScript((stores) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [key, value] of Object.entries(stores)) localStorage.setItem(key, JSON.stringify(value));
  }, stores);
}

/** Marks «✓ Чисто» until the round of «Туди й назад» is over. */
async function cleanRound(page) {
  const mark = page.locator('#sm-mark');
  for (let i = 0; i < 40 && (await mark.isVisible()); i++) await page.locator('#btn-sm-clean').click();
  await expect(page.locator('#hint-text-sm')).toContainText('Молодець! Чисто:');
}

test.describe('«Вимова» in a lesson', () => {
  test('the editor has the part, the last one; the step is one round of «Туди й назад»', async ({ page }) => {
    await seed(page, {
      'abetka-lessons-v1': { lessons: [{ id: 'l1', name: 'Літера М', letters: ['М'], words: [], parts: ['speech', 'tongue'] }], activeId: 'l1', customWords: [] },
      'abetka-settings-v1': { speechSounds: ['ш', 'л'] },
    });
    await page.goto('/#/lessons');
    await page.locator('#btn-lesson-new').click();
    const parts = page.getByRole('dialog', { name: 'Новий урок' }).getByRole('group', { name: /Що буде в уроці/ });
    await expect(parts.getByRole('button').last()).toHaveText('👄 Вимова');
    await page.keyboard.press('Escape');

    // the чистомовка first, then «Вимова»
    await page.goto('/#/say/%D0%BC/lesson');
    await expect(page.locator('#lesson-steps-list a')).toHaveText(['🗣 Чистомовка', '👄 Вимова']);
    await page.locator('#lesson-steps-list a').last().click();
    await expect(page.locator('#lesson-steps-title')).toHaveText('📚 Урок: 2 з 2');
    await expect(page).toHaveURL(/#\/speech\/mirror\/lesson$/);
    // another sound goes into the address, the lesson stays in it
    await page.locator('#sm-settings summary').click();
    await page.locator('#sm-sounds [data-sm-sound="л"]').click();
    await expect(page).toHaveURL(/#\/speech\/mirror\/(%D0%BB|л)\/lesson$/);
    await expect(page.locator('#lesson-steps-title')).toHaveText('📚 Урок: 2 з 2');
    await cleanRound(page);
    await expect(page.locator('#btn-sm-next')).toHaveText('Завершити урок');
    await expect(page.locator('#lesson-steps-list a').last()).toHaveText('✔ Вимова');
    await page.locator('#btn-sm-next').click();
    await expect(page.getByRole('dialog', { name: 'Урок «Літера М» пройдено!' })).toBeVisible();
  });

  test('out of a lesson the round ends with «🔁 Ще раз», as before', async ({ page }) => {
    await page.goto('/#/speech/mirror');
    await cleanRound(page);
    await expect(page.locator('#btn-sm-next')).toHaveText('🔁 Ще раз');
    await page.locator('#btn-sm-next').click();
    await expect(page.locator('#sm-mark')).toBeVisible();
    await expect(page).toHaveURL(/#\/speech\/mirror$/);
  });
});

test.describe('«Вимова» in «Заняття на 5 хвилин»', () => {
  test('the sounds picked: «Вимова» comes first, opens and is done after four marks', async ({ page }) => {
    // (not in use — no step: daily-session.spec.js, «a child who has done nothing»)
    await page.clock.install();
    await seed(page, { 'abetka-settings-v1': { speechSounds: ['р'] } });
    await page.goto('/#/');
    await expect(page.locator('#home-daily .daily-step b')).toHaveText(['Вимова: Туди й назад', 'Нова літера А', 'Лічба']);
    await expect(page.locator('#home-daily .daily-step small').first()).toHaveText('Ще не пробували');
    await page.getByRole('button', { name: '▶ Почати заняття' }).click();
    await expect(page).toHaveURL(/#\/speech\/mirror(\/[^/]+)?$/);
    await expect(page.locator('#daily-bar')).toContainText('☀️ Заняття 1 з 3 · Вимова: Туди й назад');
    for (let i = 0; i < 4; i++) await page.locator('#btn-sm-clean').click();
    await page.clock.runFor(1100);
    await expect(page.locator('#btn-daily-next')).toBeVisible();
    await expect(page.locator('#btn-daily-next')).toHaveText('Далі: Нова літера А ▸');
  });
});

test.describe('«Вимова» in «Успіхи дитини»', () => {
  test('the child\'s sounds and the marks of each exercise; a hard sound has a tip', async ({ page }) => {
    await seed(page, {
      'abetka-settings-v1': { speechSounds: ['ш', 'л'] },
      'abetka-speech-v1': { exercises: { mirror: { ш: { clean: 1, again: 5, rounds: 1 }, л: { clean: 4, again: 0, rounds: 1 } }, backchain: { 'ка-пі-тан': { clean: 2, again: 1, rounds: 0 } } } },
    });
    await page.goto('/#/stats');
    const section = page.getByRole('region', { name: 'Вимова' });
    await expect(section).toBeVisible();
    await expect(section).toContainText('Звуки дитини');
    await expect(section).toContainText('Ш, Л');
    await expect(section).toContainText('Ш ✓1 ✗5 ⚠️ · Л ✓4 ✗0');
    await expect(section).toContainText('КАПІТАН ✓2 ✗1');
    await expect(page.locator('.stats-tips')).toContainText('У «Вимові» поки важко: Ш.');
  });

  test('not in use — no «Вимова» section', async ({ page }) => {
    await seed(page, { 'abetka-reading-v1': { blend: 10, ladder: 0, sentences: 0 } });
    await page.goto('/#/stats');
    await expect(page.locator('#stats-reading-title')).toBeVisible();
    await expect(page.locator('#stats-speech-title')).toHaveCount(0);
  });
});

test.describe('The child\'s sounds in «Читання»', () => {
  const LETTERS = ['М', 'А', 'Ш', 'О', 'Л', 'С', 'Н', 'У'];
  /** The syllables of the round on the screen: the reading bag notes each one drawn. */
  const drawn = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('abetka-reading-seen-v1') || '{}').blend || []);

  test('picked on «Вимова»: about half of a round of syllables has them', async ({ page }) => {
    await seed(page, { 'abetka-settings-v1': { speechSounds: ['ш'], readingLetters: 'chosen', readingChosen: LETTERS, blendKind: 'open' } });
    await page.goto('/#/reading');
    await expect(page.locator('#blend-count')).toHaveText('1 / 5');
    // 15 open syllables, three with «ш»: by chance one in a round, favoured — three of five
    await expect.poll(async () => (await drawn(page)).filter((s) => s.includes('ш')).length).toBe(3);
    expect(await drawn(page)).toHaveLength(5);
  });

  test('the switch with the sounds in «Батькам» is on by default and stays as set', async ({ page }) => {
    await page.goto('/#/sounds');
    const sw = page.getByRole('checkbox', { name: /Частіше давати ці звуки в «Читанні»/ });
    await expect(sw).toBeChecked();
    await sw.uncheck();
    await page.reload();
    await expect(sw).not.toBeChecked();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-settings-v1')).speechInReading)).toBe(false);
  });

  test('switched off, or the sounds not picked: rounds as before', async ({ page }) => {
    // the same random numbers on each load: the same round, unless the sounds change it
    await page.addInitScript(() => {
      let seed = 42;
      Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    });
    await seed(page, { 'abetka-settings-v1': { speechSounds: ['ш'], speechInReading: false, readingLetters: 'chosen', readingChosen: LETTERS, blendKind: 'open' } });
    await page.goto('/#/reading');
    await expect(page.locator('#blend-count')).toHaveText('1 / 5');
    const off = await drawn(page);
    await page.evaluate(() => {
      localStorage.setItem('abetka-settings-v1', JSON.stringify({ readingLetters: 'chosen', readingChosen: ['М', 'А', 'Ш', 'О', 'Л', 'С', 'Н', 'У'], blendKind: 'open' }));
      localStorage.removeItem('abetka-reading-seen-v1');
    });
    await page.reload();
    await expect(page.locator('#blend-count')).toHaveText('1 / 5');
    // the same seeded random, the same round: the switch made no difference
    expect(await drawn(page)).toEqual(off);
  });
});
