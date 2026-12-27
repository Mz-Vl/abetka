import { test, expect } from './fixtures.js';
import { letterUrl, stubSpeech } from './helpers.js';

// «Літери» and «Математика» open on one template: «Продовжити» (or «Почати») on top, the exercises as tiles with a ⭐
// count, the grown-up's text folded away in «ℹ️ Для батьків». «Читання» has no home of its own: its tab continues.
test.beforeEach(async ({ page }) => stubSpeech(page));

test.describe('«Літери»', () => {
  test('a new pupil starts with «А»; afterwards «Продовжити» leads back to the letter and its step', async ({ page }) => {
    await page.goto('/#/');
    const cont = page.locator('#btn-continue');
    await expect(cont).toHaveText(/Почати з літери А/);
    // the letters come right after it, on the first screen of a phone too
    await expect(page.locator('#letter-groups-container .letter-chip-btn').first()).toBeInViewport();
    await cont.click();
    await expect(page).toHaveURL(/#\/letter\/%D0%90\/upper$/);
    await page.goto(letterUrl('М', 'lower'));
    await expect(page.locator('#active-letter-badge')).toHaveText('Мм');
    await page.getByRole('navigation', { name: 'Розділи' }).getByRole('link', { name: 'Літери' }).click();
    await expect(cont).toHaveText(/Продовжити: літера «М»/);
    await cont.click();
    await expect(page).toHaveURL(/\/lower$/);
  });

  test('the tiles: «Чистомовки», «Писані літери», «Письмо» and «Схожі літери» after the letters; no card of the reading any more', async ({ page }) => {
    await page.goto('/#/');
    const tiles = page.getByRole('navigation', { name: 'Ще з літерами' }).locator('.tile-name');
    await expect(tiles).toHaveText(['Чистомовки', 'Писані літери', 'Письмо', 'Вимова', 'Схожі літери']);
    await expect(page.locator('#tw-count-home')).toBeHidden();
    await expect(page.locator('#screen-home').getByRole('link', { name: '📖 Читати' })).toHaveCount(0);
    const letters = await page.locator('#letter-groups-container').boundingBox();
    const tilesBox = await page.getByRole('navigation', { name: 'Ще з літерами' }).boundingBox();
    expect(tilesBox.y).toBeGreaterThan(letters.y + letters.height);
  });
});

test.describe('«Математика»', () => {
  test('nine tiles, the digits first; a new pupil starts with the digit 1', async ({ page }) => {
    await page.goto('/#/math');
    const tiles = page.getByRole('navigation', { name: 'Вправи з математики' }).locator('.tile-name');
    await expect(tiles).toHaveText(['Цифри', 'Лічба', 'Сусіди числа', 'Фігури', 'Числовий промінь', 'Приклади', 'Порівняння', 'Склад числа', 'Таблиця Шульте']);
    await expect(page.locator('.tile-count:visible')).toHaveCount(0);
    const cont = page.locator('#btn-math-continue');
    await expect(cont).toHaveText(/Почати з цифри 1/);
    await cont.click();
    await expect(page).toHaveURL(/#\/math\/1$/);
  });

  test('«Продовжити» names the last exercise or digit and opens it', async ({ page }) => {
    const cont = page.locator('#btn-math-continue');
    await page.goto('/#/math/count');
    await expect(page.locator('#count-pad')).toBeVisible();
    await page.goto('/#/math');
    await expect(cont).toHaveText(/Продовжити: Лічба/);
    await cont.click();
    await expect(page).toHaveURL(/#\/math\/count$/);
    await page.goto('/#/math/3');
    await expect(page.locator('#heading-stage-digit')).toHaveText('Цифра 3');
    await page.goto('/#/math');
    await expect(cont).toHaveText(/Продовжити: цифра 3/);
    await page.reload();
    await expect(cont).toHaveAttribute('href', '#/math/3');
  });

  test('the grown-up’s text is folded away and opens on a tap', async ({ page }) => {
    await page.goto('/#/math');
    const about = page.locator('#screen-math .about-card');
    await expect(about.getByText('Жабка стрибає по числах')).toBeHidden();
    await about.getByText('ℹ️ Для батьків: що тут є').click();
    await expect(about.getByText('Жабка стрибає по числах')).toBeVisible();
    await expect(about.locator('dt')).toHaveCount(9);
  });

  test('on a wide screen the nine tiles stand in one row', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a desktop layout');
    await page.goto('/#/math');
    const tops = await page.locator('#screen-math .tile').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
  });
});

test.describe('«Читання»', () => {
  test('the tab continues: it opens the exercise read last, also after a reload', async ({ page }) => {
    const tab = page.getByRole('navigation', { name: 'Розділи' }).getByRole('link', { name: 'Читання' });
    await page.goto('/#/');
    await expect(tab).toHaveAttribute('href', '#/reading');
    await page.goto('/#/reading/ladder');
    await expect(page.locator('#ladder-count')).toBeVisible();
    await page.goto('/#/math');
    await page.reload();
    await expect(tab).toHaveAttribute('href', '#/reading/ladder');
    await tab.click();
    await expect(page).toHaveURL(/#\/reading\/ladder$/);
  });
});
