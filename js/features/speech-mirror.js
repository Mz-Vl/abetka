import { speechManager } from '../audio/speech.js';
import { soundUrl } from '../audio/slide-sound.js';
import { VoiceRecorder } from '../audio/recorder.js';
import { MIRROR_MODE_IDS, MIRROR_MODES, mirrorRound, mirrorRoundDone, sayable } from '../data/speech.js';
import { SpeechProgress } from '../state/speech-progress.js';

const VOWELS = 'аоуиеіяюєї';
/** The magnets swap places this long («ка» → «ак»). */
export const MIRROR_FLIP_MS = 600;

/**
 * «Туди й назад»: a syllable with the child's sound one way and the other — «ка», then the same magnets swap places
 * and it is «ак»; a chain «ка-ко-ку» and back «ак-ок-ук»; the sound between two vowels «ака». The voice says it
 * («🔊 Послухай»), the child says it, can record it and hear it back («🎙 Скажи», «▶ Мій голос»), and the grown-up
 * marks «✓ Чисто» or «✗ Ще раз». A tap on a magnet plays its sound alone.
 */
export class SpeechMirrorTrainer {
  /**
   * @param {object} o
   * @param {() => string[]} o.sounds — the child's sounds (see data/speech.js)
   * @param {string} [o.sound] @param {string} [o.mode]
   */
  constructor({ sounds, sound = null, mode = 'pairs' }) {
    this.soundsOf = sounds;
    this.sound = sound;
    this.mode = MIRROR_MODE_IDS.includes(mode) ? mode : 'pairs';
    this.onChange = () => {};
    const $ = (id) => document.getElementById(id);
    this.soundsEl = $('sm-sounds');
    this.modesEl = $('sm-modes');
    this.stage = $('sm-stage');
    this.dirEl = $('sm-dir');
    this.countEl = $('sm-count');
    this.hintEl = $('hint-sm');
    this.hintText = $('hint-text-sm');
    this.listenBtn = $('btn-sm-listen');
    this.recordBtn = $('btn-sm-record');
    this.playBtn = $('btn-sm-play');
    this.cleanBtn = $('btn-sm-clean');
    this.againBtn = $('btn-sm-again');
    this.nextBtn = $('btn-sm-next');
    this.markRow = $('sm-mark');

    this.recorder = new VoiceRecorder();
    this.recordBtn.hidden = !VoiceRecorder.supported;
    this.recorder.onState = () => this.drawRecorder();
    this.recorder.onRecorded = () => { this.recorder.play(); };
    this.recorder.onError = (why) => this.hint(why === 'denied'
      ? 'Мікрофон не дозволено. Дозвольте його в налаштуваннях браузера, щоб записати голос.'
      : 'Не вдалося увімкнути мікрофон.');

    this.listenBtn.addEventListener('click', () => this.say(this.listenBtn));
    this.recordBtn.addEventListener('click', () => (this.recorder.recording ? this.recorder.stop() : this.recorder.start()));
    this.playBtn.addEventListener('click', () => this.recorder.play());
    this.cleanBtn.addEventListener('click', () => this.mark(true));
    this.againBtn.addEventListener('click', () => this.mark(false));
    this.nextBtn.addEventListener('click', () => (this.over ? this.start() : this.next()));
    this.stage.addEventListener('click', (e) => {
      const m = e.target.closest('.sm-magnet');
      if (m) this.playSound(m.dataset.letter);
    });
    this.modesEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sm-mode]');
      if (b && b.dataset.smMode !== this.mode) { this.mode = b.dataset.smMode; this.onChange(); this.start(); }
    });
    this.soundsEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sm-sound]');
      if (b && b.dataset.smSound !== this.sound) { this.sound = b.dataset.smSound; this.onChange(); this.start(); }
    });
    this.drawModes();
  }

  /** The child's sounds as buttons; the sound asked for (from the address) is added if it is not among them. */
  drawSounds() {
    const list = this.soundsOf();
    if (!this.sound || !list.includes(this.sound)) this.sound = this.sound && mirrorRound(this.sound).length ? this.sound : list[0] || 'к';
    const shown = list.includes(this.sound) ? list : [...list, this.sound];
    this.soundsEl.replaceChildren(...shown.map((s) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'segmented-btn sm-sound';
      b.dataset.smSound = s;
      b.textContent = s.toUpperCase();
      b.setAttribute('aria-label', `Звук ${s.toUpperCase()}`);
      b.setAttribute('aria-pressed', String(s === this.sound));
      return b;
    }));
  }

  drawModes() {
    this.modesEl.replaceChildren(...MIRROR_MODES.map((m) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'segmented-btn';
      b.dataset.smMode = m.id;
      b.textContent = m.name;
      b.title = m.hint;
      b.setAttribute('aria-pressed', String(m.id === this.mode));
      return b;
    }));
  }

  /** A new round of the sound and the mode. */
  start() {
    this.drawSounds();
    this.modesEl.querySelectorAll('[data-sm-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.smMode === this.mode)));
    this.items = mirrorRound(this.sound, this.mode);
    this.index = 0;
    this.phase = 'there';
    this.clean = 0;
    this.said = 0;
    this.over = false;
    this.marked = false;
    this.show({ auto: true });
  }

  get item() { return this.items[this.index]; }
  get text() { return this.phase === 'back' ? this.item.back : this.item.there; }

  /** The magnets of a syllable or a chain: a vowel red, a consonant blue; «-» between the syllables of a chain. */
  magnets(text) {
    const row = document.createElement('div');
    row.className = 'sm-row';
    text.split('-').forEach((syl, si) => {
      if (si) row.append(Object.assign(document.createElement('span'), { className: 'sm-dash', textContent: '-' }));
      const g = document.createElement('span');
      g.className = 'sm-syl';
      [...syl].forEach((ch) => {
        const m = document.createElement('button');
        m.type = 'button';
        m.className = `magnet sm-magnet ${VOWELS.includes(ch) ? 'm-red' : 'm-blue'}`;
        m.dataset.letter = ch;
        m.dataset.key = `${si}-${ch}`;
        m.textContent = ch.toUpperCase();
        m.setAttribute('aria-label', `Звук ${ch.toUpperCase()}`);
        g.append(m);
      });
      row.append(g);
    });
    return row;
  }

  show({ auto = false } = {}) {
    this.recorder.forget();
    this.drawRecorder();
    this.marked = false;
    this.stage.replaceChildren(this.magnets(this.text));
    this.stage.dataset.text = this.text;
    this.stage.classList.toggle('is-long', this.text.includes('-'));
    this.stage.setAttribute('aria-label', `Скажи: ${sayable(this.text)}`);
    this.dirEl.textContent = this.item.back ? (this.phase === 'there' ? 'Туди ➡️' : '⬅️ Назад') : 'Між голосними';
    this.countEl.textContent = `${this.index + 1} / ${this.items.length}`;
    this.hint('');
    this.markRow.hidden = false;
    this.nextBtn.querySelector('span').textContent = this.phase === 'there' && this.item.back ? '⇄ Навпаки' : 'Далі ➡️';
    if (auto) this.say(null, true);
  }

  /** «ка» → «ак»: the same magnets move to their new places. */
  flip() {
    const before = new Map([...this.stage.querySelectorAll('.sm-magnet')].map((m) => [m.dataset.key, m.getBoundingClientRect()]));
    this.phase = 'back';
    this.show();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) { this.say(null, true); return; }
    for (const m of this.stage.querySelectorAll('.sm-magnet')) {
      const was = before.get(m.dataset.key);
      if (!was) continue;
      const now = m.getBoundingClientRect();
      m.animate([{ transform: `translate(${was.left - now.left}px, ${was.top - now.top}px)` }, { transform: 'none' }],
        { duration: MIRROR_FLIP_MS, easing: 'cubic-bezier(.3,.7,.3,1)' });
    }
    setTimeout(() => this.say(null, true), MIRROR_FLIP_MS);
  }

  next() {
    if (this.phase === 'there' && this.item.back) { this.flip(); return; }
    this.index += 1;
    this.phase = 'there';
    if (this.index >= this.items.length) { this.finish(); return; }
    this.show({ auto: true });
  }

  /** The grown-up's mark: «✓ Чисто» goes on; «✗ Ще раз» stays, and the voice says it again, slowly. */
  mark(clean) {
    if (this.over) return;
    if (clean) {
      SpeechProgress.clean('mirror', this.sound);
      // a syllable counts once: clean only when it was not «✗ Ще раз» first
      if (!this.marked) { this.clean += 1; this.said += 1; }
      this.next();
      return;
    }
    SpeechProgress.again('mirror', this.sound);
    if (!this.marked) this.said += 1;
    this.marked = true;
    this.hint('Ще раз — повільно, звук за звуком. Торкнись магніту, щоб почути один звук.');
    speechManager.speak(sayable(this.text), null, true, { rate: 0.6 });
  }

  finish() {
    this.over = true;
    SpeechProgress.roundDone('mirror', this.sound);
    this.recorder.forget();
    this.drawRecorder();
    const text = mirrorRoundDone(this.clean, this.said);
    this.hint(text, true);
    this.markRow.hidden = true;
    this.nextBtn.querySelector('span').textContent = '🔁 Ще раз';
    speechManager.speak(text.replace(' ⭐', ''), null, true);
  }

  say(trigger = null, auto = false) {
    speechManager.speak(sayable(this.text), trigger, auto, { rate: 0.8 });
  }

  playSound(ch) {
    const url = soundUrl(ch);
    if (!url || !speechManager.isEnabled) return;
    try { new Audio(url).play()?.catch?.(() => {}); } catch (e) { /* no audio */ }
  }

  drawRecorder() {
    const rec = this.recorder.recording;
    this.recordBtn.classList.toggle('is-recording', rec);
    this.recordBtn.querySelector('.tool-label').textContent = rec ? 'Стоп' : 'Скажи';
    this.recordBtn.querySelector('.tool-icon').textContent = rec ? '⏹' : '🎙';
    this.recordBtn.title = rec ? 'Зупинити запис' : 'Записати свій голос';
    this.playBtn.hidden = !this.recorder.url;
  }

  hint(text, success = false) {
    this.hintText.textContent = text;
    this.hintEl.hidden = !text;
    this.hintEl.classList.toggle('success-banner', success);
  }

  stop() {
    speechManager.stop();
    this.recorder.reset();
  }
}
