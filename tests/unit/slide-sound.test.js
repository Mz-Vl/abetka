import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import {
  LOOP_FADE, SHORT_SOUND, SOUND_FILES, TARGET_LEVEL, soundRegion, soundUrl, sustainData,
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

  it('a long sound: its onset, then a loop of the steady middle that joins without a jump', () => {
    const { data, loopStart, loopEnd } = sustainData(tone(), SR, { long: true });
    expect(loopStart).toBeGreaterThan(0.2 + LOOP_FADE - 0.02);
    expect(loopEnd).toBeCloseTo(data.length / SR, 5);
    // the loop is the middle half of the 0.8 s sound
    expect(loopEnd - loopStart).toBeCloseTo(0.4 - LOOP_FADE, 1);
    const ls = Math.round(loopStart * SR);
    let maxStep = 0;
    for (let i = ls; i < data.length - 1; i++) maxStep = Math.max(maxStep, Math.abs(data[i + 1] - data[i]));
    // jumping from the loop end back to its start is no bigger than a step inside the sound
    expect(Math.abs(data[ls] - data[data.length - 1])).toBeLessThanOrEqual(maxStep * 1.05);
    expect(rms(data.subarray(ls))).toBeCloseTo(TARGET_LEVEL, 1);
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
