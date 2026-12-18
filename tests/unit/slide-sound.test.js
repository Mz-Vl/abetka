import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import {
  SlideSound,
  AUDIBLE_LEVEL, MIN_LAST, MIN_LONG, SHORT_SOUND, SOUND_FILES, TARGET_LEVEL, highPass, soundRegion, soundUrl,
  sustainData,
} from '../../js/audio/slide-sound.js';
import { BLEND_VOWELS, LONG_CONSONANTS, SHORT_CONSONANTS } from '../../js/data/reading.js';

const SR = 8000;
/** silence, then a sine of `freq` Hz, then silence (seconds). */
function tone({ before = 0.2, length = 0.8, after = 0.3, freq = 220, amp = 0.3 } = {}) {
  const x = new Float32Array(Math.round((before + length + after) * SR));
  const s = Math.round(before * SR);
  for (let i = 0; i < Math.round(length * SR); i++) x[s + i] = amp * Math.sin((2 * Math.PI * freq * i) / SR);
  return x;
}
const rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
/** Zero crossings per second ≈ 2 × the frequency. */
const crossings = (x) => { let n = 0; for (let i = 1; i < x.length; i++) if ((x[i - 1] < 0) !== (x[i] < 0)) n++; return n / (x.length / SR); };

describe('recorded sounds for the reading path', () => {
  it('every consonant (long and short) and every vowel of the syllables has a recording in sounds/', () => {
    for (const ch of [...LONG_CONSONANTS, ...SHORT_CONSONANTS, ...BLEND_VOWELS, 'я', 'ю', 'є', 'ї']) {
      const url = soundUrl(ch);
      expect(url, ch).toMatch(/^sounds\/[a-z]+\.mp3$/);
      expect(existsSync(new URL(`../../${url}`, import.meta.url)), url).toBe(true);
    }
    for (const file of Object.values(SOUND_FILES)) expect(existsSync(new URL(`../../sounds/${file}.mp3`, import.meta.url)), file).toBe(true);
  });

  it('finds the file by the letter in any case; a letter without a recording gives null', () => {
    expect(soundUrl('М')).toBe('sounds/m.mp3');
    expect(soundUrl('г')).toBe('sounds/h.mp3');
    expect(soundUrl('ґ')).toBe('sounds/g.mp3');
    expect(soundUrl('ч')).toBe('sounds/ch.mp3');
    expect(soundUrl('ц')).toBe('sounds/ts.mp3');
    expect(soundUrl('Щ')).toBe('sounds/shch.mp3');
    expect(soundUrl('Я')).toBe('sounds/ya.mp3');
    expect(soundUrl('є')).toBe('sounds/ye.mp3');
    expect(soundUrl('ь')).toBeNull();
  });

  it('finds where the sound is between the silences', () => {
    const { start, end } = soundRegion(tone(), SR);
    expect(start).toBeCloseTo(0.2, 1);
    expect(end).toBeCloseTo(1.0, 1);
    expect(soundRegion(new Float32Array(800), SR)).toEqual({ start: 0, end: 0 });
  });

  it('a long sound plays as recorded up to its last quarter, then goes back and forth over its middle', () => {
    const x = tone();
    const { data, loopStart, loopEnd } = sustainData(x, SR, { long: true });
    expect(loopEnd).toBeCloseTo(data.length / SR, 5);
    const ls = Math.round(loopStart * SR);
    // the loop starts where the first quarter of the 0.8 s sound ends (± a waveform peak)
    expect(loopStart).toBeCloseTo(0.2, 1);
    // first: the recording itself (scaled), from the start of the sound up to its last quarter
    const s = Math.round(0.2 * SR);
    const turn = (data.length + ls) / 2; // forwards to the turn, then the same way back
    const k = data[100] / x[s + 100];
    for (let i = 100; i < turn - 1; i += 37) expect(data[i]).toBeCloseTo(x[s + i] * k, 2);
    // then backwards: the second half of the loop mirrors the first
    for (let i = 1; i < (data.length - ls) / 2 - 1; i += 29) expect(data[data.length - i]).toBeCloseTo(data[ls + i], 3);
    expect(turn / SR).toBeLessThanOrEqual(0.6 + 0.01);
  });

  it.each([131, 197, 233, 271, 311])('nothing jumps while a sound is held: not at the turns, not at the loop start (%i Hz)', (freq) => {
    const { data, loopStart } = sustainData(tone({ freq }), SR, { long: true });
    const ls = Math.round(loopStart * SR);
    let maxStep = 0;
    for (let i = 1; i < ls; i++) maxStep = Math.max(maxStep, Math.abs(data[i] - data[i - 1]));
    // the whole held part, played twice round, including the jump from the end back to the loop start
    const held = [...data.subarray(ls), ...data.subarray(ls), data[ls]];
    for (let i = 1; i < held.length; i++) expect(Math.abs(held[i] - held[i - 1])).toBeLessThanOrEqual(maxStep * 1.02);
    // and the waveform does not bend sharply where it turns back (a kink is heard as a click)
    let maxBend = 0;
    for (let i = 1; i < ls - 1; i++) maxBend = Math.max(maxBend, Math.abs(data[i + 1] - 2 * data[i] + data[i - 1]));
    for (let i = 1; i < held.length - 1; i++) expect(Math.abs(held[i + 1] - 2 * held[i] + held[i - 1])).toBeLessThanOrEqual(maxBend * 1.1);
  });

  it('a held sound does not swell and fade: its level is evened out', () => {
    // a sound that slowly swells from quiet to loud, like a voice that is not steady
    const x = tone({ length: 1.2 });
    const s = Math.round(0.2 * SR);
    for (let i = 0; i < Math.round(1.2 * SR); i++) x[s + i] *= 0.3 + 0.7 * (i / (1.2 * SR));
    const { data, loopStart } = sustainData(x, SR, { long: true });
    const held = data.subarray(Math.round(loopStart * SR));
    const win = Math.round(0.05 * SR);
    const levels = [];
    for (let i = 0; i + win <= held.length; i += win) levels.push(rms(held.subarray(i, i + win)));
    // a swell of 0.3 → 1 (10 dB) is brought within about 1.5 dB
    expect(20 * Math.log10(Math.max(...levels) / Math.min(...levels))).toBeLessThan(1.5);
  });

  it('never plays the end of a recording (a release like «мммə»)', () => {
    // a 220 Hz sound whose last quarter turns into 1000 Hz
    const x = tone({ length: 0.6, after: 0 });
    const tail = tone({ before: 0, length: 0.2, after: 0.3, freq: 1000 });
    const all = new Float32Array(x.length + tail.length);
    all.set(x); all.set(tail, x.length);
    const { data } = sustainData(all, SR, { long: true });
    expect(crossings(data)).toBeLessThan(2 * 220 * 1.2);
  });

  it('a short sound is its first moments only, fading out, and does not loop', () => {
    const { data, loopStart, loopEnd } = sustainData(tone({ length: 0.4 }), SR, { long: false });
    expect(loopStart).toBeNull();
    expect(loopEnd).toBeNull();
    expect(data.length).toBeLessThanOrEqual(Math.round(SHORT_SOUND * SR));
    expect(Math.abs(data[data.length - 1])).toBeLessThan(0.01);
  });

  it('a short sound is taken around its burst, not the quiet murmur before it («б», «д»)', () => {
    // a quiet murmur longer than SHORT_SOUND, then the loud burst, then a fading tail
    const x = new Float32Array(Math.round(1 * SR));
    const at = (t) => Math.round(t * SR);
    for (let i = at(0.1); i < at(0.4); i++) x[i] = 0.1 * Math.sin((2 * Math.PI * 150 * i) / SR);
    for (let i = at(0.4); i < at(0.45); i++) x[i] = 0.6 * Math.sin((2 * Math.PI * 1200 * i) / SR);
    for (let i = at(0.45); i < at(0.6); i++) x[i] = 0.1 * Math.sin((2 * Math.PI * 1200 * i) / SR);
    const { data } = sustainData(x, SR, { long: false });
    expect(data.length).toBeLessThanOrEqual(Math.round(SHORT_SOUND * SR));
    // the burst is in it: its loudest part is far louder than the murmur at its start
    const frame = Math.round(0.01 * SR);
    const levels = [];
    for (let i = 0; i + frame <= data.length; i += frame) levels.push(rms(data.subarray(i, i + frame)));
    const loudest = levels.indexOf(Math.max(...levels));
    expect(loudest * 0.01).toBeGreaterThan(0.05); // some murmur before the burst is kept
    expect(Math.max(...levels)).toBeGreaterThan(5 * levels[1]);
  });

  it('a short sound that fits in SHORT_SOUND is played whole, even with its burst at the end («щ» = «ш» + «ч»)', () => {
    const x = new Float32Array(Math.round(0.6 * SR));
    const at = (t) => Math.round(t * SR);
    for (let i = at(0.1); i < at(0.28); i++) x[i] = 0.1 * Math.sin((2 * Math.PI * 1800 * i) / SR); // «ш»
    for (let i = at(0.28); i < at(0.31); i++) x[i] = 0.5 * Math.sin((2 * Math.PI * 1200 * i) / SR); // «ч»
    const { start, end } = soundRegion(x, SR);
    const { data } = sustainData(x, SR, { long: false });
    expect(end - start).toBeLessThan(SHORT_SOUND);
    expect(data.length).toBe(Math.round(end * SR) - Math.round(start * SR));
  });

  it('the recordings of «ч», «ц», «щ» are the consonant only: no vowel (a voiced low sound) after it', () => {
    // checked by the sound files' length: trimmed recordings are a quarter of a second at most, a vowel adds more
    for (const ch of ['ч', 'ц', 'щ']) {
      const size = statSync(new URL(`../../${soundUrl(ch)}`, import.meta.url)).size;
      expect(size, ch).toBeLessThan(8000);
    }
  });

  it('a low sound a phone hardly plays («ммм», «ннн») is made louder; a high one stays at the common level', () => {
    const low = sustainData(tone({ freq: 250 }), SR).data;
    const high = sustainData(tone({ freq: 1500 }), SR).data;
    expect(rms(high)).toBeCloseTo(TARGET_LEVEL, 2);
    expect(rms(low)).toBeGreaterThan(TARGET_LEVEL * 1.2);
    expect(rms(highPass(low.subarray(800), SR, 400))).toBeGreaterThanOrEqual(AUDIBLE_LEVEL * 0.95);
    expect(Math.max(...low.map(Math.abs))).toBeLessThanOrEqual(0.95 + 1e-6);
  });

  it('the high-pass keeps high sounds and takes away low ones', () => {
    const level = (freq) => rms(highPass(tone({ before: 0, after: 0, freq, amp: 0.5 }), SR, 400).subarray(400));
    expect(level(2000)).toBeCloseTo(0.5 / Math.SQRT2, 1);
    expect(level(60)).toBeLessThan(0.02);
  });

  it('a quiet sound is made as loud as the others, without clipping', () => {
    const quiet = sustainData(tone({ amp: 0.02 }), SR).data;
    const loud = sustainData(tone({ amp: 0.9 }), SR).data;
    expect(rms(quiet)).toBeCloseTo(rms(loud), 2);
    for (const d of [quiet, loud]) expect(Math.max(...d.map(Math.abs))).toBeLessThanOrEqual(0.95 + 1e-6);
    expect(Math.abs(quiet[0])).toBeLessThan(0.01); // fades in: no click
  });
});

