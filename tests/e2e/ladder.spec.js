import { expect, test } from './fixtures.js';
import { readFrom, sourceValue, spoken, stubSpeech, statsRow } from './helpers.js';

/** Letters the child has started: the ladder takes its words from them. */
async function learn(page, letters) {
  await page.addInitScript((list) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const data = Object.fromEntries(list.map((ch) => [ch, { upper: 3, lower: 0, game: [] }]));
    localStorage.setItem('abetka-progress-v1', JSON.stringify(data));
  }, letters);
}

/** А, О, Л, К, Т make exactly three words, each starting with its own letter: око, тато, коала. */
const THREE_WORDS = ['А', 'О', 'Л', 'К', 'Т'];
const PICTURES = { око: '👁️', тато: '👨', коала: '🐨' };

const hint = (page) => page.locator('#hint-text-ladder');
const rungs = (page) => page.locator('#ladder-rungs > li');
const lastSaid = (page) => page.evaluate(() => window.__spoken.at(-1));
const rungText = (page, i) => rungs(page).nth(i).locator('.ladder-word').textContent();

/** Climbs the current word rung by rung; returns the word. */
async function climb(page) {
  for (let i = 1; ; i++) {
    const button = rungs(page).nth(i).getByRole('button');
    await button.click();
    if (await page.locator('#btn-next-ladder.ready').count()) return rungText(page, i);
    await expect(rungs(page)).toHaveCount(i + 2);
  }
}

