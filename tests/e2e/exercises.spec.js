import { expect, test } from './fixtures.js';
import { letterUrl, spoken, stubSpeech, traceLetter, watchAnimationsAndOpenTrace } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

test.describe('Exercises', () => {
  test('print-to-script morph ends with a success hint', async ({ page }) => {
    await page.goto(letterUrl('О'));
    await expect(page.locator('#hint-stage-1')).toHaveClass(/success-banner/, { timeout: 8000 });
    await expect(page.locator('#hint-text-1')).toHaveText('Це та сама буква «О»');
    await expect(page.locator('#btn-next-stage-1')).toHaveClass(/ready/);
    await expect(page.locator('#btn-play-pause-1')).toHaveAccessibleName('Ще раз');
  });

  test('pause updates the button icon and label', async ({ page }) => {
    await page.goto(letterUrl('О'));
    const btn = page.locator('#btn-play-pause-1');
    // the caption under the icon is the name (Label in Name)
    await expect(btn).toHaveAccessibleName('Пауза');
    await expect(btn.locator('.tool-label')).toHaveText('Пауза');
    await btn.click();
    await expect(btn).toHaveAccessibleName('Продовжити');
    await expect(btn.locator('.tool-label')).toHaveText('Продовжити');
    await expect(page.locator('#icon-play-pause-1')).toHaveText('▶️');
  });

  test('tracing uppercase А gives 3 stars and progress survives a reload', async ({ page }) => {
    await page.clock.install();
    await page.goto(letterUrl('А'));
    await watchAnimationsAndOpenTrace(page, 1);
    await traceLetter(page, { stage: 1, letter: 'А', caseKey: 'uppercase' });
    await expect(page.locator('#hint-text-1')).toContainText('Чудово! Ти написав велику писану «А» ⭐⭐⭐');
    await expect(page.locator('#stepper .step[data-step="upper"]')).toHaveClass(/done/);
    await page.reload();
    await expect(page.locator('#stepper .step[data-step="upper"]')).toHaveClass(/done/);
  });

  test('tracing from the wrong place shows a corrective hint', async ({ page }) => {
    await page.clock.install();
    await page.goto(letterUrl('А'));
    await watchAnimationsAndOpenTrace(page, 1);
    const box = await page.locator('#svg-stage-1').boundingBox();
    await page.mouse.move(box.x + box.width - 10, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 60, box.y + 60, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator('#hint-text-1')).toHaveText(/червоної крапки|повністю|точно|до кінця/);
  });

  test('find-the-pair game: 4 correct answers mark the step as done', async ({ page }) => {
    await page.goto(letterUrl('Л', 'game'));
    const correct = ['Л:script-upper', 'Л:script-lower', 'Л:print-upper', 'Л:print-lower'];
    for (const [i, key] of correct.entries()) {
      await page.locator(`[data-option-key="${key}"]`).click();
      await expect(page.locator('#game-feedback')).toHaveText('🌟 Молодець! Це правильна пара!');
      await expect(page.locator('#game-score')).toHaveText(String(i + 1));
      if (i < correct.length - 1) await page.locator('#btn-next-question').click();
    }
    await expect(page.locator('#stepper .step[data-step="game"]')).toHaveClass(/done/);
  });

  test('game: a wrong answer is not counted', async ({ page }) => {
    await page.goto(letterUrl('Л', 'game'));
    await page.locator('[data-option-key="Л:script-lower"]').click();
    await expect(page.locator('#game-feedback')).toContainText('Спробуй ще раз');
    await expect(page.locator('#game-score')).toHaveText('0');
  });

  test('words: a custom word is added and Latin input is rejected', async ({ page }) => {
    await page.goto(letterUrl('М', 'words'));
    await page.locator('#word-add summary').click();
    await page.locator('#word-add-input').fill('mama');
    await page.locator('#word-add-btn').click();
    await expect(page.locator('#word-add-msg')).toContainText('використовуй лише українські літери');

    await page.locator('#word-add-input').fill('мак');
    await page.locator('#word-add-input').press('Enter');
    await expect(page.locator('#word-add-msg')).toHaveText('Додано до твоїх слів.');
    await expect(page.locator('#heading-stage-4')).toHaveText('Слово «мак»');
    await page.reload();
    await expect(page.locator('#word-picker .word-chip.own', { hasText: 'мак' })).toBeVisible();
  });

  test('words: tracing the word «ма» to the end', async ({ page }) => {
    // opening «Обведи» may scroll the canvas into view: scroll instantly, so the stroke coordinates stay put
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(letterUrl('М', 'words'));
    await page.locator('#word-picker .word-chip', { hasText: /^ма$/ }).click();
    await page.locator('.mode-btn[data-stage="4"][data-mode="trace"]').click();
    // wait until the canvas stops moving (scrolling, the tracing size) before reading its coordinates
    await page.evaluate(() => new Promise((resolve) => {
      let last = '', same = 0;
      const tick = () => {
        const r = document.getElementById('svg-stage-4').getBoundingClientRect();
        const now = `${r.x},${r.y},${r.width},${r.height}`;
        same = now === last ? same + 1 : 0;
        last = now;
        if (same >= 5) resolve(); else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }));
    const strokes = await page.evaluate(async () => {
      const { buildWordItems, mergeContinuousStrokes } = await import('/js/geometry/joins.js');
      const el = document.getElementById('svg-stage-4');
      const ctm = el.getScreenCTM();
      return mergeContinuousStrokes(buildWordItems('ма')).map((st) => st.pts.map(([x, y]) => {
        const p = el.createSVGPoint(); p.x = x; p.y = y;
        const s = p.matrixTransform(ctm); return [s.x, s.y];
      }));
    });
    for (const pts of strokes) {
      await page.mouse.move(pts[0][0], pts[0][1]);
      await page.mouse.down();
      for (const [x, y] of pts.slice(1)) await page.mouse.move(x, y, { steps: 2 });
      await page.mouse.up();
    }
    await expect(page.locator('#hint-text-4')).toContainText('Чудово! Ти написав слово «ма»');
  });
});

test.describe('Speech', () => {
  test('a vowel name is spoken once: «буква А», not «буква Аа»', async ({ page }) => {
    // On Android speech starts after a short delay, so wait with expect.poll
    await page.goto(letterUrl('А', 'forms'));
    await page.locator('#reference-grid .form-card').first().click();
    await expect.poll(() => spoken(page)).toContain('Велика друкована буква А.');

    await page.goto(letterUrl('А', 'upper'));
    await expect(page.locator('#hint-stage-1')).toHaveClass(/success-banner/, { timeout: 8000 });
    await page.locator('#btn-speak-1').click();
    await expect.poll(() => spoken(page)).toContain('Це та сама буква А!');
    expect(await spoken(page)).not.toMatch(/Аа|А-а/);
  });

  test('the screen shows the letter itself («буква «Ж»»), the voice says its name («буква Же»)', async ({ page }) => {
    await page.goto(letterUrl('Ж', 'upper'));
    await expect(page.locator('#hint-stage-1')).toHaveClass(/success-banner/, { timeout: 8000 });
    await expect(page.locator('#hint-text-1')).toHaveText('Це та сама буква «Ж»');
    await page.locator('#btn-speak-1').click();
    await expect.poll(() => spoken(page)).toContain('Це та сама буква Же!');

    await page.goto(letterUrl('Ж', 'forms'));
    const desc = page.locator('#ref-active-desc');
    await expect(desc).toHaveText('Натисни на будь-яку картку з динаміком, щоб почути розповідь про букву «Ж».');
    // a tapped card: its description on the screen, its name in the voice
    await page.locator('#reference-grid .form-card').first().click();
    await expect(desc).toHaveText('Це велика друкована буква «Ж». Такі букви ми бачимо в книжках та на екрані.');
    await expect.poll(() => spoken(page)).toContain('Велика друкована буква Же.');
    await page.locator('#reference-grid .form-card').last().click();
    await expect(desc).toHaveText('Це маленька писана буква «ж». Саме так ми пишемо її ручкою в шкільному зошиті.');
  });

  test('muted sound says nothing and is remembered', async ({ page }) => {
    await page.goto(letterUrl('А', 'forms'));
    await page.locator('#btn-global-sound').click();
    await expect(page.locator('#btn-global-sound')).toHaveAttribute('aria-pressed', 'false');
    await page.evaluate(() => { window.__spoken.length = 0; });
    await page.locator('#reference-grid .form-card').first().click();
    expect(await spoken(page)).toBe('');
    await page.reload();
    await expect(page.locator('#btn-global-sound')).toHaveAttribute('aria-pressed', 'false');
  });
});
