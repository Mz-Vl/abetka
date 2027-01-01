/**
 * «Послухай себе»: the child says a syllable, the app records it and plays it back, so the child hears their own voice
 * next to the sample. The recording stays in this tab: it is never saved or sent, and the next one replaces it.
 *
 * VoiceRecorder.supported — the browser can record (a microphone and MediaRecorder).
 * start() asks for the microphone (once) and records until stop() or MAX_RECORD_MS; then onRecorded(url) is called.
 */
export const MAX_RECORD_MS = 5000;

/*
 * iPhone (Safari 17+): the page's audio session is set to «playback» so that the letters' sounds play with the silent
 * switch on (slide-sound.js). In «playback» Safari gives no microphone at all: getUserMedia fails at once, without
 * asking the user. So the session is switched to «play-and-record» for the recording and back when it is over.
 */
function audioSession() {
  return typeof navigator !== 'undefined' ? navigator.audioSession : undefined;
}
function setSessionType(type) {
  const session = audioSession();
  try { if (session && type && session.type !== type) session.type = type; } catch (e) { /* not supported */ }
}

export class VoiceRecorder {
  static get supported() {
    return typeof window !== 'undefined' && typeof window.MediaRecorder === 'function'
      && Boolean(navigator.mediaDevices?.getUserMedia);
  }

  constructor() {
    this.recording = false;
    this.url = null;
    this.audio = null;
    this.onState = () => {};
    this.onRecorded = () => {};
    this.onError = () => {};
  }

  async start() {
    if (this.recording) return;
    this.stopPlayback();
    let stream;
    this.sessionBefore = audioSession()?.type;
    if (this.sessionBefore === 'playback') setSessionType('play-and-record');
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      this.restoreSession();
      this.lastError = e?.name || String(e);
      this.onError(e?.name === 'NotAllowedError' ? 'denied' : 'failed', this.lastError);
      return;
    }
    const chunks = [];
    const rec = new MediaRecorder(stream);
    this.rec = rec;
    rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
    rec.onstop = () => {
      clearTimeout(this.timer);
      stream.getTracks().forEach((t) => t.stop());
      this.restoreSession();
      this.recording = false;
      this.forget();
      if (chunks.length) {
        this.url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
        this.onRecorded(this.url);
      }
      this.onState();
    };
    rec.start();
    this.recording = true;
    this.timer = setTimeout(() => this.stop(), MAX_RECORD_MS);
    this.onState();
  }

  /** The audio session as it was before the recording (back to «playback»: the sounds play with the silent switch on). */
  restoreSession() {
    if (this.sessionBefore) setSessionType(this.sessionBefore);
    this.sessionBefore = undefined;
  }

  stop() {
    if (this.recording && this.rec?.state !== 'inactive') this.rec.stop();
  }

  /** Plays the last recording; resolves when it ends (or at once when there is none). */
  play() {
    if (!this.url) return Promise.resolve();
    this.stopPlayback();
    this.audio = new Audio(this.url);
    return new Promise((resolve) => {
      this.audio.onended = resolve;
      this.audio.onerror = resolve;
      this.audio.play()?.catch?.(resolve);
    });
  }

  stopPlayback() {
    if (this.audio) { this.audio.pause(); this.audio = null; }
  }

  /** The recording is dropped (another syllable, another screen). */
  forget() {
    this.stopPlayback();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
  }

  /** Off: no recording, no playback, the microphone released. */
  reset() {
    if (this.recording) { this.rec.onstop = null; this.rec.stop(); this.rec.stream?.getTracks().forEach((t) => t.stop()); this.recording = false; clearTimeout(this.timer); this.restoreSession(); }
    this.forget();
    this.onState();
  }
}
