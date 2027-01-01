import { expect, settled, test } from './fixtures.js';
import { spoken, stubSpeech } from './helpers.js';

/**
 * A fake microphone: getUserMedia gives a stream, MediaRecorder hands back one chunk when stopped, and every Audio
 * played is noted in window.__played (the recordings of letter sounds too).
 */
async function stubRecorder(page, { allowed = true, failWith = null } = {}) {
  await page.addInitScript(({ allowed, failWith }) => {
    window.__played = [];
    window.__mic = 0;
    window.__tracksStopped = 0;
    const track = { stop: () => { window.__tracksStopped += 1; } };
    navigator.mediaDevices ??= {};
    navigator.mediaDevices.getUserMedia = async () => {
      window.__mic += 1;
      if (!allowed) throw Object.assign(new Error('no'), { name: 'NotAllowedError' });
      if (failWith) throw Object.assign(new Error('no'), { name: failWith });
      // as Safari on iPhone: no microphone while the page's audio session is «playback», and no question asked
      if (navigator.audioSession?.type === 'playback') throw Object.assign(new Error('no'), { name: 'InvalidStateError' });
      window.__sessionWhileRecording = navigator.audioSession?.type;
      return { getTracks: () => [track] };
    };
    window.MediaRecorder = class {
      constructor(stream) { this.stream = stream; this.state = 'inactive'; this.mimeType = 'audio/webm'; }
      start() { this.state = 'recording'; }
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: new Blob(['voice'], { type: 'audio/webm' }) });
        this.onstop?.();
      }
    };
    window.Audio = class {
      constructor(src) { this.src = src; }
      play() { window.__played.push(this.src); setTimeout(() => this.onended?.(), 10); return Promise.resolve(); }
      pause() {}
    };
  }, { allowed, failWith });
}

/** Safari 17+ on iPhone: navigator.audioSession, set to «playback» by the letters' sounds (as after the first tap). */
async function stubAudioSession(page) {
  await page.addInitScript(() => {
    const session = { type: 'playback' };
    window.__sessionTypes = [];
    Object.defineProperty(navigator, 'audioSession', { configurable: true, value: new Proxy(session, {
      set(target, key, value) { if (key === 'type') window.__sessionTypes.push(value); target[key] = value; return true; },
    }) });
  });
}

const stage = (page) => page.locator('#sm-stage');
const sounds = (page) => page.locator('#speech-groups [data-sound]');
const sound = (page, s) => page.locator(`#speech-groups [data-sound="${s}"]`);

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  await stubRecorder(page);
});

