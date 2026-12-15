import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import {
  SlideSound,
  SHORT_SOUND, SOUND_FILES, TARGET_LEVEL, soundRegion, soundUrl, sustainData,
} from '../../js/audio/slide-sound.js';
import { BLEND_VOWELS, LONG_CONSONANTS } from '../../js/data/reading.js';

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
  it('every long consonant and every vowel of the syllables has a recording in sounds/', () => {
    for (const ch of [...LONG_CONSONANTS, ...BLEND_VOWELS]) {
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
    expect(soundUrl('ц')).toBeNull();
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
