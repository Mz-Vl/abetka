/**
 * Recorded sounds under the reading path (sounds/*.mp3): while the finger slides under «м», «ммм» sounds, then
 * «ааа» while it is under «а». A sound lasts as long as the finger is on its letter: it plays as recorded, then
 * goes back and forth over its steady middle (see sustainData). The end of a recording is never played,
 * so a release at the end of a file («мммə») is not heard either.
 *
 * The device voice still says the whole syllable at the end: it cannot say a single sound («ем» for «м»).
 */

/**
 * The recorded sound for each letter (the file name in sounds/). я, ю, є, ї are their two sounds ([йа]), as at the
 * start of a syllable; after a consonant the syllable plays «а», «у», «е» instead (see makeSyllable). There are no
 * soft consonants yet: «л» in «ля» is the hard recording.
 */
export const SOUND_FILES = {
  а: 'a', о: 'o', у: 'u', и: 'y', і: 'i', е: 'e', я: 'ya', ю: 'yu', є: 'ye', ї: 'yi',
  м: 'm', н: 'n', л: 'l', с: 's', в: 'v', з: 'z', ш: 'sh', ж: 'zh', р: 'r', ф: 'f', х: 'kh', г: 'h',
  т: 't', к: 'k', п: 'p', д: 'd', б: 'b', ґ: 'g', ц: 'ts', ч: 'ch', щ: 'shch',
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

/**
 * A short sound (б, д, т, к…) is played once: this much of it (s), never the vowel a recording may add.
 * It is taken around its burst (the loudest moment), SHORT_LEAD before it: «б» and «д» start with a quiet
 * murmur, and the first moments of the recording alone would be the murmur without the «б!».
 * A sound that fits in SHORT_SOUND is played whole, even when its burst is at its end («щ» = «ш» + «ч»).
 */
export const SHORT_SOUND = 0.25;
export const SHORT_LEAD = 0.1;
/** The level every sound is brought to (RMS), so quiet «ссс» is as loud as «ааа». */
export const TARGET_LEVEL = 0.12;
/**
 * The least level a sound has where a phone speaker plays it (above AUDIBLE_FROM Hz). A phone hardly plays
 * low sounds, so a low «ммм» or «ннн» as loud as «ааа» is still heard much quieter: such a sound is made louder.
 */
export const AUDIBLE_LEVEL = 0.07;
export const AUDIBLE_FROM = 400;

/** The samples without what is below `freq` Hz (a 12 dB per octave high-pass). */
export function highPass(x, sampleRate, freq) {
  const w = (2 * Math.PI * freq) / sampleRate;
  const c = Math.cos(w);
  const alpha = Math.sin(w) / Math.SQRT2;
  const a0 = 1 + alpha;
  const b0 = (1 + c) / 2 / a0;
  const b1 = -(1 + c) / a0;
  const a1 = (-2 * c) / a0;
  const a2 = (1 - alpha) / a0;
  const out = new Float32Array(x.length);
  let x1 = 0; let x2 = 0; let y1 = 0; let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}

/** The RMS level of the samples. */
function rmsOf(x) {
  let sum = 0;
  for (const v of x) sum += v * v;
  return Math.sqrt(sum / Math.max(1, x.length));
}

/** Where the loudest FRAME of [from, to) starts (a sample index). */
function loudestFrame(x, from, to, sampleRate) {
  const n = Math.max(1, Math.round(FRAME * sampleRate));
  let best = from;
  let bestLevel = -1;
  for (let i = from; i < to; i += n) {
    let sum = 0;
    for (let k = i; k < Math.min(to, i + n); k++) sum += x[k] * x[k];
    if (sum > bestLevel) { bestLevel = sum; best = i; }
  }
  return best;
}
/** The window the loudness of a sound is measured over to even it out (s). */
const LEVEL_WINDOW = 0.04;

/** The loudness around every sample: RMS over LEVEL_WINDOW. */
function levelCurve(x, sampleRate) {
  const half = Math.max(1, Math.round((LEVEL_WINDOW * sampleRate) / 2));
  const sums = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) sums[i + 1] = sums[i] + x[i] * x[i];
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const a = Math.max(0, i - half);
    const b = Math.min(x.length, i + half);
    out[i] = Math.sqrt((sums[b] - sums[a]) / (b - a));
  }
  return out;
}

