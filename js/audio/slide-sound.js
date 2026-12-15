/**
 * Recorded sounds under the reading path (sounds/*.mp3): while the finger slides under «м», «ммм» sounds, then
 * «ааа» while it is under «а». A sound lasts as long as the finger is on its letter: the steady middle of the
 * recording is looped, with a crossfade so the loop has no click. The ends of a recording are never played,
 * so a release at the end of a file («мммə») is not heard either.
 *
 * The device voice still says the whole syllable at the end: it cannot say a single sound («ем» for «м»).
 */

/** The recorded sound for each letter (the file name in sounds/). ц, ч, щ have no recording yet. */
export const SOUND_FILES = {
  а: 'a', о: 'o', у: 'u', и: 'y', і: 'i', е: 'e',
  м: 'm', н: 'n', л: 'l', с: 's', в: 'v', з: 'z', ш: 'sh', ж: 'zh', р: 'r', ф: 'f', х: 'kh', г: 'h',
  т: 't', к: 'k', п: 'p', д: 'd', б: 'b', ґ: 'g',
};

/** The URL of a letter's sound, or null when there is no recording. */
export function soundUrl(ch) {
  const file = SOUND_FILES[String(ch).toLowerCase()];
  return file ? `sounds/${file}.mp3` : null;
}

/** Frames (s) used to find where the sound is. */
const FRAME = 0.01;

/**
 * Where the sound is in a recording: { start, end } in seconds, between the silence before and after it.
 * A frame counts as sound when its level is at least `threshold` of the loudest frame.
 */
export function soundRegion(samples, sampleRate, threshold = 0.1) {
  const n = Math.max(1, Math.round(FRAME * sampleRate));
  const levels = [];
  for (let i = 0; i < samples.length; i += n) {
    let sum = 0;
    const end = Math.min(samples.length, i + n);
    for (let k = i; k < end; k++) sum += samples[k] * samples[k];
    levels.push(Math.sqrt(sum / (end - i)));
  }
  const peak = Math.max(0, ...levels);
  if (peak === 0) return { start: 0, end: 0 };
  const first = levels.findIndex((l) => l >= peak * threshold);
  const last = levels.length - 1 - [...levels].reverse().findIndex((l) => l >= peak * threshold);
  return { start: first * FRAME, end: Math.min(samples.length / sampleRate, (last + 1) * FRAME) };
}

/** A short sound (т, к, п…) is played once: this much of it (s), never the vowel a recording may add. */
export const SHORT_SOUND = 0.15;
/** The crossfade that joins the end of the loop to its start (s). */
export const LOOP_FADE = 0.05;
/** The level every sound is brought to (RMS), so quiet «ссс» is as loud as «ааа». */
export const TARGET_LEVEL = 0.12;

/**
 * Builds the samples to play: { data, loopStart, loopEnd } (loop points in seconds, null for a short sound).
 * A long sound: its onset, then the steady middle half of the recording that loops without a click —
 * the last LOOP_FADE of the loop is blended into the samples just before the loop starts.
 * A short sound: its first SHORT_SOUND seconds with a quick fade out.
 * The level is evened out to TARGET_LEVEL (with the peak kept under 0.95).
 */
export function sustainData(samples, sampleRate, { long = true } = {}) {
  const { start, end } = soundRegion(samples, sampleRate);
  const at = (t) => Math.max(0, Math.min(samples.length, Math.round(t * sampleRate)));
  const s = at(start);
  const e = at(end);
  let data;
  let loopStart = null;
  let loopEnd = null;
  const fade = Math.round(LOOP_FADE * sampleRate);
  if (long && e - s > 4 * fade) {
    // the steady middle: skip the first and the last quarter of the sound (onset and release)
    const a = s + Math.round((e - s) / 4);
    const b = e - Math.round((e - s) / 4);
    const onset = samples.subarray(s, a + fade);
    const loop = Float32Array.from(samples.subarray(a + fade, b));
    // crossfade the end of the loop into what comes just before its start: the jump back is seamless
    for (let i = 0; i < fade; i++) {
      const t = (i + 1) / fade;
      const k = loop.length - fade + i;
      loop[k] = loop[k] * (1 - t) + samples[a + i] * t;
    }
    data = new Float32Array(onset.length + loop.length);
    data.set(onset, 0);
    data.set(loop, onset.length);
    loopStart = onset.length / sampleRate;
    loopEnd = data.length / sampleRate;
  } else {
    data = Float32Array.from(samples.subarray(s, Math.min(e, s + Math.round(SHORT_SOUND * sampleRate))));
    const out = Math.min(data.length, Math.round(0.03 * sampleRate));
    for (let i = 0; i < out; i++) data[data.length - out + i] *= 1 - (i + 1) / out;
  }
  // a short fade in: no click at the start
  const fadeIn = Math.min(data.length, Math.round(0.005 * sampleRate));
  for (let i = 0; i < fadeIn; i++) data[i] *= i / fadeIn;
  // even out the level
  let sum = 0;
  let peak = 0;
  for (const v of data) { sum += v * v; peak = Math.max(peak, Math.abs(v)); }
  const rms = Math.sqrt(sum / Math.max(1, data.length));
  if (rms > 0) {
    const gain = Math.min(TARGET_LEVEL / rms, 0.95 / peak);
    for (let i = 0; i < data.length; i++) data[i] *= gain;
  }
  return { data, loopStart, loopEnd };
}

