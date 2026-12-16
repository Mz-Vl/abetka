import { expect, test } from '@playwright/test';
import { letterUrl, spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const SAY = '/#/say';
const hint = (page) => page.locator('#hint-text-tw');
const lines = (page) => page.locator('#tw-lines .tw-line');
const states = (page) => lines(page).evaluateAll((els) => els.map((el) => el.dataset.state));
const repeated = (page) => page.locator('#btn-tw-repeated');
const NOW_YOU = 'Тепер ти! Повтори вголос 🗣';

/** Says the rhyme to the end: each line, then the whole of it. */
async function sayAll(page) {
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
    await expect(page).toHaveTitle('Чистомовка на М · Абетка · Першачок');
    await expect(page.locator('#tw-chips .tw-chip')).toHaveCount(18);
    await expect(page.locator('#tw-chips .tw-chip').first()).toHaveAttribute('aria-pressed', 'true');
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
    await expect(page.locator('#tw-chips .tw-chip[data-letter="М"]')).toHaveClass(/done/);
    await expect(page.locator('#tw-chips .tw-chip[data-letter="М"]')).toHaveAttribute('aria-label', 'Чистомовка на М, повторено');

    await page.locator('#btn-next-tw').click();
    await expect(page).toHaveURL(/#\/say\/%D0%BD$/);
    await expect(page.locator('#tw-title')).toHaveText('Нн');
    await expect(page).toHaveTitle('Чистомовка на Н · Абетка · Першачок');
    await page.goto('/#/');
    await expect(page.locator('#tw-count-home')).toHaveText('Повторено чистомовок: 1 з 18 ⭐');
  });

  test('«Далі» skips the rhymes already said', async ({ page }) => {
    await page.goto(SAY);
    const order = await page.locator('#tw-chips .tw-chip').evaluateAll((els) => els.map((el) => el.dataset.letter));
    await page.goto(`${SAY}/${order[1].toLowerCase()}`);
    await expect(page.locator('#tw-title')).toHaveText(`${order[1]}${order[1].toLowerCase()}`);
    await sayAll(page);
    await page.goto(`${SAY}/${order[0].toLowerCase()}`);
    await expect(page.locator('#tw-title')).toHaveText(`${order[0]}${order[0].toLowerCase()}`);
    await sayAll(page);
    await page.locator('#btn-next-tw').click();
    // the second one is done already: the third
    await expect(page.locator('#tw-title')).toHaveText(`${order[2]}${order[2].toLowerCase()}`);
  });

  test('#/say opens the rhyme left last', async ({ page }) => {
    await page.goto(`${SAY}/р`);
    await expect(page.locator('#tw-title')).toHaveText('Рр');
    await page.goto('/#/');
    await page.locator('#btn-open-tw').click();
    await expect(page).toHaveURL(/#\/say$/);
    await expect(page.locator('#tw-title')).toHaveText('Рр');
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

  test('the letter screen has a «🗣 Чистомовка» button for letters with a rhyme', async ({ page }) => {
    await page.goto(letterUrl('Г'));
    const btn = page.getByRole('link', { name: '🗣 Чистомовка' });
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAttribute('href', '#/say/%D0%B3');
    await btn.click();
    await expect(page.locator('#tw-title')).toHaveText('Гг');
    await page.goto(letterUrl('А'));
    await expect(page.locator('#screen-letter h1').first()).toBeVisible();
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
