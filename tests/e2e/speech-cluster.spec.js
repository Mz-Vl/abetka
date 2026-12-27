import { expect, settled, test } from './fixtures.js';
import { spoken, stubSpeech } from './helpers.js';

const stage = (page) => page.locator('#cl-stage');

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  // recorded sounds: noted in order, each «ends» at once
  await page.addInitScript(() => {
    window.__played = [];
    window.Audio = class {
      constructor(src) { this.src = src; }
      play() { window.__played.push(this.src); setTimeout(() => this.onended?.(), 10); return Promise.resolve(); }
      pause() {}
    };
  });
});

test.describe('«Вимова»: «Будуємо збіг» — consonants together, step by step', () => {
  test('opens from «Вимова» with a cluster of the child’s sounds (шк for ш); the settings line names it', async ({ page }) => {
    await page.goto('/#/speech');
    await page.locator('#btn-open-cluster').click();
    await settled(page);
    await expect(page).toHaveURL(/#\/speech\/cluster$/);
    await expect(page).toHaveTitle('Будуємо збіг · Літери · Першачок');
    await expect(page.locator('#cl-settings .ex-settings-sum')).toHaveText('ШК');
    await expect(stage(page)).toHaveAttribute('data-kind', 'apart');
    await expect(stage(page)).toHaveAttribute('data-text', 'шка');
    // the clusters with the child's sounds first
    await page.locator('#cl-settings summary').click();
    await expect(page.locator('#cl-clusters .cl-chip').first()).toHaveText('ШК');
    await page.locator('#cl-clusters').getByRole('button', { name: 'Збіг ТР' }).click();
    await expect(page).toHaveURL(/#\/speech\/cluster\/%D1%82%D1%80$/);
    await expect(page.locator('#cl-settings .ex-settings-sum')).toHaveText('ТР');
    await expect(stage(page)).toHaveAttribute('data-text', 'тра');
  });

  test('ст: с · та → ссс-та → ста → ста-сто-сту-сти → стіл, місто, міст…; the sounds alone are the recordings', async ({ page }) => {
    await page.goto('/#/speech/cluster/ст');
    await settled(page);
    await expect(page.locator('#cl-count')).toHaveText('1 / 10');
    // apart: «с», a pause, then the voice says «та»
    await expect(page.locator('#cl-dir')).toHaveText('Окремо');
    await expect(stage(page).locator('.cl-group')).toHaveText(['С', 'ТА']);
    await expect(stage(page).locator('.cl-gap')).toHaveText('·');
    await expect.poll(() => page.evaluate(() => window.__played)).toEqual(['sounds/s.mp3']);
    await expect.poll(() => page.evaluate(() => window.__spoken.at(-1))).toBe('та');

    // held: the long «ссс», then the whole «ста»
    await page.locator('#btn-cl-clean').click();
    await expect(page.locator('#cl-dir')).toHaveText('Протягни');
    await expect(stage(page).locator('.is-stretched')).toHaveText('ССС');
    await expect.poll(() => page.evaluate(() => window.__played.length)).toBe(2);
    await expect.poll(() => page.evaluate(() => window.__spoken.at(-1))).toBe('ста');

    await page.locator('#btn-cl-next').click();
    await expect(page.locator('#cl-dir')).toHaveText('Разом');
    await expect(stage(page)).toHaveAttribute('data-text', 'ста');
    await page.locator('#btn-cl-next').click();
    await expect(page.locator('#cl-dir')).toHaveText('Разом з голосними');
    await expect(stage(page)).toHaveClass(/is-long/);
    await expect.poll(async () => (await spoken(page)).replace(/ \| /g, ' ')).toContain('ста, сто, сту, сти');

    // words: the cluster lit, its place named
    await page.locator('#btn-cl-next').click();
    await expect(page.locator('#cl-dir')).toHaveText('У слові · СТ на початку');
    await expect(stage(page).locator('.is-cluster')).toHaveText(['С', 'Т']);
    await expect.poll(() => page.evaluate(() => window.__spoken.at(-1))).toBe('стіл');
    await page.locator('#btn-cl-next').click();
    await page.locator('#btn-cl-next').click();
    await expect(page.locator('#cl-dir')).toHaveText('У слові · СТ в середині');
    await expect(stage(page)).toHaveAttribute('data-text', 'місто');
    // «✗ Ще раз»: stays, slowly
    await page.locator('#btn-cl-again').click();
    await expect(page.locator('#hint-text-cl')).toHaveText('Ще раз — повільно, звук за звуком.');
    await expect(stage(page)).toHaveAttribute('data-text', 'місто');
    await expect.poll(() => page.evaluate(() => window.__rates.at(-1))).toBeLessThan(0.7);
    for (let i = 0; i < 4; i++) await page.locator('#btn-cl-clean').click();
    await expect(page.locator('#hint-text-cl')).toHaveText('Молодець! Чисто: 4 з 5 ⭐');
    await expect(page.locator('#cl-mark')).toBeHidden();
    await page.locator('#btn-cl-next').click();
    await expect(page.locator('#cl-count')).toHaveText('1 / 10');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-speech-v1')).exercises.cluster['ст']);
    expect(saved).toEqual({ clean: 5, again: 1, rounds: 1 });
  });

  test('тр: т cannot be held — «т» then the long «ррр»; the cluster is kept for the next visit', async ({ page }) => {
    await page.goto('/#/speech/cluster/тр');
    await settled(page);
    await page.locator('#btn-cl-next').click();
    await expect(stage(page).locator('.is-stretched')).toHaveText('РРР');
    await expect(stage(page).locator('.cl-magnet').first()).toHaveText('Т');
    await expect.poll(() => page.evaluate(() => window.__played.slice(-2))).toEqual(['sounds/t.mp3', 'sounds/r.mp3']);
    await page.goto('/#/speech');
    await page.locator('#btn-open-cluster').click();
    await settled(page);
    await expect(stage(page)).toHaveAttribute('data-text', 'тра');
  });

  test('with the sound off: no recordings, and the step still shows', async ({ page }) => {
    await page.addInitScript(() => {
      const s = JSON.parse(localStorage.getItem('abetka-settings-v1') || '{}');
      localStorage.setItem('abetka-settings-v1', JSON.stringify({ ...s, sound: false }));
    });
    await page.goto('/#/speech/cluster/ст');
    await settled(page);
    await expect(stage(page).locator('.cl-group')).toHaveText(['С', 'ТА']);
    await page.locator('#btn-cl-listen').click();
    expect(await page.evaluate(() => window.__played)).toEqual([]);
  });
});
