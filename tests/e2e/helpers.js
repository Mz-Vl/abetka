import { expect } from '@playwright/test';

export const letterUrl = (letter, step = 'upper') => `/#/letter/${encodeURIComponent(letter)}/${step}`;

/** Підміняє синтез мовлення: усе, що мав би сказати голос, складаємо в window.__spoken. */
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
 * Обводить поточну літеру «мишкою» точно по зразку.
 * Точки штрихів беремо з модуля даних, переводимо з координат SVG в екранні й ведемо вказівник.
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