/** How fast a sound fades in and out when the finger moves on or stops (s). */
const FADE = 0.04;

/**
 * Plays the recorded sounds under the path. Sounds are loaded when a syllable is shown and played only once
 * they are ready: a slow network never delays the slide — the sound is just not heard.
 * Every play and stop is also sent as a `slidesound` event ({ sound, action }) from `target`.
 */
export class SlideSound {
  constructor({ target = null, enabled = () => true } = {}) {
    this.target = target;
    this.enabled = enabled;
    this.ctx = null;
    this.loading = new Map(); // url → Promise
    this.ready = new Map(); // url → { buffer, loopStart, loopEnd }
    this.current = null; // { sound, source, gain }
  }

  context() {
    if (this.ctx) return this.ctx;
    const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!Ctx) return null;
    try { this.ctx = new Ctx(); } catch (e) { this.ctx = null; }
    return this.ctx;
  }

  /** Loads the sounds of the given letters (long — the consonant can be stretched). */
  prepare(letters) {
    for (const { ch, long } of letters) this.load(ch, long);
  }

  load(ch, long) {
    const url = soundUrl(ch);
    if (!url || this.loading.has(url)) return this.loading.get(url) || Promise.resolve(null);
    const ctx = this.context();
    if (!ctx || typeof fetch !== 'function') return Promise.resolve(null);
    const job = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((bytes) => new Promise((resolve, reject) => ctx.decodeAudioData(bytes, resolve, reject)))
      .then((decoded) => {
        const { data, loopStart, loopEnd } = sustainData(decoded.getChannelData(0), decoded.sampleRate, { long });
        const buffer = ctx.createBuffer(1, data.length, decoded.sampleRate);
        buffer.getChannelData(0).set(data);
        const item = { buffer, loopStart, loopEnd };
        this.ready.set(url, item);
        this.emit(ch, 'ready');
        return item;
      })
      .catch(() => null); // no file or no network: the slide works without the sound
    this.loading.set(url, job);
    return job;
  }

  isReady(ch) { return this.ready.has(soundUrl(ch)); }

  /** Call from a touch: browsers start sound only after one. */
  resume() {
    const ctx = this.context();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  /** Plays a letter's sound (stopping the one before); a long sound lasts until stop(). */
  play(ch) {
    // sound turned off while the finger is moving: stop at once
    if (!this.enabled()) { this.stop(); return; }
    if (this.current && this.current.sound === ch) return;
    this.stop();
    const item = this.ready.get(soundUrl(ch));
    if (!item || !this.ctx) return;
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = item.buffer;
    if (item.loopStart !== null) {
      source.loop = true;
      source.loopStart = item.loopStart;
      source.loopEnd = item.loopEnd;
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE);
    source.connect(gain).connect(ctx.destination);
    source.start();
    this.current = { sound: ch, source, gain };
    this.emit(ch, 'play');
  }

  /** Fades the sound out. */
  stop() {
    const cur = this.current;
    if (!cur) return;
    this.current = null;
    const t = this.ctx.currentTime;
    try {
      cur.gain.gain.cancelScheduledValues(t);
      cur.gain.gain.setValueAtTime(cur.gain.gain.value, t);
      cur.gain.gain.linearRampToValueAtTime(0, t + FADE);
      cur.source.stop(t + FADE + 0.01);
    } catch (e) { /* already stopped */ }
    this.emit(cur.sound, 'stop');
  }

  emit(sound, action) {
    if (this.target) this.target.dispatchEvent(new CustomEvent('slidesound', { bubbles: true, detail: { sound, action } }));
  }
}
