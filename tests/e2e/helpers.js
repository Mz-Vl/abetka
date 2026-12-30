import { expect } from '@playwright/test';

export const letterUrl = (letter, step = 'upper') => `/#/letter/${encodeURIComponent(letter)}/${step}`;
export const digitUrl = (digit) => `/#/math/${digit}`;

/**
 * Stubs speech synthesis: everything the voice would say is collected in window.__spoken.
 * activated — as if the page had already been tapped, so the voice is let speak (speech.js does not try before the
 * first tap); false — a page just opened by a link.
 */
export async function stubSpeech(page, { activated = true } = {}) {
  await page.addInitScript((activated) => {
    window.__spoken = [];
    window.__rates = [];
    window.__cancels = 0;
    const synth = {
      speaking: false, pending: false, paused: false, onvoiceschanged: null,
      getVoices: () => [{ name: 'Test UA', lang: 'uk-UA', localService: true }],
      speak(u) {
        window.__spoken.push(u.text);
        window.__rates.push(u.rate);
        setTimeout(() => { u.onstart?.(); u.onend?.(); }, 0);
      },
      cancel() { window.__cancels += 1; }, resume() {}, pause() {},
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    if (activated) {
      Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: true, isActive: true }, configurable: true });
    } else {
      // not tapped yet, until a tap or a key on the page (the browser's own flag can turn on by itself under a test)
      const state = { hasBeenActive: false, isActive: false };
      const tap = () => { state.hasBeenActive = true; };
      for (const type of ['pointerdown', 'keydown']) addEventListener(type, tap, { capture: true });
      Object.defineProperty(navigator, 'userActivation', { value: state, configurable: true });
    }
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  }, activated);
}

/** The value of a row of «Успіхи дитини» (#/stats), e.g. statsRow(page, 'Читання', 'Слова') → «5 слів». Opens the page. */
export async function statsRow(page, section, name) {
  if (!/#\/stats$/.test(page.url())) await page.goto('/#/stats');
  const id = { Читання: 'stats-reading-title', Математика: 'stats-math-title', 'Писані літери': 'stats-script-title', Письмо: 'stats-write-title' }[section];
  return page.locator(`section[aria-labelledby="${id}"] .stats-list > div`, { has: page.locator('dt', { hasText: new RegExp(`^${name}$`, 'u') }) }).locator('dd');
}

export const spoken = (page) => page.evaluate(() => window.__spoken.join(' | '));

/**
 * Traces the current letter with the mouse exactly along the guide.
 * Stroke points come from the data module and are converted from SVG to screen coordinates.
 */
export async function traceLetter(page, { stage, letter, caseKey }) {
  await traceShape(page, stage, { module: '/js/data/letters.js', table: 'ALPHABET_DATA', path: [letter, caseKey] });
}

/** Traces the digit on the digit screen, the same way as traceLetter. */
export async function traceDigit(page, digit) {
  await traceShape(page, 'digit', { module: '/js/data/digits.js', table: 'DIGIT_DATA', path: [digit] });
}

async function traceShape(page, stage, source) {
  const svg = page.locator(`#svg-stage-${stage}`);
  await expect(svg).toHaveClass(/is-tracing/);
  // the page scrolls to the task after a mode switch: wait until the canvas stands still
  await page.waitForFunction((id) => {
    const top = Math.round(document.getElementById(id).getBoundingClientRect().top);
    window.__traceTops = (window.__traceTops || []).concat(top).slice(-5);
    return window.__traceTops.length === 5 && window.__traceTops.every((t) => t === top);
  }, `svg-stage-${stage}`, { polling: 'raf' });
  const strokes = await page.evaluate(async ({ stage, source }) => {
    const mod = await import(source.module);
    const data = source.path.reduce((o, k) => o[k], mod[source.table]);
    const el = document.getElementById(`svg-stage-${stage}`);
    const ctm = el.getScreenCTM();
    return data.activeScriptStrokes.map((st) => st.points.map(([x, y]) => {
      const p = el.createSVGPoint();
      p.x = x; p.y = y;
      const s = p.matrixTransform(ctm);
      return [s.x, s.y];
    }));
  }, { stage, source });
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

/** «Що читаємо» on the reading exercise on screen: its button, opened if closed. */
export async function openSource(page) {
  const btn = page.locator('.reading-source-btn:visible');
  if ((await btn.getAttribute('aria-expanded')) !== 'true') await btn.click();
  return btn;
}

/** Chooses in «Що читаємо» what the exercise on screen reads: «Вивчені літери», «Усі літери», «Мої слова»… */
export async function readFrom(page, name) {
  await openSource(page);
  await page.locator('.reading-source-panel:visible').getByRole('button', { name, exact: true }).click();
}

/** What «Що читаємо» on the exercise on screen says is read: «вивчені літери», «мої склади»… */
export const sourceValue = (page) => page.locator('.reading-source-btn:visible .reading-source-value');

/** The exercise's settings fold into one line for the grown-up: open them (if closed) and return them. */
export async function settings(page) {
  const fold = page.locator('.screen:not([hidden]) details.ex-settings');
  if (!(await fold.evaluate((el) => el.open))) await fold.locator('summary').click();
  return fold;
}

/**
 * A letter's bar (⊞ ‹ Мм ›), reached as a child does: scrolled back to the top of the page. Scrolled to the task, the
 * bar is under the header, hidden, and the header shows the letter and ‹ › instead.
 */
export async function toLetterBar(page) {
  // the screen glides to its task once it is drawn: when it has stopped, back up
  let y = -1;
  await expect.poll(async () => {
    const now = await page.evaluate(() => window.scrollY);
    const still = now === y;
    y = now;
    return still;
  }, { intervals: [150] }).toBe(true);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page.locator('#screen-letter .letter-bar')).toBeVisible();
}
