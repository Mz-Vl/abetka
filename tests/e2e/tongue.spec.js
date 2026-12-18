import { expect, test } from './fixtures.js';
import { letterUrl, spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const SAY = '/#/say';
const hint = (page) => page.locator('#hint-text-tw');
const lines = (page) => page.locator('#tw-lines .tw-line');
const states = (page) => lines(page).evaluateAll((els) => els.map((el) => el.dataset.state));
const repeated = (page) => page.locator('#btn-tw-repeated');
const rhymes = (page) => page.locator('#tw-rhymes .tw-rhyme');
const chip = (page, letter) => page.locator(`#tw-chips .tw-chip[data-letter="${letter}"]`);
const NOW_YOU = 'Тепер ти! Повтори вголос 🗣';

/** Says the rhyme to the end: each line, then the whole of it. */
async function sayAll(page) {
  // (the rhyme just opened is in place once the child is asked to say it)
  await expect(hint(page)).toHaveText(NOW_YOU);
  const n = await lines(page).count();
  for (let i = 0; i <= n; i++) {
    await expect(hint(page)).toHaveText(NOW_YOU);
    await repeated(page).click();
  }
}

test.describe('Letters: чистомовки', () => {
  test('opens from the home screen with the first rhyme: the voice says the first line slowly, then it is the child’s turn', async ({ page }) => {
    await page.goto('/#/');
    await expect(page.locator('#tw-count-home')).toBeHidden();
    await page.locator('#btn-open-tw').click();
    await expect(page).toHaveURL(/#\/say$/);
    await expect(page.getByRole('heading', { name: 'Повторюй за мною' })).toBeVisible();
    await expect(page.locator('[data-nav="home"]')).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle('Чистомовка на М, 1 з 5 · Літери · Першачок');
    await expect(page.locator('#tw-chips .tw-chip')).toHaveCount(18);
    await expect(page.locator('#tw-chips .tw-chip').first()).toHaveAttribute('aria-pressed', 'true');
    // five rhymes for the sound, the first one open
    await expect(page.getByRole('group', { name: 'Чистомовки на М' })).toBeVisible();
    await expect(rhymes(page)).toHaveText(['1', '2', '3', '4', '5']);
    expect(await rhymes(page).evaluateAll((els) => els.map((el) => el.getAttribute('aria-pressed')))).toEqual(['true', 'false', 'false', 'false', 'false']);
    await expect(rhymes(page).first()).toHaveAttribute('aria-label', 'Чистомовка 1 з 5');
    await expect(page.locator('#tw-title')).toHaveText('Мм');
    await expect(lines(page)).toHaveText(['Ма-ма-ма — в нас іде зима.', 'Му-му-му — молочка кому?', 'Ми-ми-ми — руки миємо ми.']);
    // the sound is marked
    await expect(lines(page).first().locator('.tw-mark')).toHaveText(['М', 'м', 'м', 'м']);
    expect(await states(page)).toEqual(['active', 'later', 'later']);
    // (a blank phrase is the sound unlocked by the first tap)
    const said = () => page.evaluate(() => window.__spoken.filter((t) => t.trim()).join(' | '));
    await expect.poll(said).toBe('Ма, | ма, | ма — | в нас іде зима.');
    expect(await page.evaluate(() => [...new Set(window.__rates.filter((r, i) => window.__spoken[i].trim()))])).toEqual([0.82]);
    await expect(hint(page)).toHaveText(NOW_YOU);
    await expect(repeated(page)).toHaveClass(/ready/);
    await expect(page.locator('#btn-next-tw')).toBeHidden();
  });

  test('«Тепер ти!» only when the voice has finished', async ({ page }) => {
    await page.addInitScript(() => {
      // the voice ends a phrase only when the test says so
      window.__held = [];
      const speak = window.speechSynthesis.speak;
      window.speechSynthesis.speak = (u) => {
        const onend = u.onend;
        u.onend = null;
        speak.call(window.speechSynthesis, u);
        window.__held.push(() => onend?.());
      };
    });
    await page.goto(SAY);
    await expect.poll(() => page.evaluate(() => window.__held.length)).toBe(1);
    await expect(hint(page)).toHaveText('Послухай рядок і повтори його вголос.');
    await expect(repeated(page)).not.toHaveClass(/ready/);
    // the line is said in parts: each one ends, then the next starts
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => window.__held.shift()());
      if (i < 3) await expect.poll(() => page.evaluate(() => window.__held.length)).toBe(1);
    }
    await expect(hint(page)).toHaveText(NOW_YOU);
    await expect(repeated(page)).toHaveClass(/ready/);
  });

  test('line by line, then the whole rhyme; then it is counted and «Далі» goes on', async ({ page }) => {
    await page.goto(SAY);
    await expect(hint(page)).toHaveText(NOW_YOU);
    await repeated(page).click();
    expect(await states(page)).toEqual(['done', 'active', 'later']);
    await expect.poll(() => spoken(page)).toContain('Му, | му, | му — | молочка кому?');
    await expect(hint(page)).toHaveText(NOW_YOU);
    await repeated(page).click();
    await expect(hint(page)).toHaveText(NOW_YOU);
    await repeated(page).click();
    // the whole rhyme
    expect(await states(page)).toEqual(['all', 'all', 'all']);
    await expect(page.locator('#btn-tw-listen')).toHaveText('🔊 Усю');
    await expect.poll(() => spoken(page)).toContain('в нас іде зима. | Му, | му, | му — | молочка кому? | Ми,');
    await expect(hint(page)).toHaveText(NOW_YOU);
    await repeated(page).click();
    await expect(hint(page)).toHaveText('Чудово! Чистомовку повторено ⭐');
    await expect(repeated(page)).toBeHidden();
    await expect.poll(() => spoken(page)).toContain('Чудово! | Чистомовку повторено.');
    // one rhyme of five: the number is ticked, the letter only has a dot
    await expect(rhymes(page).first()).toHaveClass(/done/);
    await expect(rhymes(page).first()).toHaveAttribute('aria-label', 'Чистомовка 1 з 5, повторено');
    await expect(rhymes(page).nth(1)).not.toHaveClass(/done/);
    await expect(chip(page, 'М')).toHaveClass(/some/);
    await expect(chip(page, 'М')).not.toHaveClass(/done/);
    await expect(chip(page, 'М')).toHaveAttribute('aria-label', 'Мм: чистомовки на М, повторено 1 з 5');
    await expect(chip(page, 'Н')).toHaveAttribute('aria-label', 'Нн: чистомовки на Н');

    // the next rhyme of the same sound
    await page.locator('#btn-next-tw').click();
    await expect(page).toHaveURL(/#\/say\/%D0%BC\/2$/);
    await expect(page.locator('#tw-title')).toHaveText('Мм');
    await expect(lines(page)).toHaveText(['Мо-мо-мо — ми в садок ідемо.', 'Ме-ме-ме — мама нас обійме.']);
    await expect(page).toHaveTitle('Чистомовка на М, 2 з 5 · Літери · Першачок');
    await expect(rhymes(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => spoken(page)).toContain('Мо, | мо, | мо — | ми в садок ідемо.');
    await page.goto('/#/');
    await expect(page.locator('#tw-count-home')).toHaveText('⭐ 1 з 90');
  });

  test('«Далі» skips the rhymes already said; after the last rhyme of a sound — the next sound', async ({ page }) => {
    await page.goto(`${SAY}/м/3`);
    await expect(lines(page).first()).toHaveText('Ам-ам-ам — мед я з’їм сам.');
    await sayAll(page);
    await page.goto(`${SAY}/м/2`);
    await sayAll(page);
    await page.locator('#btn-next-tw').click();
    // the third one is done already: the fourth
    await expect(page).toHaveURL(/#\/say\/%D0%BC\/4$/);
    await sayAll(page);
    await page.locator('#btn-next-tw').click();
    await expect(page).toHaveURL(/#\/say\/%D0%BC\/5$/);
    await sayAll(page);
    await page.locator('#btn-next-tw').click();
    // the first one is left
    await expect(page).toHaveURL(/#\/say\/%D0%BC\/1$/);
    await sayAll(page);
    // all five said: the letter is ticked, and «Далі» goes to the next sound
    await expect(chip(page, 'М')).toHaveClass(/done/);
    await expect(chip(page, 'М')).not.toHaveClass(/some/);
    await expect(chip(page, 'М')).toHaveAttribute('aria-label', 'Мм: чистомовки на М, повторено 5 з 5');
    await expect(page.locator('#tw-rhymes .tw-rhyme.done')).toHaveCount(5);
    const order = await page.locator('#tw-chips .tw-chip').evaluateAll((els) => els.map((el) => el.dataset.letter));
    await page.locator('#btn-next-tw').click();
    await expect(page.locator('#tw-title')).toHaveText(`${order[1]}${order[1].toLowerCase()}`);
    await expect(rhymes(page).first()).toHaveAttribute('aria-pressed', 'true');
  });

  test('a letter opens on its first rhyme not said yet; a number button opens that rhyme', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('abetka-tongue-v1')) localStorage.setItem('abetka-tongue-v1', JSON.stringify({ done: { 'Р1': 1, 'Р2': 3 } }));
    });
    await page.goto(`${SAY}/р`);
    await expect(rhymes(page).nth(2)).toHaveAttribute('aria-pressed', 'true');
    await expect(lines(page)).toHaveText(['Ар-ар-ар — ось летить комар.', 'Ор-ор-ор — співає дитячий хор.']);
    await expect(page.locator('#tw-rhymes .tw-rhyme.done')).toHaveText(['1', '2']);
    await rhymes(page).nth(4).click();
    await expect(page).toHaveURL(/#\/say\/%D1%80\/5$/);
    await expect(lines(page).first()).toHaveText('Ур-ур-ур — кіт муркоче: мур-мур.');
    await expect(hint(page)).toHaveText(NOW_YOU);
    await expect.poll(() => spoken(page)).toContain('Ур, | ур, | ур — | кіт муркоче: мур-мур.');
    // the open one again: nothing changes
    await rhymes(page).nth(4).click();
    await expect(page).toHaveURL(/#\/say\/%D1%80\/5$/);
    // a number there is not: the letter
    await page.goto(`${SAY}/р/9`);
    await expect(rhymes(page).nth(2)).toHaveAttribute('aria-pressed', 'true');
  });

  test('a rhyme said before there were five a letter counts as the letter’s first one', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('abetka-tongue-v1')) localStorage.setItem('abetka-tongue-v1', JSON.stringify({ done: { 'М': 2 } }));
    });
    await page.goto(SAY);
    await expect(rhymes(page).first()).toHaveClass(/done/);
    await expect(rhymes(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(chip(page, 'М')).toHaveAttribute('aria-label', 'Мм: чистомовки на М, повторено 1 з 5');
  });

  test('with every rhyme said «Далі» simply goes on to the next one', async ({ page }) => {
    await page.goto(SAY);
    const ids = await page.evaluate(async () => (await import('./js/data/tongue-twisters.js')).TWISTERS.map((t) => t.id));
    await page.evaluate((all) => localStorage.setItem('abetka-tongue-v1', JSON.stringify({ done: Object.fromEntries(all.map((id) => [id, 1])) })), ids);
    await page.goto(`${SAY}/м/5`);
    await page.reload();
    await expect(page.locator('#tw-chips .tw-chip.done')).toHaveCount(18);
    await sayAll(page);
    await page.locator('#btn-next-tw').click();
    await expect(page).toHaveURL(/#\/say\/%D0%BD\/1$/);
  });

  test('#/say opens the rhyme left last', async ({ page }) => {
    await page.goto(`${SAY}/р/4`);
    await expect(page.locator('#tw-title')).toHaveText('Рр');
    await page.goto('/#/');
    await page.locator('#btn-open-tw').click();
    await expect(page).toHaveURL(/#\/say$/);
    await expect(page.locator('#tw-title')).toHaveText('Рр');
    await expect(rhymes(page).nth(3)).toHaveAttribute('aria-pressed', 'true');
    await expect(lines(page).first()).toHaveText('Ри-ри-ри — веселки кольори.');
  });

  test('a chip opens its rhyme; a tap on a line says it without moving on', async ({ page }) => {
    await page.goto(SAY);
    await page.locator('#tw-chips .tw-chip[data-letter="Р"]').click();
    await expect(page).toHaveURL(/#\/say\/%D1%80$/);
    await expect(page.locator('#tw-title')).toHaveText('Рр');
    await expect(hint(page)).toHaveText(NOW_YOU);
    await lines(page).nth(2).click();
    await expect.poll(() => spoken(page)).toContain('Ри, | ри, | ри — | сонце з-за гори.');
    expect(await states(page)).toEqual(['active', 'later', 'later']);
  });

  test('the letter screen has a «🗣 Чистомовка» button for letters with a rhyme: on its last step, not the first', async ({ page }) => {
    await page.goto(letterUrl('Г'));
    await expect(page.locator('#screen-letter h1').first()).toBeVisible();
    await expect(page.getByRole('link', { name: '🗣 Чистомовка' })).toBeHidden();
    await page.goto(letterUrl('Г', 'words'));
    await expect(page.getByRole('group', { name: 'Ще з літерою Г:' })).toBeVisible();
    const btn = page.getByRole('link', { name: '🗣 Чистомовка' });
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAttribute('href', '#/say/%D0%B3');
    await btn.click();
    await expect(page.locator('#tw-title')).toHaveText('Гг');
    await page.goto(letterUrl('А', 'words'));
    await expect(page.locator('#heading-stage-4')).toBeVisible();
    await expect(page.locator('#btn-say-letter')).toBeHidden();
    // no rhyme for «А», but reading with it is still offered
    await expect(page.getByRole('link', { name: '📖 Читай з А' })).toBeVisible();
  });

  test('with the sound off it is the child’s turn at once', async ({ page }) => {
    await page.goto('/#/settings');
    await page.locator('[data-sound="off"]').click();
    await page.goto(SAY);
    await expect(hint(page)).toHaveText(NOW_YOU);
    await expect(repeated(page)).toHaveClass(/ready/);
  });
});