describe('SlideSound and the audio of the page', () => {
  it('remembers how the wake-up of the audio ended (shown on the voice check page)', async () => {
    const sound = new SlideSound();
    expect(sound.lastResume).toBe('none');
    const job = sound.wake({ resume: () => Promise.resolve() });
    expect(sound.lastResume).toBe('pending');
    await job;
    expect(sound.lastResume).toBe('ok');
    await expect(sound.wake({ resume: () => Promise.reject(new Error('not allowed')) })).rejects.toThrow('not allowed');
    expect(sound.lastResume).toBe('error: not allowed');
    await expect(sound.wake({ resume: () => { throw new Error('no audio'); } })).rejects.toThrow('no audio');
    expect(sound.lastResume).toBe('error: no audio');
  });

  it('loading the sounds makes no audio that plays (outside a browser: nothing is loaded, nothing is made)', async () => {
    const sound = new SlideSound();
    expect(await sound.load('м', true)).toBe(null);
    expect(sound.ctx).toBe(null);
  });
});

/** A context that plays nothing; its clock is the (fake) time. */
function fakeContext() {
  const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} });
  return {
    state: 'running',
    get currentTime() { return Date.now() / 1000; },
    destination: {},
    createBufferSource: () => ({ connect: (g) => g, start() {}, stop() {} }),
    createGain: () => ({ gain: param(), connect() {} }),
    suspend() { return Promise.resolve(); },
    resume() { return Promise.resolve(); },
  };
}

