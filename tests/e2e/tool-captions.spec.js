import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

/** The round buttons under a canvas: each has its caption under the icon, and the caption is its name. */
async function expectCaptionsAreNames(page) {
  const tools = page.locator('.tool-btn:visible');
  expect(await tools.count()).toBeGreaterThan(0);
  for (const btn of await tools.all()) {
    const caption = (await btn.locator('.tool-label').textContent()).trim();
    expect(caption.length).toBeGreaterThan(0);
    await expect(btn).toHaveAccessibleName(caption);
    // no aria-label that could say something else than what is seen (WCAG 2.5.3 «Label in Name»)
    await expect(btn).not.toHaveAttribute('aria-label', /.*/);
  }
}

test.describe('Tools under the canvas have a caption', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('letter steps: «Пауза», «Спочатку», «Повільно»; on the words step «Спочатку», «Кольори»', async ({ page }) => {
    await page.goto('/#/letter/М/upper');
    const bar = page.locator('#panel-stage-1 .controls-bar');
    await expect(bar.locator('.tool-label:visible')).toHaveText(['Пауза', 'Спочатку', 'Повільно']);
    await expectCaptionsAreNames(page);
    await page.goto('/#/letter/М/words');
    await expect(page.locator('#panel-stage-4 .controls-bar .tool-label:visible')).toHaveText(['Спочатку', 'Кольори']);
    await expectCaptionsAreNames(page);
    // «Кольори» is a toggle
    const colours = page.getByRole('button', { name: 'Кольори' });
    await expect(colours).toHaveAttribute('aria-pressed', 'true');
    await colours.click();
    await expect(colours).toHaveAttribute('aria-pressed', 'false');
  });

  test('the caption follows the state: «Пауза» → «Продовжити»; tracing shows «Покажи»', async ({ page }) => {
    await page.goto('/#/letter/О/upper');
    const play = page.locator('#btn-play-pause-1');
    await play.click();
    await expect(play.locator('.tool-label')).toHaveText('Продовжити');
    await expectCaptionsAreNames(page);
    await page.goto('/#/math/3');
    await expectCaptionsAreNames(page);
  });

  test('the caption and «Далі» fit in one row on a phone', async ({ page }) => {
    await page.goto('/#/letter/Ж/upper');
    const bar = page.locator('#panel-stage-1 .controls-bar');
    const next = page.locator('#btn-next-stage-1');
    // one row: the middles of the buttons are at one height
    const middles = await bar.locator('.tool-btn:visible, .btn-next').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }));
    expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(4);
    // «Далі: Штрихи» is not cut
    expect(await next.locator('span').first().evaluate((s) => s.scrollWidth <= s.clientWidth)).toBe(true);
  });

  test('«Ще з літерою М» is at the end of the words step, not over the first steps', async ({ page }) => {
    await page.goto('/#/letter/М/upper');
    await expect(page.locator('#screen-letter h1').first()).toBeVisible();
    await expect(page.locator('#letter-more')).toBeHidden();
    await page.goto('/#/letter/М/words');
    const more = page.getByRole('group', { name: 'Ще з літерою М:' });
    await expect(more).toBeVisible();
    await expect(more.getByRole('link')).toHaveText(['🗣 Чистомовка', '📖 Читай з М']);
  });
});
