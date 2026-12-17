import { test, expect } from '@playwright/test';

/**
 * The voice notice at the top: the "no Ukrainian voice" hint shows only when the device has really loaded its
 * voices and none is Ukrainian, once per device; speech hiccups no longer pop up false alarms.
 */

const UK = { name: 'Google українська', lang: 'uk-UA', localService: false };
const EN = { name: 'Google US English', lang: 'en-US', localService: false };

/**
 * A fake speech engine. opts.voices — the voice list at start; opts.later — [ms, list] steps that change the list
 * and fire voiceschanged; opts.mode — 'ok' | 'no-onstart' (talks but never fires onstart) | 'silent' (never starts)
 * | 'lang-error' (fails with language-unavailable while lang is uk-UA).
 */
async function fakeEngine(page, opts) {
  await page.addInitScript((o) => {
    window.__spoken = [];
    window.__cancels = 0;
    let voices = o.voices;
    const synth = {
      speaking: false, pending: false, paused: false, onvoiceschanged: null,
      getVoices: () => voices,
      speak(u) {
        if (u.text.trim() === '') return; // the silent unlock utterance
        window.__spoken.push({ text: u.text, lang: u.lang || '' });
        setTimeout(() => {
          if (o.mode === 'silent') return;
          if (o.mode === 'lang-error' && u.lang === 'uk-UA') { u.onerror?.({ error: 'language-unavailable' }); return; }
          synth.speaking = true;
          if (o.mode !== 'no-onstart') u.onstart?.();
          setTimeout(() => { synth.speaking = false; u.onend?.(); }, 5000);
        }, 10);
      },
      cancel() { window.__cancels += 1; synth.speaking = false; }, resume() {}, pause() {},
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    for (const [ms, list] of o.later || []) {
      setTimeout(() => { voices = list; synth.onvoiceschanged?.(); }, ms);
    }
  }, { voices: [], later: [], mode: 'ok', ...opts });
}

const notice = (page) => page.locator('#voice-notice');

/** Turns the sound off and on again: the app then says "Звук увімкнено!". */
async function sayHello(page) {
  await page.locator('#btn-global-sound').click();
  await page.locator('#btn-global-sound').click();
}

test.describe('Voice notice', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
  });

  test('stays quiet when the Ukrainian voice arrives late and in parts', async ({ page }) => {
    await fakeEngine(page, { voices: [], later: [[1500, [EN]], [5000, [EN, UK]]] });
    await page.goto('/');
    await sayHello(page);
    // the hint would stay up for 11 s: look every 2 s so a short flash is not missed
    for (let t = 0; t < 14000; t += 2000) {
      await page.clock.runFor(2000);
      await expect(notice(page)).not.toHaveClass(/visible/);
    }
    expect(await page.evaluate(() => localStorage.getItem('abetka-voice-hint-v1'))).toBeNull();
  });

  test('says nothing while no voices are loaded at all', async ({ page }) => {
    await fakeEngine(page, { voices: [] });
    await page.goto('/');
    await page.clock.runFor(5000);
    await expect(notice(page)).not.toHaveClass(/visible/);
  });

  test('shows the hint once per device when the loaded voices have no Ukrainian one', async ({ page }) => {
    await fakeEngine(page, { voices: [EN] });
    await page.goto('/');
    await sayHello(page);
    await page.clock.runFor(1000);
    await expect(notice(page), 'not at the first word: the list may still be loading').not.toHaveClass(/visible/);
    await page.clock.runFor(3500);
    await expect(notice(page)).toHaveClass(/visible/);
    await expect(notice(page)).toContainText('немає українського голосу');
    await expect(notice(page)).toContainText('Синтез мовлення');
    await page.clock.runFor(12000);
    await expect(notice(page)).not.toHaveClass(/visible/);

    await page.reload();
    await sayHello(page);
    await page.clock.runFor(5000);
    await expect(notice(page), 'not again on the same device').not.toHaveClass(/visible/);
  });

  test('forgets the hint once a Ukrainian voice is installed', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('abetka-voice-hint-v1', '1'));
    await fakeEngine(page, { voices: [EN, UK] });
    await page.goto('/');
    await page.clock.runFor(5000);
    expect(await page.evaluate(() => localStorage.getItem('abetka-voice-hint-v1'))).toBeNull();
    await expect(notice(page)).not.toHaveClass(/visible/);
  });

  test('a language error quietly falls back to the system voice', async ({ page }) => {
    await fakeEngine(page, { voices: [UK], later: [[50, [EN]]], mode: 'lang-error' });
    await page.goto('/');
    await page.clock.runFor(200);
    await sayHello(page);
    await page.clock.runFor(1000);
    const spoken = await page.evaluate(() => window.__spoken);
    expect(spoken.map((s) => s.lang)).toEqual(['uk-UA', '']);
    await expect(notice(page)).not.toHaveClass(/visible/);
  });

  test('a voice that talks without onstart is not cut off or reported', async ({ page }) => {
    await fakeEngine(page, { voices: [UK], mode: 'no-onstart' });
    await page.goto('/');
    await sayHello(page);
    const cancels = await page.evaluate(() => window.__cancels);
    await page.clock.runFor(3000);
    expect(await page.evaluate(() => window.__cancels)).toBe(cancels);
    expect(await page.evaluate(() => window.__spoken.length)).toBe(1);
    await expect(notice(page)).not.toHaveClass(/visible/);
  });

  test('speech that really does not start is still reported', async ({ page }) => {
    await fakeEngine(page, { voices: [UK], mode: 'silent' });
    await page.goto('/');
    await sayHello(page);
    await page.clock.runFor(3000);
    await expect(notice(page)).toHaveClass(/visible/);
    await expect(notice(page)).toContainText('Озвучення не запустилося');
  });
});
