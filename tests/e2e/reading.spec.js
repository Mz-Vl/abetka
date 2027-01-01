import { expect, test } from './fixtures.js';
import { readFrom, sourceValue, spoken, stubSpeech, statsRow } from './helpers.js';

/** Letters the child has started: the reading takes its syllables from them. */
async function learn(page, letters) {
  await page.addInitScript((list) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const data = Object.fromEntries(list.map((ch) => [ch, { upper: 3, lower: 0, game: [] }]));
    localStorage.setItem('abetka-progress-v1', JSON.stringify(data));
  }, letters);
}

/**
 * Slides a finger along the path under the syllable: from the thumb to `to` (0…1) in `steps` moves,
 * `pause` ms apart. release — lift the finger at the end.
 */
async function slide(page, { to = 1, steps = 14, pause = 70, release = true } = {}) {
  // a finger slides only over what is on the screen, not under the tab bar (a tap at the top may have scrolled the
  // track away)
  await page.locator('#blend-track').evaluate((el) => {
    const r = el.getBoundingClientRect();
    const tab = document.querySelector('.tab-bar')?.offsetHeight || 0;
    if (r.top < 0 || r.bottom > window.innerHeight - tab) el.scrollIntoView({ block: 'center' });
  });
  const box = await page.locator('#blend-track').boundingBox();
  const y = box.y + box.height / 2;
  const x = (p) => box.x + 28 + (box.width - 56) * p;
  await page.mouse.move(x(0), y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x((to * i) / steps), y);
    if (pause) await page.waitForTimeout(pause);
  }
  if (release) await page.mouse.up();
}

const hint = (page) => page.locator('#hint-text-reading');
const lastSaid = (page) => page.evaluate(() => window.__spoken.at(-1));