/**
 * Evens out the loudness of x from sample `from` on (the onset before it stays as recorded, with a short blend),
 * so a held sound does not swell and fade like waves.
 */
function evenLevel(x, from, sampleRate) {
  const level = levelCurve(x, sampleRate);
  let sum = 0;
  for (let i = from; i < x.length; i++) sum += level[i];
  const target = sum / Math.max(1, x.length - from);
  if (target === 0) return;
  const blend = Math.round(0.03 * sampleRate);
  for (let i = Math.max(0, from - blend); i < x.length; i++) {
    const w = Math.min(1, (i - (from - blend)) / blend);
    const g = level[i] > 0 ? Math.min(2, Math.max(0.5, target / level[i])) : 1;
    x[i] *= 1 + w * (g - 1);
  }
}

/**
 * The best place in [from, to] for the sound to turn back: a peak of the waveform (it turns there anyway),
 * high, and as even on both sides as possible — mirrored there, the wave runs on without a kink.
 */
function turnPoint(x, from, to) {
  let best = -1;
  let bestScore = Infinity;
  for (let i = Math.max(1, from); i <= Math.min(x.length - 2, to); i++) {
    if (!(x[i] >= x[i - 1] && x[i] >= x[i + 1]) || x[i] <= 0) continue;
    const score = Math.abs(x[i - 1] - x[i + 1]) - 0.01 * x[i];
    if (score < bestScore) { bestScore = score; best = i; }
  }
  return best < 0 ? Math.min(Math.max(from, 0), x.length - 1) : best;
}

/**
 * я, ю, є, ї: recordings of two sounds, [й] and the vowel. They are short — the vowel lasts a tenth of a second —
 * and any way of holding them longer was heard as «я-я-я» or a strange sound at the end on a real phone. So each is
 * played once, whole, as recorded (see sustainData); a finger that stays longer hears silence after it.
 */
export const IOTATED_SOUNDS = ['я', 'ю', 'є', 'ї'];


/**
 * Builds the samples to play: { data, loopStart, loopEnd } (loop points in seconds, null for a short sound).
 *
 * A long sound plays as recorded up to its last quarter, which is never played (a release like «мммə»).
 * If the finger stays longer, the sound goes on back and forth over its steady middle: backwards to the end of
 * the first quarter, then forwards again («ping-pong»). Played backwards, a held «ммм» or «ііі» sounds the same,
 * and nothing jumps: neither the level nor the pitch goes back to an earlier point at once, so there are no
 * waves («м-м-м») as with a plain loop. The turns are at peaks of the waveform, so it runs on smoothly there.
 * The loudness is evened out over the middle, so it does not swell either.
 *
 * iotated — a recording of я, ю, є, ї: played once, the whole sound as recorded, with a quick fade out; not held.
 * A short sound: SHORT_SOUND seconds around its burst, with a quick fade out.
 * The whole sound is brought to TARGET_LEVEL, and louder if a phone would play it quieter than AUDIBLE_LEVEL
 * (the peak is kept under 0.95).
 */
export function sustainData(samples, sampleRate, { long = true, iotated = false } = {}) {
  const { start, end } = soundRegion(samples, sampleRate);
  const at = (t) => Math.max(0, Math.min(samples.length, Math.round(t * sampleRate)));
  const s = at(start);
  const e = at(end);
  let data;
  let loopStart = null;
  let loopEnd = null;
  const q = Math.round((e - s) / 4);
  const search = Math.round(0.012 * sampleRate); // a period of a low voice: there is always a peak in it
  if (iotated) {
    data = Float32Array.from(samples.subarray(s, e));
    const out = Math.min(data.length, Math.round(0.03 * sampleRate));
    for (let i = 0; i < out; i++) data[data.length - out + i] *= 1 - (i + 1) / out;
  } else if (long && q > 2 * search) {
    const x = Float32Array.from(samples.subarray(s, e - q));
    evenLevel(x, q, sampleRate);
    const a = turnPoint(x, q, q + search);
    const b = turnPoint(x, x.length - 2 - search, x.length - 2);
    // forwards up to b, then backwards to just after a; the loop starts again at a
    data = new Float32Array(2 * b - a);
    data.set(x.subarray(0, b + 1));
    for (let k = 1; k < b - a; k++) data[b + k] = x[b - k];
    loopStart = a / sampleRate;
    loopEnd = data.length / sampleRate;
  } else {
    // from SHORT_LEAD before the burst, or earlier if the whole sound fits («щ»: «ш» first, its burst at the end)
    const lead = loudestFrame(samples, s, e, sampleRate) - Math.round(SHORT_LEAD * sampleRate);
    const from = Math.max(s, Math.min(lead, e - Math.round(SHORT_SOUND * sampleRate)));
    data = Float32Array.from(samples.subarray(from, Math.min(e, from + Math.round(SHORT_SOUND * sampleRate))));
    const out = Math.min(data.length, Math.round(0.03 * sampleRate));
    for (let i = 0; i < out; i++) data[data.length - out + i] *= 1 - (i + 1) / out;
  }
  // a short fade in: no click at the start
  const fadeIn = Math.min(data.length, Math.round(0.005 * sampleRate));
  for (let i = 0; i < fadeIn; i++) data[i] *= i / fadeIn;
  // bring the sound to one level
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  const rms = rmsOf(data);
  const audible = rmsOf(highPass(data, sampleRate, AUDIBLE_FROM));
  if (rms > 0) {
    const gain = Math.min(Math.max(TARGET_LEVEL / rms, audible > 0 ? AUDIBLE_LEVEL / audible : 0), 0.95 / peak);
    for (let i = 0; i < data.length; i++) data[i] *= gain;
  }
  return { data, loopStart, loopEnd };
}

