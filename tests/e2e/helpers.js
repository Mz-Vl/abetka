import { expect } from '@playwright/test';

export const letterUrl = (letter, step = 'upper') => `/#/letter/${encodeURIComponent(letter)}/${step}`;

/** Stubs speech synthesis: everything the voice would say is collected in window.__spoken. */
export async function stubSpeech(page) {
  await page.addInitScript(() => {
    window.__spoken = [];
    const synth = {
      speaking: false, pending: false, paused: false, onvoiceschanged: null,
      getVoices: () => [{ name: 'Test UA', lang: 'uk-UA', localService: true }],
      speak(u) {
        window.__spoken.push(u.text);
        setTimeout(() => { u.onstart?.(); u.onend?.(); }, 0);
      },
      cancel() {}, resume() {}, pause() {},
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  });
}

export const spoken = (page) => page.evaluate(() => window.__spoken.join(' | '));

/**
 * Traces the current letter with the mouse exactly along the guide.
 * Stroke points come from the data module and are converted from SVG to screen coordinates.
 */
export async function traceLetter(page, { stage, letter, caseKey }) {
  const svg = page.locator(`#svg-stage-${stage}`);
  await expect(svg).toHaveClass(/is-tracing/);
  const strokes = await page.evaluate(async ({ stage, letter, caseKey }) => {
    const { ALPHABET_DATA } = await import('/js/data/letters.js');
    const el = document.getElementById(`svg-stage-${stage}`);
    const ctm = el.getScreenCTM();
    return ALPHABET_DATA[letter][caseKey].activeScriptStrokes.map((st) => st.points.map(([x, y]) => {
      const p = el.createSVGPoint();
      p.x = x; p.y = y;
      const s = p.matrixTransform(ctm);
      return [s.x, s.y];
    }));
  }, { stage, letter, caseKey });
  for (const pts of strokes) {
    await page.mouse.move(pts[0][0], pts[0][1]);
    await page.mouse.down();
    for (const [x, y] of pts.slice(1)) await page.mouse.move(x, y, { steps: 2 });
    if (pts.length === 1 || pts.every((p) => Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) < 1)) await page.mouse.move(pts[0][0] + 1, pts[0][1] + 1);
    await page.mouse.up();
  }
}

/**
 * Guided order on a letter step: watches the morph and the strokes to the end (with Playwright's
 * fake clock, so it takes no real time) and opens tracing via the "Next" button.
 * Call page.clock.install() before page.goto().
 */
export async function watchAnimationsAndOpenTrace(page, stage) {
  const next = page.locator(`#btn-next-stage-${stage}`);
  for (let i = 0; i < 2; i++) {
    await page.clock.runFor(20000);
    await expect(next).toHaveClass(/ready/);
    await next.click();
  }
  await expect(page.locator(`.mode-btn[data-stage="${stage}"][data-mode="trace"]`)).toHaveAttribute('aria-pressed', 'true');
}

/**
 * Words step: the word is watched to the end, then "Next" opens «Обведи» (guided order).
 * Call page.clock.install() before page.goto().
 */
export async function watchWordAndOpenTrace(page) {
  const next = page.locator('#btn-next-letter-words');
  await page.clock.runFor(20000);
  await expect(next).toHaveClass(/ready/);
  await next.click();
  await expect(page.locator('.mode-btn[data-stage="4"][data-mode="trace"]')).toHaveAttribute('aria-pressed', 'true');
}