test.describe('reading: blending two sounds', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('opens from the «Читання» tab; without learned letters reads the first NUSH letters', async ({ page }) => {
    await page.goto('/#/');
    await page.getByRole('navigation', { name: 'Розділи' }).getByRole('link', { name: 'Читання' }).click();
    await expect(page).toHaveURL(/#\/reading$/);
    await expect(page.getByRole('heading', { name: 'Злий звуки' })).toBeVisible();
    await expect(page.locator('[data-nav="reading"]')).toHaveAttribute('aria-current', 'page');
    // too few letters: «Що читаємо» says «перші літери», and why inside it, not over the task
    await expect(page.locator('#screen-reading .reading-source-value')).toHaveText('перші літери');
    await expect(page.locator('#screen-reading .reading-source-why')).toHaveText('Вивчених літер поки замало, тому читаємо з А, О, У, И, І, М, Н.');
    await expect(page.locator('#blend-note')).toBeHidden();
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', /^Склад [мн][аоуиі]$/);
    await expect(page.locator('#blend-count')).toHaveText('1 / 5');
    await expect.poll(() => spoken(page)).toContain('Веди пальцем і читай.');
  });

  test('a slow slide to the end reads the syllable: the letters fill and the voice says it', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await expect(page.locator('#blend-note')).toBeHidden();
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад ма');
    await expect(hint(page)).toHaveText('Веди пальцем і тягни голосом: «мммааа».');
    await expect(page.locator('#blend-stretch span')).toHaveText(['м', 'м', 'м', 'а', 'а', 'а']);

    await slide(page, { to: 0.4, release: false });
    // halfway through «м»: the consonant fills, the vowel waits
    await expect(page.locator('#blend-stretch span.lit')).toHaveCount(3);
    expect(await page.locator('#blend-syl .blend-letter').nth(1).evaluate((el) => el.style.getPropertyValue('--fill'))).toBe('0%');
    await page.mouse.up();
    await expect(hint(page)).toHaveText('Не зупиняйся — веди до кінця без перерви.');

    await slide(page);
    await expect(hint(page)).toHaveText('«ма»! Правильно ⭐');
    await expect.poll(() => lastSaid(page)).toBe('ма');
    await expect(page.locator('#blend-track')).toHaveAttribute('aria-valuenow', '100');
    expect(await page.locator('#blend-syl .blend-letter').first().evaluate((el) => el.style.getPropertyValue('--fill'))).toBe('100%');

    await page.getByRole('button', { name: 'Далі' }).click();
    await expect(page.locator('#blend-count')).toHaveText('2 / 5');
    await expect(page.locator('#blend-track')).toHaveAttribute('aria-valuenow', '0');

    await expect(await statsRow(page, 'Читання', 'Склади')).toHaveText('1 склад');
  });

  test('a slide too fast to stretch the sound starts again', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await slide(page, { steps: 5, pause: 0 });
    await expect(hint(page)).toHaveText('Повільніше — щоб устигнути протягнути «мммааа».');
    await expect.poll(() => lastSaid(page)).toBe('Повільніше.');
    await expect(page.locator('#blend-track')).toHaveAttribute('aria-valuenow', '0');
    // nothing read yet: no «0 складів» row, «Читання» is among what is not tried yet
    await expect(await statsRow(page, 'Читання', 'Склади')).toHaveCount(0);
    await expect(page.locator('section[aria-labelledby="stats-untried-title"]')).toContainText('Читання');
  });

  test('a tap far along the path or «Далі» before reading does not read the syllable', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    const box = await page.locator('#blend-track').boundingBox();
    await page.mouse.click(box.x + box.width - 20, box.y + box.height / 2);
    await expect(hint(page)).toHaveText('Веди від пальчика 👆 зліва — без перерви до кінця.');
    await expect(page.locator('#blend-track')).toHaveAttribute('aria-valuenow', '0');
    await page.getByRole('button', { name: 'Далі' }).click();
    await expect.poll(() => lastSaid(page)).toBe('Спершу прочитай.');
    await expect(page.locator('#blend-count')).toHaveText('1 / 5');
  });

  test('the finger cannot jump ahead: the path is read sound by sound', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    const box = await page.locator('#blend-track').boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + 28, y);
    await page.mouse.down();
    await page.mouse.move(box.x + 28 + (box.width - 56) * 0.6, y);
    await expect(page.locator('#blend-track')).toHaveAttribute('aria-valuenow', '0');
    await page.mouse.up();
  });

  test('a short consonant is said once and straight into the vowel', async ({ page }) => {
    await learn(page, ['Т', 'У']);
    await page.goto('/#/reading');
    await expect(hint(page)).toHaveText('«т» — коротко, і одразу тягни «ууу».');
    await expect(page.locator('#blend-stretch span')).toHaveText(['т', 'у', 'у', 'у']);
  });

  test('a round of five ends with praise and the next round starts', async ({ page }) => {
    await learn(page, ['М', 'Н', 'А', 'О', 'У']);
    await page.goto('/#/reading');
    // a touch on the path stops the voice (the recorded sounds must not mix with it): let the task be said first
    await expect.poll(() => spoken(page)).toContain('Веди пальцем і читай.');
    const read = [];
    for (let i = 1; i <= 5; i++) {
      await expect(page.locator('#blend-count')).toHaveText(`${i} / 5`);
      read.push((await page.locator('#blend-syl').getAttribute('aria-label')).replace('Склад ', ''));
      // the last ones are a closed syllable and ones of three letters: those take longer to stretch
      await slide(page, { steps: 14, pause: 85 });
      await expect.poll(() => lastSaid(page)).toBe(i < 5 ? read[i - 1] : 'Молодець!');
      if (i < 5) await page.getByRole('button', { name: 'Далі' }).click();
    }
    expect(new Set(read).size).toBe(5);
    // two open syllables («ма»), then a closed one («ам»), one of three letters («мам») and «ама»
    for (const s of read.slice(0, 2)) expect(s).toMatch(/^[мн][аоу]$/u);
    expect(read[2]).toMatch(/^[аоу][мн]$/u);
    expect(read[3]).toMatch(/^[мн][аоу][мн]$/u);
    expect(read[4]).toMatch(/^[аоу][мн][аоу]$/u);
    await expect(hint(page)).toHaveText(`«${read[4]}»! Молодець — прочитано 5 складів ⭐`);
    await expect.poll(() => lastSaid(page)).toBe('Молодець!');
    // the voice said each syllable as a whole and never a single or stretched sound
    const all = await page.evaluate(() => window.__spoken);
    for (const s of read.slice(0, 4)) expect(all).toContain(s);
    expect(all).toContain(`${read[4]}.`);
    // the task is said once, when the screen opens — not before every syllable
    expect(all.filter((s) => s === 'Веди пальцем і читай.')).toHaveLength(1);
    for (const said of all) expect(said).not.toMatch(/^[а-яіїєґ]$|(.)\1\1/u);
    // «Що далі?»: «Ще склади» is a new round, and its task is said again
    await page.getByRole('button', { name: '🔁 Ще склади' }).click();
    await expect(page.locator('#blend-count')).toHaveText('1 / 5');
    await expect.poll(() => lastSaid(page)).toBe('Веди пальцем і читай.');
  });

  test('«Усі» reads with the whole alphabet and is remembered; «Вивчені» goes back', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await readFrom(page, 'Усі літери');
    await expect(page.getByRole('button', { name: 'Усі літери', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(sourceValue(page)).toHaveText('усі літери');
    await page.reload();
    await expect(sourceValue(page)).toHaveText('усі літери');
    await readFrom(page, 'Вивчені літери');
    await expect(sourceValue(page)).toHaveText('вивчені літери');
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад ма');
  });

  test('the path works with the keyboard', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await page.locator('#blend-track').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#blend-track')).toHaveAttribute('aria-valuenow', '10');
    await page.keyboard.press('End');
    await expect(page.locator('#blend-track')).toHaveAttribute('aria-valuetext', 'Прочитано: ма');
    await expect.poll(() => lastSaid(page)).toBe('ма');
  });
});