/** A SlideSound with ready sounds: м, с, а long; к, б short (0.25 s); it records what starts and stops. */
function readySound() {
  const sound = new SlideSound();
  sound.ctx = fakeContext();
  const long = { buffer: { duration: 1 }, loopStart: 0.2, loopEnd: 1 };
  const short = { buffer: { duration: 0.25 }, loopStart: null, loopEnd: null };
  for (const ch of ['м', 'с', 'а']) sound.ready.set(soundUrl(ch), long);
  for (const ch of ['к', 'б']) sound.ready.set(soundUrl(ch), short);
  const log = [];
  sound.emit = (ch, action) => log.push(`${action} ${ch}`.trim());
  return { sound, log, played: () => log.filter((l) => l.startsWith('play')).map((l) => l.slice(5)) };
}

describe('SlideSound: every letter is heard, however quick the finger', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => vi.useRealTimers());

  it('a long sound is not cut when the finger moves on: the next letter waits until it has played MIN_LONG', () => {
    const { sound, played } = readySound();
    sound.play('с');
    vi.advanceTimersByTime(200);
    sound.play('а'); // the finger is already on «а»
    sound.play('а');
    expect(played()).toEqual(['с']);
    vi.advanceTimersByTime(MIN_LONG * 1000 - 200 - 10);
    expect(played()).toEqual(['с']);
    vi.advanceTimersByTime(20);
    expect(played()).toEqual(['с', 'а']);
  });

  it('a slow finger is followed at once: a sound that has played its least gives way', () => {
    const { sound, played } = readySound();
    sound.play('м');
    vi.advanceTimersByTime(MIN_LONG * 1000 + 300);
    sound.play('а');
    expect(played()).toEqual(['м', 'а']);
  });

  it('a short sound plays to its end before the vowel', () => {
    const { sound, played } = readySound();
    sound.play('б');
    vi.advanceTimersByTime(50);
    sound.play('а');
    vi.advanceTimersByTime(190);
    expect(played()).toEqual(['б']);
    vi.advanceTimersByTime(20);
    expect(played()).toEqual(['б', 'а']);
  });

  it('no letter is skipped: waiting letters play in order («мак»)', () => {
    const { sound, played } = readySound();
    sound.play('м');
    sound.play('а');
    sound.play('к');
    vi.advanceTimersByTime(3000);
    expect(played()).toEqual(['м', 'а', 'к']);
  });

  it('at the end of the slide the last sound plays on MIN_LAST, then it is quiet and the voice may speak', async () => {
    const { sound, log } = readySound();
    sound.play('м');
    vi.advanceTimersByTime(MIN_LONG * 1000);
    sound.play('а');
    vi.advanceTimersByTime(100);
    sound.release();
    const spoken = vi.fn();
    sound.afterQuiet(spoken);
    vi.advanceTimersByTime(MIN_LAST * 1000 - 100 - 10);
    expect(log).not.toContain('stop а');
    vi.advanceTimersByTime(20);
    expect(log).toContain('stop а');
    expect(spoken).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(spoken).toHaveBeenCalledOnce();
  });

  it('a release while letters still wait lets them all play, then ends after the last one', () => {
    const { sound, log, played } = readySound();
    sound.play('м');
    sound.play('а');
    sound.release();
    vi.advanceTimersByTime(MIN_LONG * 1000 + 10);
    expect(played()).toEqual(['м', 'а']);
    expect(log).not.toContain('stop а');
    vi.advanceTimersByTime(MIN_LAST * 1000);
    expect(log).toContain('stop а');
  });

  it('a short last letter plays to its end, then stops («мак»: «к»)', () => {
    const { sound, log } = readySound();
    sound.play('а');
    vi.advanceTimersByTime(MIN_LONG * 1000);
    sound.play('к');
    sound.release();
    vi.advanceTimersByTime(240);
    expect(log).not.toContain('stop к');
    vi.advanceTimersByTime(20);
    expect(log).toContain('stop к');
  });

  it('stop() (the finger is lifted, the screen is left) is quiet at once: nothing waiting plays', () => {
    const { sound, log, played } = readySound();
    sound.play('м');
    sound.play('а');
    sound.stop();
    expect(log).toContain('stop м');
    vi.advanceTimersByTime(3000);
    expect(played()).toEqual(['м']);
    // the next slide starts afresh: nothing left over from the last one
    sound.play('с');
    sound.play('а');
    vi.advanceTimersByTime(3000);
    expect(played()).toEqual(['м', 'с', 'а']);
  });

  it('turning the sound off while the finger moves stops it and what waits', () => {
    const { sound, played } = readySound();
    let on = true;
    sound.enabled = () => on;
    sound.play('м');
    sound.play('а');
    on = false;
    sound.play('а');
    vi.advanceTimersByTime(3000);
    expect(played()).toEqual(['м']);
  });
});

