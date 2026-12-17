import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

/** М, А, Л, И, О make exactly three words: мама, лама, мило. */
async function learn(page, letters) {
  await page.addInitScript((list) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const data = Object.fromEntries(list.map((ch) => [ch, { upper: 3, lower: 0, game: [] }]));
    localStorage.setItem('abetka-progress-v1', JSON.stringify(data));
  }, letters);
}

const options = (page) => page.locator('#pic-options .pic-option');

/** How many of the images in the options have loaded and have a size. */
const loadedImages = (page) => page.locator('#pic-options img.word-pic').evaluateAll(
  (imgs) => imgs.filter((img) => img.complete && img.naturalWidth > 0).length,
);

test.describe('reading: drawn word pictures', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('the picture options are drawings that load, decorative to a screen reader; the emoji stays as data', async ({ page }) => {
    await learn(page, ['М', 'А', 'Л', 'И', 'О']);
    await page.goto('/#/reading/pictures');
    await expect(options(page)).toHaveCount(3);
    await expect.poll(() => loadedImages(page)).toBe(3);
    for (const img of await page.locator('#pic-options img.word-pic').all()) {
      await expect(img).toHaveAttribute('alt', '');
      await expect(img).toHaveAttribute('src', /^img\/words\/[a-z]+\.svg$/);
    }
    for (const option of await options(page).all()) await expect(option).toHaveAttribute('data-picture', /\S/);
    // the button's name does not give the word away
    await expect(options(page).first()).toHaveAccessibleName('Картинка 1');
  });

  test('when the drawings cannot load, the emoji is shown in their place', async ({ page }) => {
    await page.route('**/img/words/**', (route) => route.abort());
    await learn(page, ['М', 'А', 'Л', 'И', 'О']);
    await page.goto('/#/reading/pictures');
    await expect(options(page)).toHaveCount(3);
    for (const option of await options(page).all()) {
      const emoji = await option.getAttribute('data-picture');
      await expect(option).toHaveText(emoji);
      await expect(option.locator('img')).toHaveCount(0);
    }
  });

  test('an own word with an emoji that has no drawing keeps the emoji; one with a drawn emoji gets the drawing', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('own-seeded')) return;
      sessionStorage.setItem('own-seeded', '1');
      localStorage.setItem('abetka-reading-own-v1', JSON.stringify({ syllables: [], words: [{ word: 'море', picture: '🌊' }, { word: 'котик', picture: '🐱' }] }));
      localStorage.setItem('abetka-settings-v1', JSON.stringify({ readingLetters: 'own' }));
    });
    await page.goto('/#/reading/pictures');
    await expect(page.locator('#pic-count')).toHaveText('1 / 2');
    const seen = [];
    for (let i = 0; i < 2; i++) {
      const word = await page.locator('#pic-word').textContent();
      seen.push(word);
      const right = page.locator(`#pic-options .pic-option[data-word="${word}"]`);
      if (word === 'море') {
        await expect(right).toHaveText('🌊');
        await expect(right.locator('img')).toHaveCount(0);
      } else {
        await expect(right.locator('img.word-pic')).toHaveAttribute('src', 'img/words/kit.svg');
      }
      await right.click();
      if (i < 1) await page.getByRole('button', { name: 'Далі' }).click();
    }
    expect(seen.sort()).toEqual(['котик', 'море']);
  });

  test('the sentence picture is the drawing of the same emoji', async ({ page }) => {
    await page.goto('/#/reading/sentences');
    const words = page.locator('#sent-words .sent-word');
    await expect(words.first()).toBeVisible();
    const n = await words.count();
    for (let i = 0; i < n; i++) await words.nth(i).click();
    const pic = page.locator('#sent-picture');
    await expect(pic).toBeVisible();
    const emoji = await pic.getAttribute('data-picture');
    expect(emoji).toBeTruthy();
    // drawn or not, something is shown: an image that loaded, or the emoji itself
    const img = pic.locator('img.word-pic');
    if (await img.count()) await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
    else await expect(pic).toHaveText(emoji);
  });
});