/** How fast a sound fades in and out when the finger moves on or stops (s). */
const FADE = 0.04;
/**
 * The least time a long sound («ммм», «ссс», «ааа») plays before the next letter's sound takes over (s).
 * A quick finger runs over the letter in a quarter of a second: too short to hear it. So the next sound waits
 * until this one has played this long (a short sound plays to its end). The sound lags the finger a little,
 * but every letter is heard.
 */
export const MIN_LONG = 0.6;
/** At the end of the slide the last sound plays on at least this long (s), and only then fades. */
export const MIN_LAST = 0.5;

/**
 * Plays the recorded sounds under the path. Sounds are loaded when a syllable is shown and played only once
 * they are ready: a slow network never delays the slide — the sound is just not heard.
 * Every play and stop is also sent as a `slidesound` event ({ sound, action }) from `target`.
 *
 * When no sound is playing, the audio context is put to sleep (suspended). On iPhone a running Web Audio context
 * keeps the audio to itself, and the speech voice is silent while it runs; so the voice speaks only once the
 * context is asleep (afterQuiet), and a touch on the path wakes it again (resume).
 *
 * iPhone also needs: a real tap or click to allow sound at all (unlock — a touch that starts a slide may not
 * count); the «playback» audio session, or Web Audio is muted by the silent switch while the voice still speaks;
 * and a resume from the «interrupted» state the context falls into when the voice takes the audio.
 */
export class SlideSound {
  constructor({ target = null, enabled = () => true } = {}) {
    this.target = target;
    this.enabled = enabled;
    this.ctx = null;
    this.loading = new Map(); // url → Promise
    this.ready = new Map(); // url → { buffer, loopStart, loopEnd }
    this.current = null; // { sound, source, gain, long, started, least }
    this.queue = []; // letters waiting for the current sound to have played its least
    this.queueTimer = null;
    this.ending = false; // the slide is done: the last sound plays out (release)
    this.endTimer = null;
    this.sleepTimer = null;
    this.waiting = []; // what to do once the context is asleep
    this.unlocked = false;
    this.lastError = null; // why the last sound did not load (shown on the voice check page)
    this.lastResume = 'none'; // how the last wake-up ended: none, pending, ok, error: … (voice check page)
  }