test.describe('reading: recorded sounds go with the finger', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page);
    await page.addInitScript(() => {
      window.__sounds = [];
      document.addEventListener('slidesound', (e) => window.__sounds.push(`${e.detail.action} ${e.detail.sound}`));
    });
  });
  // what the sounds do (not their loading, nor the audio going to sleep)
  const sounds = (page) => page.evaluate(() => window.__sounds.filter((s) => !/^(ready|quiet|unlocked)/.test(s)));
  const ready = (page, list) => expect.poll(() => page.evaluate(() => window.__sounds)).toEqual(expect.arrayContaining(list.map((ch) => `ready ${ch}`)));

  test('a closed syllable «ам»: «ааа» first, then «ммм»; then «мам» of three letters', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await ready(page, ['м', 'а']);
    // the two open syllables, read with the keyboard
    for (let i = 0; i < 2; i++) {
      await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад ма');
      await page.locator('#blend-track').focus();
      await page.keyboard.press('End');
      await page.getByRole('button', { name: 'Далі' }).click();
    }
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад ам');
    await expect(page.locator('#blend-syl .blend-letter')).toHaveText(['а', 'м']);
    await expect(page.locator('#blend-syl .blend-letter').first()).toHaveClass(/is-vowel/);
    await expect(page.locator('#blend-stretch span')).toHaveText(['а', 'а', 'а', 'м', 'м', 'м']);
    await expect(hint(page)).toHaveText('Тягни «ааа» і переходь у «ммм»: «аааммм».');
    await page.evaluate(() => { window.__sounds = []; });
    await slide(page, { to: 0.3, release: false });
    // the vowel fills first
    expect(await page.locator('#blend-syl .blend-letter').first().evaluate((el) => el.style.getPropertyValue('--fill'))).not.toBe('0%');
    expect(await page.locator('#blend-syl .blend-letter').nth(1).evaluate((el) => el.style.getPropertyValue('--fill'))).toBe('0%');
    await expect.poll(() => sounds(page)).toEqual(['play а']);
    await page.mouse.up();
    await slide(page, { steps: 14, pause: 85 });
    await expect(hint(page)).toHaveText('«ам»! Правильно ⭐');
    expect((await sounds(page)).filter((x) => x.startsWith('play'))).toEqual(['play а', 'play а', 'play м']);
    await expect.poll(() => lastSaid(page)).toBe('ам');

    await page.getByRole('button', { name: 'Далі' }).click();
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад мам');
    await expect(page.locator('#blend-syl')).toHaveClass(/three/);
    const mam = 'ммм' + 'ааа' + 'ммм';
    await expect(page.locator('#blend-stretch span')).toHaveText([...mam]);
    await page.evaluate(() => { window.__sounds = []; });
    // too fast for three letters (the same speed reads «ма»)
    await slide(page, { steps: 10, pause: 70 });
    await expect(hint(page)).toHaveText(`Повільніше — щоб устигнути протягнути «${mam}».`);
    // slowly: «ммм», «ааа», and «ммм» again under the last letter
    await page.evaluate(() => { window.__sounds = []; });
    await slide(page, { to: 0.9, steps: 14, pause: 85, release: false });
    expect((await sounds(page)).filter((x) => x.startsWith('play'))).toEqual(['play м', 'play а', 'play м']);
    await page.mouse.up();
  });

  test('«ля»: the soft «л» is green, the sound of «я» (not «а») is heard under it; «ям» too', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('own-seeded')) return;
      sessionStorage.setItem('own-seeded', '1');
      localStorage.setItem('abetka-reading-own-v1', JSON.stringify({ syllables: ['ля'] }));
      localStorage.setItem('abetka-settings-v1', JSON.stringify({ readingLetters: 'own' }));
    });
    await page.goto('/#/reading');
    await ready(page, ['л', 'я']);
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад ля');
    const letters = page.locator('#blend-syl .blend-letter');
    await expect(letters).toHaveText(['л', 'я']);
    await expect(letters.first()).toHaveClass(/is-soft/);
    await expect(letters.nth(1)).toHaveClass(/is-vowel/);
    expect(await letters.first().evaluate((el) => getComputedStyle(el).getPropertyValue('--ink').trim())).toBe('#1a7a42');
    await expect(page.locator('#blend-stretch span')).toHaveText([...'ллляяя']);
    await expect(hint(page)).toHaveText('«я» робить «л» м’яким. Веди пальцем і тягни: «ллляяя».');
    await page.evaluate(() => { window.__sounds = []; });
    // the finger under «я», not at the end yet: the sound of «я» is heard there, not a plain «ааа» («ла»)
    await slide(page, { to: 0.85, steps: 14, pause: 85, release: false });
    await expect.poll(() => sounds(page).then((l) => l.filter((x) => x.startsWith('play')))).toEqual(['play л', 'play я']);
    await page.mouse.up();
    await slide(page, { steps: 14, pause: 85 });
    await expect(hint(page)).toHaveText('«ля»! Правильно ⭐');
    expect((await sounds(page)).filter((x) => x.startsWith('play'))).not.toContain('play а');
    await expect.poll(() => lastSaid(page)).toBe('ля');

    // «ям»: the recording of «я» ([йа]) under it
    await page.evaluate(() => localStorage.setItem('abetka-reading-own-v1', JSON.stringify({ syllables: ['ям'] })));
    await page.reload();
    await ready(page, ['я', 'м']);
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад ям');
    await expect(page.locator('#blend-syl .is-soft')).toHaveCount(0);
    await page.evaluate(() => { window.__sounds = []; });
    await slide(page, { to: 0.3, release: false });
    await expect.poll(() => sounds(page)).toEqual(['play я']);
    await page.mouse.up();
  });

  test('«ммм» under «м», then «ааа» under «а»; the voice says the syllable after the sound stops', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await ready(page, ['м', 'а']);
    await slide(page, { to: 0.3, release: false });
    expect(await sounds(page)).toEqual(['play м']);
    await slide(page, { release: false });
    // the finger is back at the start after the stop: a new slide from the thumb
    await page.mouse.up();
    await expect(hint(page)).toHaveText('«ма»! Правильно ⭐');
    const all = await sounds(page);
    expect(all.slice(0, 1)).toEqual(['play м']);
    expect(all).toContain('play а');
    expect(all.at(-1)).toBe('stop а');
    expect(all.indexOf('stop м')).toBeLessThan(all.indexOf('play а'));
    await expect.poll(() => lastSaid(page)).toBe('ма');
  });

  test('a touch on the path stops the voice; leaving the screen stops the sound', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await ready(page, ['м', 'а']);
    await expect.poll(() => spoken(page)).toContain('Веди пальцем і читай.');
    const cancels = await page.evaluate(() => window.__cancels);
    await slide(page, { to: 0.3, release: false });
    expect(await page.evaluate(() => window.__cancels)).toBeGreaterThan(cancels);
    expect(await sounds(page)).toEqual(['play м']);
    await page.evaluate(() => { location.hash = '#/'; });
    await expect.poll(() => sounds(page)).toEqual(['play м', 'stop м']);
    await page.mouse.up();
  });

  test('the voice speaks only when the recorded sound is quiet; the hint button speaks after a slide (iPhone)', async ({ page }) => {
    // one log of both: what the recorded sounds do and what the voice says
    await page.addInitScript(() => {
      const synth = window.speechSynthesis;
      const speak = synth.speak.bind(synth);
      synth.speak = (u) => { window.__sounds.push(`say ${u.text}`); speak(u); };
      const Ctx = window.AudioContext;
      window.AudioContext = class extends Ctx {
        constructor(...a) { super(...a); window.__ctx = this; }
      };
    });
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await ready(page, ['м', 'а']);
    await slide(page);
    await expect(hint(page)).toHaveText('«ма»! Правильно ⭐');
    await expect.poll(() => lastSaid(page)).toBe('ма');
    let log = await page.evaluate(() => window.__sounds.filter((s) => !/^(ready|unlocked)/.test(s)));
    // the sound stops, the audio goes to sleep, and only then the voice says the syllable
    // (a tap may put it to sleep once more on the way: that is fine)
    const after = log.slice(log.indexOf('stop а') + 1);
    const say = after.indexOf('say ма');
    expect(say).toBeGreaterThan(0);
    expect(new Set(after.slice(0, say))).toEqual(new Set(['quiet ']));
    await expect.poll(() => page.evaluate(() => window.__ctx.state)).toBe('suspended');

    // the hint button speaks too (it was silent on iPhone while the audio stayed awake)
    await page.locator('#btn-speak-reading').click();
    await expect.poll(() => page.evaluate(() => window.__spoken.filter((s) => s === 'ма').length)).toBe(2);

    // the next slide wakes the audio up again, and it stays awake from the consonant into the vowel
    await page.getByRole('button', { name: 'Далі' }).click();
    await slide(page, { to: 0.8, release: false });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__ctx.state)).toBe('running');
    log = await page.evaluate(() => window.__sounds);
    expect(log.at(-1)).toMatch(/^play /);
    await page.mouse.up();
  });

  test('leaving the screen right after reading: the syllable is not said on the next screen', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await ready(page, ['м', 'а']);
    await expect.poll(() => spoken(page)).toContain('Веди пальцем і читай.');
    // the last step of the slide and leaving in one go, before the audio has gone to sleep
    await slide(page, { to: 0.9, release: false });
    const box = await page.locator('#blend-track').boundingBox();
    await page.evaluate(({ x, y }) => {
      const track = document.getElementById('blend-track');
      track.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true, pointerId: 1 }));
      location.hash = '#/';
    }, { x: box.x + box.width - 28, y: box.y + box.height / 2 });
    await expect(page.locator('#screen-home')).toBeVisible();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => window.__spoken)).not.toContain('ма');
    await page.mouse.up();
  });

  test('iPhone: the audio is made only by a tap, in the «playback» session (ignores the silent switch); an interrupted audio resumes', async ({ page }) => {
    await page.addInitScript(() => {
      // Safari's audio session, and a context that can be «interrupted» as on iPhone after the voice has spoken
      Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' }, configurable: true });
      window.__resumes = 0;
      const Ctx = window.AudioContext;
      window.AudioContext = class extends Ctx {
        constructor(...a) {
          super(...a);
          window.__ctx = this;
          this.fake = null;
          this.session = navigator.audioSession.type; // the session it was made in
        }
        get state() { return this.fake || super.state; }
        resume() { this.fake = null; window.__resumes += 1; return super.resume(); }
      };
    });
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await ready(page, ['м', 'а']);
    // the sounds are decoded, but nothing that plays exists before a tap (iPhone keeps such audio silent)
    expect(await page.evaluate(() => window.__ctx === undefined)).toBe(true);
    expect(await page.evaluate(() => navigator.audioSession.type)).toBe('auto');
    // a click anywhere (here: the hint's speak button) makes the audio and unlocks it, then the audio sleeps again
    await page.locator('#btn-speak-reading').click();
    await expect.poll(() => page.evaluate(() => window.__sounds)).toContain('unlocked ');
    expect(await page.evaluate(() => window.__ctx.session)).toBe('playback');
    await expect.poll(() => page.evaluate(() => window.__ctx.state)).toBe('suspended');
    // the voice took the audio: the context is «interrupted»; the touch on the path brings it back
    await page.evaluate(() => { window.__ctx.fake = 'interrupted'; });
    const resumes = await page.evaluate(() => window.__resumes);
    await slide(page, { to: 0.3, release: false });
    expect(await page.evaluate(() => window.__resumes)).toBeGreaterThan(resumes);
    await expect.poll(() => page.evaluate(() => window.__ctx.state)).toBe('running');
    expect(await sounds(page)).toEqual(['play м']);
    await page.mouse.up();
  });

  test('the sound stops when the finger stops halfway', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await ready(page, ['м', 'а']);
    await slide(page, { to: 0.4 });
    await expect(hint(page)).toHaveText('Не зупиняйся — веди до кінця без перерви.');
    expect(await sounds(page)).toEqual(['play м', 'stop м']);
  });

  test('a quick finger does not cut the sounds: «ммм» plays its least before «ааа», and «ааа» plays on after the end', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await ready(page, ['м', 'а']);
    await page.evaluate(() => {
      window.__times = {};
      document.addEventListener('slidesound', (e) => { window.__times[`${e.detail.action} ${e.detail.sound}`] = performance.now(); });
    });
    // about 0.8 s for the whole path: the finger is on «м» for well under half a second
    await slide(page, { steps: 10, pause: 80 });
    await expect(hint(page)).toHaveText('«ма»! Правильно ⭐');
    await expect.poll(() => sounds(page)).toEqual(['play м', 'stop м', 'play а', 'stop а']);
    const t = await page.evaluate(() => window.__times);
    expect(t['play а'] - t['play м']).toBeGreaterThanOrEqual(580);
    expect(t['stop а'] - t['play а']).toBeGreaterThanOrEqual(480);
    await expect.poll(() => lastSaid(page)).toBe('ма');
  });

  test('the last letter is heard even when the finger jumps over it at the end («мак»: «к»)', async ({ page }) => {
    await page.goto('/#/reading/one/мак');
    await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', 'Склад мак');
    await ready(page, ['м', 'а', 'к']);
    const box = await page.locator('#blend-track').boundingBox();
    const y = box.y + box.height / 2;
    const x = (p) => box.x + 28 + (box.width - 56) * p;
    await page.mouse.move(x(0), y);
    await page.mouse.down();
    // slowly to 0.8 (still on «а»: «к» starts at 6/7 of the path), then straight to the end
    for (const p of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1]) {
      await page.mouse.move(x(p), y);
      await page.waitForTimeout(110);
    }
    await page.mouse.up();
    await expect(hint(page)).toHaveText('«мак»! Молодець — прочитано 1 склад ⭐');
    await expect.poll(() => sounds(page)).toEqual(['play м', 'stop м', 'play а', 'stop а', 'play к', 'stop к']);
  });

  test('a short consonant sounds once, then the vowel; a letter whose recording does not load is silent', async ({ page }) => {
    await learn(page, ['Т', 'Ц', 'А']);
    await page.route('**/sounds/ts.mp3', (route) => route.fulfill({ status: 404, body: '' }));
    await page.goto('/#/reading/');
    // the sounds of the whole round are loaded at once
    await ready(page, ['т', 'а']);
    for (let i = 0; i < 2; i++) {
      const label = await page.locator('#blend-syl').getAttribute('aria-label');
      const consonant = label.at(-2);
      const before = (await sounds(page)).length;
      await slide(page);
      const played = (await sounds(page)).slice(before).filter((s) => s.startsWith('play'));
      expect(played).toEqual(consonant === 'т' ? ['play т', 'play а'] : ['play а']);
      await page.getByRole('button', { name: 'Далі' }).click();
    }
  });

  for (const [syllable, consonant] of [['ча', 'ч'], ['цо', 'ц'], ['що', 'щ']]) {
    test(`«${consonant}» has its recording: «${syllable}» sounds «${consonant}», then the vowel`, async ({ page }) => {
      await page.goto(`/#/reading/one/${syllable}`);
      await expect(page.locator('#blend-syl')).toHaveAttribute('aria-label', `Склад ${syllable}`);
      await ready(page, [consonant, syllable[1]]);
      await slide(page);
      await expect.poll(() => sounds(page)).toEqual([`play ${consonant}`, `stop ${consonant}`, `play ${syllable[1]}`, `stop ${syllable[1]}`]);
    });
  }

  test('with the sound turned off nothing plays, and the syllable is still read', async ({ page }) => {
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await ready(page, ['м', 'а']);
    await page.locator('#btn-global-sound').click();
    await expect(page.locator('#btn-global-sound')).toHaveAttribute('aria-pressed', 'false');
    await slide(page);
    await expect(hint(page)).toHaveText('«ма»! Правильно ⭐');
    expect((await sounds(page)).filter((s) => s.startsWith('play'))).toEqual([]);
  });

  test('without the sound files (no network) the slide works as before', async ({ page }) => {
    await page.route('**/sounds/*.mp3', (route) => route.fulfill({ status: 404, body: '' }));
    await learn(page, ['М', 'А']);
    await page.goto('/#/reading');
    await slide(page);
    await expect(hint(page)).toHaveText('«ма»! Правильно ⭐');
    expect(await sounds(page)).toEqual([]);
    // nothing to wait for: the voice still says the syllable
    await expect.poll(() => lastSaid(page)).toBe('ма');
  });
});
