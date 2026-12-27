import { expect, test } from './fixtures.js';
import { settings, stubSpeech } from './helpers.js';

// The settings of an exercise are for the grown-up: folded into one line that names them, so the task comes first.
test.beforeEach(async ({ page }) => stubSpeech(page));

const screens = [
  ['«Письмо»', '/#/write', 'Літери · А · А–Я · 👀 Бачу', '#wr-target'],
  ['«Писані літери»', '/#/script', 'Аа · А–Я', '#sf-target'],
  ['«Таблиця Шульте»', '/#/math/schulte', 'Вперед · по 1', '#schulte-grid'],
  ['«Туди й назад»', '/#/speech/mirror', 'Ш · Пари', '#sm-stage'],
  ['«Слово з кінця»', '/#/speech/word', 'З моїми звуками', '#bc-stage'],
  ['«Будуємо збіг»', '/#/speech/cluster', 'ШК', '#cl-stage'],
  ['«Не губимо звук»', '/#/speech/sound', 'Ш · Скажи слово', '#ss-stage'],
];

for (const [name, url, line, task] of screens) {
  test(`${name}: the settings are one folded line that names them; a tap opens them`, async ({ page }) => {
    await page.goto(url);
    const fold = page.locator('.screen:not([hidden]) details.ex-settings');
    await expect(fold).not.toHaveAttribute('open', '');
    await expect(fold.locator('summary')).toHaveText(`⚙️Налаштування: ${line}`);
    await expect(fold.locator('.segmented-btn').first()).toBeHidden();
    // one line, above the task (on a wide screen the table of «Шульте» stands in the left column)
    const summary = await fold.locator('summary').boundingBox();
    expect(summary.height).toBeLessThan(48);
    const box = await page.locator(task).boundingBox();
    expect(box.y > summary.y || box.x + box.width < summary.x).toBe(true);
    await fold.locator('summary').click();
    await expect(fold.locator('.segmented-btn').first()).toBeVisible();
  });
}

test('«Письмо»: the line follows the settings, and leaves out what is not for this mode', async ({ page }) => {
  await page.goto('/#/write');
  const fold = await settings(page);
  const line = fold.locator('[data-settings-sum]');
  await fold.getByRole('button', { name: 'Слова', exact: true }).click();
  // the letters' case and order are not for words; where to write is
  await expect(line).toHaveText('Слова · ▦ Клітинки · 👀 Бачу');
  await fold.getByRole('button', { name: '👂 На слух' }).click();
  await expect(line).toHaveText('Слова · ▦ Клітинки · 👂 На слух');
  // it stays so after a reload, folded
  await page.reload();
  await expect(page.locator('#wr-settings')).not.toHaveAttribute('open', '');
  await expect(page.locator('#wr-settings [data-settings-sum]')).toHaveText('Слова · ▦ Клітинки · 👂 На слух');
});

test('a phone: in «Письмо» the sheet starts in the top half of the screen', async ({ page }) => {
  test.skip(page.viewportSize().width > 500, 'a phone');
  await page.goto('/#/write');
  await page.evaluate(() => window.scrollTo(0, 0));
  const sheet = await page.locator('#svg-write').boundingBox();
  expect(sheet.y).toBeLessThan(page.viewportSize().height / 2);
});