  /**
   * The context that plays. It is made only from a tap, a click or a touch (unlock, resume): on iPhone a context
   * made before any gesture — when the page opens — can stay silent for good.
   */
  context() {
    if (this.ctx) return this.ctx;
    const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!Ctx) return null;
    // iPhone (Safari 17+): without «playback» Web Audio is silent while the silent switch is on; set it first
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
    } catch (e) { /* not supported */ }
    try { this.ctx = new Ctx(); } catch (e) { this.ctx = null; }
    return this.ctx;
  }

  /** Decodes the files without making a sound (no context that plays is needed before a gesture). */
  decoder() {
    if (this.offline !== undefined) return this.offline;
    const Offline = typeof window !== 'undefined' && (window.OfflineAudioContext || window.webkitOfflineAudioContext);
    try { this.offline = Offline ? new Offline(1, 1, 44100) : null; } catch (e) { this.offline = null; }
    return this.offline;
  }

  /** An AudioBuffer of the samples, not tied to a context. */
  makeBuffer(data, sampleRate) {
    let buffer;
    try {
      buffer = new AudioBuffer({ length: data.length, numberOfChannels: 1, sampleRate });
    } catch (e) {
      buffer = this.decoder().createBuffer(1, data.length, sampleRate);
    }
    buffer.getChannelData(0).set(data);
    return buffer;
  }

  /**
   * Call from a tap or a click: starts a silent sample inside the gesture, so iPhone lets the page play sound
   * from then on. Then the context goes back to sleep (the voice must be free to speak).
   */
  unlock() {
    if (this.unlocked) return;
    const ctx = this.context();
    if (!ctx) return;
    try {
      const source = ctx.createBufferSource();
      source.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      source.connect(ctx.destination);
      source.start();
    } catch (e) { /* ignore */ }
    const resumed = ctx.state === 'running' ? Promise.resolve() : this.wake(ctx);
    resumed.then(() => {
      if (this.unlocked) return;
      this.unlocked = true;
      this.emit('', 'unlocked');
      if (!this.current) this.sleepSoon();
    }, () => {});
  }

  /** Loads the sounds of the given letters (long — the consonant can be stretched). */
  prepare(letters) {
    for (const { ch, long } of letters) this.load(ch, long);
  }

  load(ch, long) {
    const url = soundUrl(ch);
    if (!url || this.loading.has(url)) return this.loading.get(url) || Promise.resolve(null);
    const ctx = this.decoder();
    if (!ctx || typeof fetch !== 'function') return Promise.resolve(null);
    const job = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((bytes) => new Promise((resolve, reject) => ctx.decodeAudioData(bytes, resolve, reject)))
      .then((decoded) => {
        const iotated = IOTATED_SOUNDS.includes(String(ch).toLowerCase());
        const { data, loopStart, loopEnd } = sustainData(decoded.getChannelData(0), decoded.sampleRate, { long, iotated });
        const item = { buffer: this.makeBuffer(data, decoded.sampleRate), loopStart, loopEnd };
        this.ready.set(url, item);
        this.emit(ch, 'ready');
        return item;
      })
      .catch((err) => { // no file or no network: the slide works without the sound
        this.lastError = `${url}: ${err && err.message ? err.message : err}`;
        return null;
      });
    this.loading.set(url, job);
    return job;
  }

  isReady(ch) { return this.ready.has(soundUrl(ch)); }

  /** Call from a touch: browsers start sound only after one. */
  resume() {
    clearTimeout(this.sleepTimer);
    const ctx = this.context();
    // «suspended» by us, or «interrupted» on iPhone after the voice has spoken
    if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') this.wake(ctx).catch(() => {});
  }

  /** ctx.resume(), remembering how it ended. */
  wake(ctx) {
    this.lastResume = 'pending';
    let job;
    try { job = Promise.resolve(ctx.resume()); } catch (e) { job = Promise.reject(e); }
    return job.then(
      () => { this.lastResume = 'ok'; },
      (err) => {
        this.lastResume = `error: ${err && err.message ? err.message : err}`;
        throw err;
      },
    );
  }

  /** Puts the context to sleep once the last sound has faded out, then runs what waits for the quiet. */
  sleep() {
    clearTimeout(this.sleepTimer);
    const ctx = this.ctx;
    const done = () => {
      if (this.current) return; // a new sound started meanwhile
      this.emit('', 'quiet');
      const list = this.waiting;
      this.waiting = [];
      list.forEach((fn) => fn());
    };
    if (!ctx || ctx.state !== 'running') { done(); return; }
    ctx.suspend().then(done, done);
  }

  /**
   * Runs fn once no sound plays and the context is asleep (at once if it already is).
   * Used for the speech voice: on iPhone it is silent while Web Audio runs.
   */
  afterQuiet(fn) {
    if (!this.current && !this.sleepTimer && (!this.ctx || this.ctx.state !== 'running')) { fn(); return; }
    this.waiting.push(fn);
    if (!this.current && !this.sleepTimer) this.sleep();
  }

  /** Forgets what waits for the quiet (leaving the screen). */
  cancelWaiting() { this.waiting = []; }

  /** The time on the playing clock (s). */
  clock() { return this.ctx ? this.ctx.currentTime : 0; }

  /**
   * Plays a letter's sound. A sound still playing its least (MIN_LONG, or a short sound to its end) is not cut:
   * the new one waits for it, in order — no letter is skipped. A long sound lasts until the next one, stop()
   * or release().
   */
  play(ch) {
    // sound turned off while the finger is moving: stop at once
    if (!this.enabled()) { this.stop(); return; }
    const last = this.queue.length ? this.queue[this.queue.length - 1] : this.current && this.current.sound;
    if (last === ch) return;
    if (this.current && this.waitLeft() > 0) {
      this.queue.push(ch);
      this.schedule();
      return;
    }
    this.start(ch);
  }

  /** How long the current sound still has to play its least (s). */
  waitLeft() {
    const cur = this.current;
    return cur ? cur.started + cur.least - this.clock() : 0;
  }

  /** Starts the next waiting letter once the current sound has played its least. */
  schedule() {
    if (this.queueTimer || !this.queue.length) return;
    this.queueTimer = setTimeout(() => {
      this.queueTimer = null;
      const next = this.queue.shift();
      if (next !== undefined) this.start(next);
      this.schedule();
    }, Math.max(0, this.waitLeft()) * 1000);
  }

  /** Starts a letter's sound at once, fading out the one before. */
  start(ch) {
    this.fadeOut();
    // the next sound follows at once: the context stays awake
    clearTimeout(this.sleepTimer);
    this.sleepTimer = null;
    const item = this.ready.get(soundUrl(ch));
    if (!item || !this.ctx) {
      if (this.ending && !this.queue.length) this.stop(); else this.sleepSoon();
      return;
    }
    const ctx = this.ctx;
    if (ctx.state !== 'running') this.resume();
    const source = ctx.createBufferSource();
    source.buffer = item.buffer;
    const long = item.loopStart !== null;
    if (long) {
      source.loop = true;
      source.loopStart = item.loopStart;
      source.loopEnd = item.loopEnd;
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE);
    source.connect(gain).connect(ctx.destination);
    source.start();
    const least = long ? MIN_LONG : item.buffer.duration;
    this.current = { sound: ch, source, gain, long, started: ctx.currentTime, least };
    this.emit(ch, 'play');
    if (this.ending && !this.queue.length) this.endAfter(long ? MIN_LAST : least);
  }

  /**
   * The slide is done: the sound under the finger, and the letters still waiting, play on (each its least,
   * the last one at least MIN_LAST), then fade out. afterQuiet waits for that.
   */
  release() {
    if (!this.current) { this.stop(); return; }
    this.ending = true;
    if (this.queue.length) return; // the last waiting letter ends it (start)
    const cur = this.current;
    const until = cur.started + (cur.long ? MIN_LAST : cur.least);
    this.endAfter(until - this.clock());
  }

  endAfter(seconds) {
    clearTimeout(this.endTimer);
    this.endTimer = setTimeout(() => { this.endTimer = null; this.stop(); }, Math.max(0, seconds) * 1000);
  }

  /** Stops at once: the sound fades out, nothing waits to play. */
  stop() {
    this.queue = [];
    clearTimeout(this.queueTimer);
    this.queueTimer = null;
    clearTimeout(this.endTimer);
    this.endTimer = null;
    this.ending = false;
    this.fadeOut();
  }

  /** Fades the current sound out. */
  fadeOut() {
    const cur = this.current;
    if (!cur) return;
    this.current = null;
    this.sleepSoon();
    const t = this.ctx.currentTime;
    try {
      cur.gain.gain.cancelScheduledValues(t);
      cur.gain.gain.setValueAtTime(cur.gain.gain.value, t);
      cur.gain.gain.linearRampToValueAtTime(0, t + FADE);
      cur.source.stop(t + FADE + 0.01);
    } catch (e) { /* already stopped */ }
    this.emit(cur.sound, 'stop');
  }

  /** Sleep after the fade out, unless another sound starts first. */
  sleepSoon() {
    clearTimeout(this.sleepTimer);
    this.sleepTimer = setTimeout(() => { this.sleepTimer = null; this.sleep(); }, (FADE + 0.03) * 1000);
  }

  emit(sound, action) {
    if (this.target) this.target.dispatchEvent(new CustomEvent('slidesound', { bubbles: true, detail: { sound, action } }));
  }
}
