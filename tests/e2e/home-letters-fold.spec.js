import { expect, test } from './fixtures.js';

const toggle = (page) => page.locator('#btn-letters-toggle');
const chips = (page) => page.locator('#letter-groups-container .letter-chip-btn:visible');
const setLast = (page, letter) => page.evaluate((l) => {
  const s = JSON.parse(localStorage.getItem('abetka-settings-v1') || '{}');
  localStorage.setItem('abetka-settings-v1', JSON.stringify({ ...s, lastLetter: l }));
}, letter);

test.describe('Home: the letters card is folded to where the child is; «Усі літери (33)» unfolds it', () => {
  test('a new pupil sees stage 1; unfolded — all 33 letters and the legend; it stays unfolded', async ({ page }) => {
    await page.goto('/#/');
    await expect(toggle(page)).toHaveText('Усі літери (33)▾');
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(chips(page)).toHaveText(['А', 'О', 'У', 'И', 'І', 'М', 'Н']);
    await expect(page.locator('#home-letters .letter-group-label:visible')).toHaveText(['Етап 1 · Перші голосні та сонорні']);
    await expect(page.locator('#home-letters .type-legend')).toBeHidden();
    // the exercises are on the first screen of a phone
    const tiles = await page.getByRole('navigation', { name: 'Ще з літерами' }).boundingBox();
    expect(tiles.y).toBeLessThan(page.viewportSize().height);

    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle(page)).toHaveText('Згорнути▾');
    await expect(chips(page)).toHaveCount(33);
    await expect(page.locator('#home-letters .type-legend')).toBeVisible();
    await page.reload();
    await expect(chips(page)).toHaveCount(33);
    await toggle(page).click();
    await expect(chips(page)).toHaveCount(7);
  });

  test('by NUSH the stage of the last letter is shown; А–Я — 8 letters from it', async ({ page }) => {
    await page.goto('/#/');
    await setLast(page, 'Ш');
    await page.reload();
    await expect(page.locator('#home-letters .letter-group-label:visible')).toHaveText([/^Етап 3 · /]);
    await expect(chips(page)).toHaveText(['Д', 'З', 'Б', 'Г', 'Ґ', 'Ч', 'Х', 'Ж', 'Ш']);
    await page.locator('#home-letters [data-grouping="alphabet"]').click();
    await expect(chips(page)).toHaveText(['Х', 'Ц', 'Ч', 'Ш', 'Щ', 'Ь', 'Ю', 'Я']);
    await setLast(page, 'В');
    await page.reload();
    await expect(chips(page)).toHaveText(['Б', 'В', 'Г', 'Ґ', 'Д', 'Е', 'Є', 'Ж']);
  });
});
