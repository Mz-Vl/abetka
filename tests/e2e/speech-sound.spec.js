import { expect, settled, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';
import { SOUND_PLACES, soundPlace } from '../../js/data/speech.js';

const stage = (page) => page.locator('#ss-stage');
const lastSaid = (page) => page.evaluate(() => window.__spoken.at(-1));
const PLACE_LABEL = { start: 'Початок', middle: 'Середина', end: 'Кінець' };

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  await page.addInitScript(() => {
    window.__played = [];
    window.Audio = class {
      constructor(src) { this.src = src; }
      play() { window.__played.push(this.src); setTimeout(() => this.onended?.(), 10); return Promise.resolve(); }
      pause() {}
    };
  });
});

test.describe('«Вимова»: «Не губимо звук» — the sound at the start, the middle and the end of a word', () => {
  test('«Скажи слово»: ш first (the child’s first sound); start words, then middle, then end; the letter lit', async ({ page }) => {
    await page.goto('/#/speech');
    await page.locator('#btn-open-soundplace').click();
    await settled(page);
    await expect(page).toHaveURL(/#\/speech\/sound$/);
    await expect(page).toHaveTitle('Не губимо звук · Літери · Першачок');
    await expect(page.locator('#ss-settings .ex-settings-sum')).toHaveText('Ш · Скажи слово');
    await expect(page.locator('#ss-count')).toHaveText('1 / 6');
    // the sound alone first (its recording), then the word
    await expect.poll(() => page.evaluate(() => window.__played)).toEqual(['sounds/sh.mp3']);
    const places = [];
    for (let i = 0; i < 6; i++) {
      const word = await stage(page).getAttribute('data-text');
      places.push(soundPlace(word, 'ш'));
      await expect(page.locator('#ss-dir')).toHaveText(`Звук Ш ${{ start: 'на початку', middle: 'в середині', end: 'в кінці' }[places[i]]}`);
      await expect(stage(page).locator('.is-target')).toHaveText('Ш');
      await expect.poll(() => lastSaid(page)).toBe(word);
      if (i === 2) {
        await page.locator('#btn-ss-again').click();
        await expect(page.locator('#hint-text-ss')).toHaveText('Ще раз, повільно. Не загуби «ш» — ось він, світиться.');
        await expect.poll(() => page.evaluate(() => window.__rates.at(-1))).toBeLessThan(0.7);
      }
      await page.locator('#btn-ss-clean').click();
    }
    expect(places).toEqual(['start', 'start', 'middle', 'middle', 'end', 'end']);
    await expect(page.locator('#hint-text-ss')).toHaveText('Молодець! Чисто: 5 з 6 ⭐');
    await expect(page.locator('#ss-mark')).toBeHidden();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-speech-v1')).exercises.sound['ш']);
    expect(saved).toEqual({ clean: 6, again: 1, rounds: 1 });
  });

  test('«Де живе звук?»: the word is only heard; a wrong place shakes, the right one shows the word', async ({ page }) => {
    await page.goto('/#/speech/sound/л');
    await settled(page);
    await page.locator('#ss-settings summary').click();
    await page.locator('#ss-modes').getByRole('button', { name: 'Де живе звук?' }).click();
    await expect(page.locator('#ss-settings .ex-settings-sum')).toHaveText('Л · Де живе звук?');
    await page.locator('#ss-settings summary').click();
    await expect(page.locator('#ss-dir')).toHaveText('Де чути звук Л?');
    await expect(page.locator('#ss-places .ss-place')).toHaveText(['Початок', 'Середина', 'Кінець']);
    await expect(page.locator('#ss-mark')).toBeHidden();
    await expect(page.locator('#btn-ss-next')).toBeDisabled();

    let first = true;
    let before = null;
    for (let i = 0; i < 6; i++) {
      await expect(page.locator('#ss-count')).toHaveText(`${i + 1} / 6`);
      // nothing of the word on the screen
      await expect(stage(page).locator('.ss-magnet')).toHaveCount(0);
      // the new word, heard (the words of a round are all different)
      await expect.poll(async () => soundPlace(String(await lastSaid(page)), 'л') && (await lastSaid(page)) !== before).toBe(true);
      const word = await lastSaid(page);
      before = word;
      const place = soundPlace(word, 'л');
      if (first) {
        const wrong = SOUND_PLACES.find((p) => p !== place);
        await page.locator('#ss-places').getByRole('button', { name: PLACE_LABEL[wrong] }).click();
        await expect(page.locator(`[data-place="${wrong}"]`)).toHaveClass(/is-wrong/);
        await expect(page.locator('#hint-text-ss')).toHaveText('Ні. Послухай ще раз, де чути «л».');
        await expect(stage(page).locator('.ss-magnet')).toHaveCount(0);
        await expect(page.locator('#btn-ss-next')).toBeDisabled();
        first = false;
      }
      await page.locator('#ss-places').getByRole('button', { name: PLACE_LABEL[place] }).click();
      await expect(page.locator('#hint-text-ss')).toHaveText(`Так! Звук Л ${{ start: 'на початку', middle: 'в середині', end: 'в кінці' }[place]}: ${word}.`);
      await expect(stage(page).locator('.is-target')).toHaveText('Л');
      await page.locator('#btn-ss-next').click();
    }
    await expect(page.locator('#hint-text-ss')).toHaveText('Молодець! Почув: 5 з 6 ⭐');
    await expect(page.locator('#ss-places')).toBeHidden();
    // the mode is kept
    await page.reload();
    await settled(page);
    await expect(page.locator('#ss-settings .ex-settings-sum')).toHaveText('Л · Де живе звук?');
  });

  test('a sound from the address that is not among the child’s: added to the choice', async ({ page }) => {
    await page.goto('/#/speech/sound/р');
    await settled(page);
    await expect(page.locator('#ss-settings .ex-settings-sum')).toHaveText('Р · Скажи слово');
    await expect(stage(page).locator('.is-target')).toHaveText('Р');
    await page.locator('#ss-settings summary').click();
    await page.locator('#ss-sounds').getByRole('button', { name: 'Звук Ж' }).click();
    await expect(page).toHaveURL(/#\/speech\/sound\/%D0%B6$/);
    await expect(stage(page).locator('.is-target')).toHaveText('Ж');
  });
});