test.describe('Letters: «Вимова» — the sounds a child finds hard to say', () => {
  test('opens from the home screen: the child’s sounds start as в, л, ш, ж, ч, щ; the grown-up picks others in «Батькам»', async ({ page }) => {
    await page.goto('/#/');
    await page.locator('#btn-open-speech').click();
    await settled(page);
    await expect(page).toHaveURL(/#\/speech$/);
    await expect(page).toHaveTitle('Вимова · Літери · Першачок');
    await expect(page.locator('[data-nav="home"]')).toHaveAttribute('aria-current', 'page');
    // the child's screen only says which sounds; the picker is the grown-up's page
    await expect(page.locator('#speech-groups')).toBeHidden();
    await expect(page.locator('#speech-sounds-now')).toHaveText('Ш, Ж, Ч, Щ, Л, В');
    await page.getByRole('link', { name: '✏️ Змінити (для дорослого)' }).click();
    await settled(page);
    await expect(page).toHaveURL(/#\/sounds$/);
    await expect(page).toHaveTitle('Звуки для «Вимови» · Батькам · Першачок');
    await expect(page.locator('[data-nav="parents"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#speech-groups [role="group"]')).toHaveCount(5);
    await expect(sounds(page)).toHaveCount(21);
    await expect(page.locator('#speech-groups [aria-pressed="true"]')).toHaveText(['Ш', 'Ж', 'Ч', 'Щ', 'Л', 'В']);
    await expect(page.locator('#speech-sounds-note')).toHaveText('Обрано: Ш, Ж, Ч, Щ, Л, В');

    // р on, ш off: kept after a reload
    await sound(page, 'р').click();
    await sound(page, 'ш').click();
    await expect(sound(page, 'р')).toHaveAttribute('aria-pressed', 'true');
    await expect(sound(page, 'ш')).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await settled(page);
    await expect(page.locator('#speech-sounds-note')).toHaveText('Обрано: Ж, Ч, Щ, Р, Л, В');
    // back to the exercises: they start from the new sounds
    await page.getByRole('link', { name: '🗣 До вправ «Вимови»' }).click();
    await expect(page).toHaveURL(/#\/speech$/);
    await expect(page.locator('#speech-sounds-now')).toHaveText('Ж, Ч, Щ, Р, Л, В');
  });

  test('the home has one title, «Вимова» in the bar; the card under it starts with what it is for', async ({ page }) => {
    await page.goto('/#/speech');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(['Вимова']);
    await expect(page.locator('#screen-speech')).toHaveAccessibleName('Вимова');
    await expect(page.locator('.speech-card').getByText('Вимова', { exact: false })).toHaveCount(0);
  });

  test('at most 8 sounds at once; with none chosen the note asks for one', async ({ page }) => {
    await page.goto('/#/sounds');
    await settled(page);
    for (const s of ['с', 'з']) await sound(page, s).click();
    await expect(page.locator('#speech-groups [aria-pressed="true"]')).toHaveCount(8);
    await sound(page, 'р').click();
    await expect(sound(page, 'р')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#swipe-toast')).toContainText('Не більше 8 звуків');
    for (const s of ['с', 'з', 'ш', 'ж', 'ч', 'щ', 'л', 'в']) await sound(page, s).click();
    await expect(page.locator('#speech-sounds-note')).toHaveText('Оберіть хоча б один звук.');
  });
});

test.describe('«Вимова»: «Туди й назад» — a syllable one way and the other', () => {
  test('ша → аш on the same magnets: the voice says each; «✓ Чисто» goes on, the round ends with the count', async ({ page }) => {
    await page.goto('/#/speech');
    await page.locator('#btn-open-mirror').click();
    await settled(page);
    await expect(page).toHaveURL(/#\/speech\/mirror$/);
    await expect(page).toHaveTitle('Туди й назад · Літери · Першачок');
    // the first of the child's sounds (ш), with а
    await expect(stage(page)).toHaveAttribute('data-text', 'ша');
    await expect(stage(page).locator('.sm-magnet')).toHaveText(['Ш', 'А']);
    await expect(page.locator('#sm-dir')).toHaveText('Туди ➡️');
    await expect(page.locator('#sm-count')).toHaveText('1 / 6');
    await expect.poll(() => spoken(page)).toContain('ша');

    await page.locator('#btn-sm-next').click();
    await expect(stage(page)).toHaveAttribute('data-text', 'аш');
    await expect(stage(page).locator('.sm-magnet')).toHaveText(['А', 'Ш']);
    await expect(page.locator('#sm-dir')).toHaveText('⬅️ Назад');
    await expect(page.locator('#btn-sm-next')).toHaveText('Далі ➡️');
    await expect.poll(() => spoken(page)).toContain('аш');

    // the grown-up marks: «✓ Чисто» goes on to the next syllable
    await page.locator('#btn-sm-clean').click();
    await expect(stage(page)).toHaveAttribute('data-text', 'шо');
    await expect(page.locator('#sm-count')).toHaveText('2 / 6');
    // «✗ Ще раз» stays, says it slowly and tells how
    await page.locator('#btn-sm-again').click();
    await expect(stage(page)).toHaveAttribute('data-text', 'шо');
    await expect(page.locator('#hint-text-sm')).toContainText('повільно');
    await expect.poll(() => page.evaluate(() => window.__rates.at(-1))).toBeLessThan(0.8);
    // the rest marked clean (each syllable there and back)
    await page.locator('#btn-sm-clean').click(); // шо → ош
    for (let i = 0; i < 9; i++) await page.locator('#btn-sm-clean').click();
    await expect(page.locator('#hint-sm')).toHaveClass(/success-banner/);
    await expect(page.locator('#hint-text-sm')).toHaveText('Молодець! Чисто: 10 з 11 ⭐');
    await expect(page.locator('#sm-mark')).toBeHidden();
    await expect(page.locator('#btn-sm-next')).toHaveText('🔁 Ще раз');
    await page.locator('#btn-sm-next').click();
    await expect(stage(page)).toHaveAttribute('data-text', 'ша');
    await expect(page.locator('#sm-mark')).toBeVisible();
  });

  test('the sound and the mode: in the address and the settings; a chain, between the vowels', async ({ page }) => {
    await page.goto('/#/speech/mirror/к');
    await settled(page);
    // к is not among the child's sounds: it is added to the choice
    await expect(stage(page)).toHaveAttribute('data-text', 'ка');
    await page.locator('#sm-settings summary').click();
    await expect(page.locator('#sm-sounds [aria-pressed="true"]')).toHaveText('К');
    await page.locator('#sm-sounds').getByRole('button', { name: 'Звук Ш' }).click();
    await expect(page).toHaveURL(/#\/speech\/mirror\/%D1%88$/);
    await expect(stage(page)).toHaveAttribute('data-text', 'ша');

    await page.locator('#sm-modes').getByRole('button', { name: 'Ланцюжок' }).click();
    await expect(stage(page)).toHaveAttribute('data-text', 'ша-шо-шу');
    await expect(stage(page)).toHaveClass(/is-long/);
    await expect(page.locator('#sm-count')).toHaveText('1 / 3');
    // said syllable by syllable, with a pause between
    await expect.poll(async () => (await spoken(page)).replace(/ \| /g, ' ')).toContain('ша, шо, шу');
    await page.locator('#btn-sm-next').click();
    await expect(stage(page)).toHaveAttribute('data-text', 'аш-ош-уш');

    await page.locator('#sm-modes').getByRole('button', { name: 'Між голосними' }).click();
    await expect(stage(page)).toHaveAttribute('data-text', 'аша');
    await expect(page.locator('#sm-dir')).toHaveText('Між голосними');
    await expect(page.locator('#btn-sm-next')).toHaveText('Далі ➡️');
    await page.locator('#btn-sm-next').click();
    await expect(stage(page)).toHaveAttribute('data-text', 'ошо');

    // the mode is kept
    await page.goto('/#/speech/mirror');
    await page.reload();
    await settled(page);
    await expect(page.locator('#sm-settings .ex-settings-sum')).toContainText('Між голосними');
  });

  test('a tap on a magnet plays its sound alone', async ({ page }) => {
    await page.goto('/#/speech/mirror/л');
    await settled(page);
    await stage(page).locator('.sm-magnet').first().click();
    await expect.poll(() => page.evaluate(() => window.__played)).toContain('sounds/l.mp3');
  });

  test('«🎙 Скажи» records the child, plays it back at once; «▶️ Мій голос» plays it again; the microphone is let go', async ({ page }) => {
    await page.goto('/#/speech/mirror');
    await settled(page);
    const rec = page.locator('#btn-sm-record');
    await expect(page.locator('#btn-sm-play')).toBeHidden();
    await rec.click();
    await expect(rec).toHaveClass(/is-recording/);
    await expect(rec).toContainText('Стоп');
    await rec.click();
    await expect(rec).not.toHaveClass(/is-recording/);
    await expect(rec).toContainText('Скажи');
    await expect(page.locator('#btn-sm-play')).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.__played.filter((u) => u.startsWith('blob:')).length)).toBe(1);
    await expect.poll(() => page.evaluate(() => window.__tracksStopped)).toBe(1);
    await page.locator('#btn-sm-play').click();
    await expect.poll(() => page.evaluate(() => window.__played.filter((u) => u.startsWith('blob:')).length)).toBe(2);
    // the next syllable: the recording is dropped
    await page.locator('#btn-sm-next').click();
    await expect(page.locator('#btn-sm-play')).toBeHidden();
  });

  test('on iPhone the audio session lets the microphone in for the recording, then goes back to «playback»', async ({ page }) => {
    await stubAudioSession(page);
    await page.goto('/#/speech/mirror');
    await settled(page);
    const rec = page.locator('#btn-sm-record');
    await rec.click();
    await expect(rec).toHaveClass(/is-recording/);
    expect(await page.evaluate(() => window.__sessionWhileRecording)).toBe('play-and-record');
    await rec.click();
    await expect(page.locator('#btn-sm-play')).toBeVisible();
    // back to «playback»: the letters' sounds play with the silent switch on
    expect(await page.evaluate(() => navigator.audioSession.type)).toBe('playback');
    expect(await page.evaluate(() => window.__sessionTypes)).toEqual(['play-and-record', 'playback']);
    await expect(page.locator('#hint-text-sm')).not.toContainText('мікрофон');
  });

  test('recording stops by itself after 5 s, and when the child leaves the screen', async ({ page }) => {
    await page.clock.install();
    await page.goto('/#/speech/mirror');
    await settled(page);
    const rec = page.locator('#btn-sm-record');
    await rec.click();
    await expect(rec).toHaveClass(/is-recording/);
    await page.clock.runFor(5100);
    await expect(rec).not.toHaveClass(/is-recording/);
    await rec.click();
    await expect(rec).toHaveClass(/is-recording/);
    await page.goto('/#/speech');
    await expect.poll(() => page.evaluate(() => window.__tracksStopped)).toBe(2);
  });
});

test.describe('«Вимова»: no microphone', () => {
  test('a refused microphone: the hint says how to allow it', async ({ page }) => {
    await stubRecorder(page, { allowed: false });
    await page.goto('/#/speech/mirror');
    await settled(page);
    await page.locator('#btn-sm-record').click();
    await expect(page.locator('#hint-text-sm')).toContainText('Мікрофон не дозволено');
    await expect(page.locator('#btn-sm-record')).not.toHaveClass(/is-recording/);
  });

  test('a microphone that will not start: the hint gives the browser\'s reason, for the adult', async ({ page }) => {
    await stubRecorder(page, { failWith: 'NotReadableError' });
    await stubAudioSession(page);
    await page.goto('/#/speech/mirror');
    await settled(page);
    await page.locator('#btn-sm-record').click();
    await expect(page.locator('#hint-text-sm')).toContainText('Не вдалося увімкнути мікрофон (NotReadableError).');
    expect(await page.evaluate(() => navigator.audioSession.type)).toBe('playback');
  });

  test('a browser that cannot record: no «Скажи» button, the rest works', async ({ page }) => {
    await page.addInitScript(() => { delete window.MediaRecorder; });
    await page.goto('/#/speech/mirror');
    await settled(page);
    await expect(page.locator('#btn-sm-record')).toBeHidden();
    await expect(page.locator('#btn-sm-listen')).toBeVisible();
    await expect(stage(page)).toHaveAttribute('data-text', 'ша');
  });
});