/**
 * Like a recording of «я»: silence, [й] (a pitch falling from 2400 to 1200 Hz in 0.15 s), the vowel (1200 Hz) held
 * for 1.1 s and fading in its last 0.3 s, silence.
 */
function iotatedTone() {
  const x = new Float32Array(Math.round(1.6 * SR));
  let phase = 0;
  const from = Math.round(0.05 * SR);
  const g = Math.round(0.15 * SR);
  const v = Math.round(1.1 * SR);
  const fade = Math.round(0.3 * SR);
  for (let i = 0; i < g + v; i++) {
    const freq = i < g ? 2400 - (1200 * i) / g : 1200;
    const amp = i < g + v - fade ? 0.4 : 0.4 * ((g + v - i) / fade);
    phase += (2 * Math.PI * freq) / SR;
    x[from + i] = amp * Math.sin(phase);
  }
  return x;
}

describe('я, ю, є, ї: [й] once at the start, then the vowel held («йааааа», not «я-я-я»)', () => {
  it('their recordings are the long ones (about 1.6 s: [й] and a held vowel), not the old tenth-of-a-second vowel', () => {
    // 128 kbit/s mono: 16 kB a second; the short ones were 0.6–0.7 s (under 28 kB)
    for (const ch of ['я', 'ю', 'є', 'ї']) expect(statSync(new URL(`../../${soundUrl(ch)}`, import.meta.url)).size, ch).toBeGreaterThan(35000);
  });

  it('starts with [й], and the loop goes back and forth over the vowel only', () => {
    const x = iotatedTone();
    const { data, loopStart, loopEnd } = sustainData(x, SR);
    expect(loopStart).not.toBeNull();
    // [й] is heard once: the first moments are its high pitch
    expect(crossings(data.subarray(0, Math.round(0.04 * SR))) / 2).toBeGreaterThan(1800);
    // the loop starts after [й] (0.15 s) and holds 1200 Hz all along, both ways
    expect(loopStart).toBeGreaterThan(0.15);
    const loop = data.subarray(Math.round(loopStart * SR), Math.round(loopEnd * SR));
    for (let i = 0; i + Math.round(0.05 * SR) <= loop.length; i += Math.round(0.05 * SR)) {
      const hz = crossings(loop.subarray(i, i + Math.round(0.05 * SR))) / 2;
      expect(Math.abs(hz - 1200), `${i / SR} s`).toBeLessThan(80);
    }
  });

  it('the page loads я, ю, є, ї like the other vowels: held', async () => {
    const x = iotatedTone();
    const sound = new SlideSound();
    sound.offline = {
      decodeAudioData: (bytes, resolve) => resolve({ getChannelData: () => x, sampleRate: SR }),
      createBuffer: (n, length) => { const d = new Float32Array(length); return { duration: length / SR, getChannelData: () => d }; },
    };
    const realFetch = globalThis.fetch;
    globalThis.fetch = () => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) });
    try {
      for (const ch of ['Я', 'ю', 'є', 'ї']) expect((await sound.load(ch, true)).loopStart, ch).not.toBeNull();
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