test.describe('reading: the word ladder', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('opens from the syllables; without enough learned letters reads with NUSH stages 1–2', async ({ page }) => {
    await page.goto('/#/reading');
    await page.getByRole('link', { name: 'Драбинка' }).click();
    await expect(page).toHaveURL(/#\/reading\/ladder$/);
    await expect(page.getByRole('heading', { name: 'Драбинка слів' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Драбинка' })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('[data-nav="reading"]')).toHaveAttribute('aria-current', 'page');
    // too few letters: «Що читаємо» says «перші літери», and why inside it, not over the task
    await expect(page.locator('#screen-ladder .reading-source-value')).toHaveText('перші літери');
    await expect(page.locator('#screen-ladder .reading-source-why'))
      .toHaveText('Вивчених літер поки замало, тому читаємо з А, О, У, И, І, М, Н, В, Л, С, К, П, Р, Т, Е.');
    await expect(page.locator('#ladder-note')).toBeHidden();
    await expect(page.locator('#ladder-count')).toHaveText('1 / 3');
    // the first rung is one known letter (the voice cannot say a single sound); the second is to read
    await expect(rungs(page)).toHaveCount(2);
    await expect(rungs(page).first().getByRole('button')).toHaveCount(0);
    expect([...(await rungText(page, 0))]).toHaveLength(1);
    expect([...(await rungText(page, 1))]).toHaveLength(2);
    await expect(hint(page)).toHaveText('Читай сходинку вголос, а тоді натисни на неї — перевір себе 🔊');
    await expect.poll(() => spoken(page)).toContain('Читай по сходинках.');
    await page.getByRole('link', { name: 'Склади' }).click();
    await expect(page).toHaveURL(/#\/reading$/);
    await expect(page.getByRole('heading', { name: 'Злий звуки' })).toBeVisible();
  });

  test('each tap checks one rung and opens the next with one new letter; the whole word shows its picture', async ({ page }) => {
    await learn(page, THREE_WORDS);
    await page.goto('/#/reading/ladder');
    await expect(page.locator('#ladder-note')).toBeHidden();
    const second = await rungText(page, 1);
    const word = Object.keys(PICTURES).find((w) => w.startsWith(second));
    expect(word).toBeTruthy();
    const steps = [...word].map((_, i) => word.slice(0, i + 1));

    // «Далі» before the word is read does not skip it
    await page.getByRole('button', { name: 'Далі' }).click();
    await expect(hint(page)).toHaveText('Спершу прочитай усі сходинки — до цілого слова.');
    await expect.poll(() => lastSaid(page)).toBe('Спершу прочитай.');
    await expect(page.locator('#ladder-count')).toHaveText('1 / 3');

    for (let i = 1; i < steps.length; i++) {
      await expect(rungs(page)).toHaveCount(i + 1);
      expect(await rungText(page, i)).toBe(steps[i]);
      // the letter this rung adds is marked
      await expect(rungs(page).nth(i).locator('.is-new')).toHaveText(steps[i].at(-1));
      await rungs(page).nth(i).getByRole('button').click();
      if (i < steps.length - 1) {
        await expect.poll(() => lastSaid(page)).toBe(steps[i]);
        await expect(hint(page)).toHaveText(`«${steps[i]}» ✓ Тепер додай «${steps[i + 1].at(-1)}» і читай нову сходинку.`);
      }
    }
    await expect(rungs(page)).toHaveCount(steps.length);
    await expect(rungs(page).last().locator('.ladder-picture')).toHaveAttribute('data-picture', PICTURES[word]);
    await expect(rungs(page).last().locator('.ladder-picture img.word-pic')).toBeVisible();
    await expect(hint(page)).toHaveText(`«${word}» ${PICTURES[word]} Правильно ⭐`);
    await expect.poll(() => lastSaid(page)).toBe(word);

    // a rung already read can be heard again; nothing else changes
    await rungs(page).nth(1).getByRole('button').click();
    await expect.poll(() => lastSaid(page)).toBe(steps[1]);
    await expect(rungs(page)).toHaveCount(steps.length);

    await page.getByRole('button', { name: 'Далі' }).click();
    await expect(page.locator('#ladder-count')).toHaveText('2 / 3');
    await expect(rungs(page)).toHaveCount(2);
    await expect(await statsRow(page, 'Читання', 'Слова')).toHaveText('1 слово');
  });

  test('a round of three words ends with praise; the voice never says a single sound', async ({ page }) => {
    await learn(page, THREE_WORDS);
    await page.goto('/#/reading/ladder');
    const read = [];
    for (let i = 1; i <= 3; i++) {
      await expect(page.locator('#ladder-count')).toHaveText(`${i} / 3`);
      read.push(await climb(page));
      if (i < 3) await page.getByRole('button', { name: 'Далі' }).click();
    }
    expect(read.sort()).toEqual(['коала', 'око', 'тато']);
    await expect(hint(page)).toHaveText(/^«(око|тато|коала)» .+ Молодець — прочитано 3 слова ⭐$/u);
    await expect.poll(() => lastSaid(page)).toBe('Молодець!');
    const all = await page.evaluate(() => window.__spoken);
    for (const said of all) expect(said).not.toMatch(/^[а-яіїєґ]\.?$/u);
    expect(all.filter((s) => s === 'Читай по сходинках.')).toHaveLength(1);
    await page.getByRole('button', { name: '🔁 Ще слова' }).click();
    await expect(page.locator('#ladder-count')).toHaveText('1 / 3');
  });

  test('works with the keyboard: focus moves to the new rung', async ({ page }) => {
    await learn(page, THREE_WORDS);
    await page.goto('/#/reading/ladder');
    const second = rungs(page).nth(1).getByRole('button');
    await second.focus();
    await page.keyboard.press('Enter');
    await expect(rungs(page)).toHaveCount(3);
    await expect(rungs(page).nth(2).getByRole('button')).toBeFocused();
    await expect(rungs(page).nth(1).getByRole('button')).toHaveAccessibleName(/прочитано$/);
    // a rung read before can be heard again, but it does not open another rung
    await second.click();
    await expect.poll(() => lastSaid(page)).toBe(await rungText(page, 1));
    await expect(rungs(page)).toHaveCount(3);
  });

  test('«Успіхи дитини» count syllables and words; «Усі» is shared with the syllables', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('abetka-reading-v1', JSON.stringify({ blend: 2, ladder: 5 }));
    });
    await expect(await statsRow(page, 'Читання', 'Склади')).toHaveText('2 склади');
    await expect(await statsRow(page, 'Читання', 'Слова')).toHaveText('5 слів');
    await page.goto('/#/reading/ladder');
    await readFrom(page, 'Усі літери');
    await expect(page.locator('#ladder-note')).toBeHidden();
    await page.getByRole('link', { name: 'Склади' }).click();
    await expect(sourceValue(page)).toHaveText('усі літери');
  });
});
