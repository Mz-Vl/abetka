import { speechManager } from '../audio/speech.js';
import {
  SOUND_MODE_IDS, SOUND_MODES, SOUND_PLACES, SOUND_PLACE_NAME, SOUND_WORDS, mirrorRoundDone, soundRound,
} from '../data/speech.js';
import { SpeechProgress } from '../state/speech-progress.js';
import { SayTools, playLetterSound, playLetterSounds } from './say-tools.js';

const VOWELS = 'аоуиеіяюєї';
const PLACE_LABEL = { start: 'Початок', middle: 'Середина', end: 'Кінець' };

/**
 * «Не губимо звук»: the child's sound in words, at the start, in the middle and at the end.
 * - «Скажи слово»: the word in magnets, the sound's letter lit; the start words first (the easy place), then the
 *   middle and the end, where it gets lost. The voice says the word slowly; the grown-up marks.
 * - «Де живе звук?»: the word is only heard; the child taps «Початок», «Середина» or «Кінець». A wrong place shakes
 *   and the hint says to listen again — the place is never shown; a right one shows the word with the letter lit.
 */
export class SpeechSoundTrainer {
  constructor({ sounds, sound = null, mode = 'say', rnd = Math.random }) {
    this.soundsOf = sounds;
    this.sound = sound;
    this.mode = SOUND_MODE_IDS.includes(mode) ? mode : 'say';
    this.rnd = rnd;
    this.onChange = () => {};
    const $ = (id) => document.getElementById(id);
    this.soundsEl = $('ss-sounds');
    this.modesEl = $('ss-modes');
    this.stage = $('ss-stage');
    this.placesEl = $('ss-places');
    this.dirEl = $('ss-dir');
    this.countEl = $('ss-count');
    this.hintEl = $('hint-ss');
    this.hintText = $('hint-text-ss');
    this.listenBtn = $('btn-ss-listen');
    this.markRow = $('ss-mark');
    this.nextBtn = $('btn-ss-next');
    this.tools = new SayTools({ record: $('btn-ss-record'), play: $('btn-ss-play'), hint: (t) => this.hint(t) });

    this.listenBtn.addEventListener('click', () => this.say(this.listenBtn));
    $('btn-ss-clean').addEventListener('click', () => this.mark(true));
    $('btn-ss-again').addEventListener('click', () => this.mark(false));
    this.nextBtn.addEventListener('click', () => (this.over ? this.start() : this.next()));
    this.stage.addEventListener('click', (e) => {
      const m = e.target.closest('.ss-magnet');
      if (m) playLetterSound(m.dataset.letter);
    });
    this.placesEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-place]');
      if (b && !this.answered) this.answer(b);
    });
    this.modesEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ss-mode]');
      if (b && b.dataset.ssMode !== this.mode) { this.mode = b.dataset.ssMode; this.onChange(); this.start(); }
    });
    this.soundsEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ss-sound]');
      if (b && b.dataset.ssSound !== this.sound) { this.sound = b.dataset.ssSound; this.onChange(); this.start(); }
    });
    this.modesEl.replaceChildren(...SOUND_MODES.map((m) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'segmented-btn';
      b.dataset.ssMode = m.id;
      b.textContent = m.name;
      return b;
    }));
  }

  drawSounds() {
    const list = this.soundsOf().filter((s) => SOUND_WORDS[s]);
    if (!SOUND_WORDS[this.sound]) this.sound = list[0] || 'ш';
    const shown = list.includes(this.sound) ? list : [...list, this.sound];
    this.soundsEl.replaceChildren(...shown.map((s) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'segmented-btn sm-sound';
      b.dataset.ssSound = s;
      b.textContent = s.toUpperCase();
      b.setAttribute('aria-label', `Звук ${s.toUpperCase()}`);
      b.setAttribute('aria-pressed', String(s === this.sound));
      return b;
    }));
    this.modesEl.querySelectorAll('[data-ss-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ssMode === this.mode)));
  }

  start() {
    this.drawSounds();
    this.items = soundRound(this.sound, this.mode, this.rnd);
    this.index = 0;
    this.clean = 0;
    this.said = 0;
    this.over = false;
    this.show({ auto: true });
  }

  get item() { return this.items[this.index]; }

  /** The word in magnets, the sound's letter lit. */
  word() {
    const row = document.createElement('div');
    row.className = 'ss-word';
    for (const ch of this.item.word) {
      if (ch === '’') { row.append(Object.assign(document.createElement('span'), { className: 'magnet-sign', textContent: '’' })); continue; }
      const m = document.createElement('button');
      m.type = 'button';
      m.className = `magnet ss-magnet ${VOWELS.includes(ch) ? 'm-red' : 'm-blue'}${ch === this.sound ? ' is-target' : ''}`;
      m.dataset.letter = ch;
      m.textContent = ch.toUpperCase();
      m.setAttribute('aria-label', `Звук ${ch.toUpperCase()}`);
      row.append(m);
    }
    return row;
  }

  show({ auto = false } = {}) {
    this.tools.forget();
    this.marked = false;
    this.answered = false;
    this.hint('');
    const big = this.sound.toUpperCase();
    this.countEl.textContent = `${this.index + 1} / ${this.items.length}`;
    this.stage.dataset.mode = this.mode;
    if (this.mode === 'say') {
      this.stage.replaceChildren(this.word());
      this.stage.dataset.text = this.item.word;
      this.stage.setAttribute('aria-label', `Скажи: ${this.item.word}`);
      this.dirEl.textContent = `Звук ${big} ${SOUND_PLACE_NAME[this.item.place]}`;
      this.placesEl.hidden = true;
      this.markRow.hidden = false;
      this.nextBtn.disabled = false;
    } else {
      const ear = document.createElement('span');
      ear.className = 'ss-ear';
      ear.textContent = '👂';
      ear.setAttribute('aria-hidden', 'true');
      this.stage.replaceChildren(ear);
      this.stage.dataset.text = '';
      this.stage.setAttribute('aria-label', 'Послухай слово');
      this.dirEl.textContent = `Де чути звук ${big}?`;
      this.placesEl.hidden = false;
      this.placesEl.replaceChildren(...SOUND_PLACES.map((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ss-place';
        b.dataset.place = p;
        b.textContent = PLACE_LABEL[p];
        return b;
      }));
      this.markRow.hidden = true;
      this.nextBtn.disabled = true;
    }
    this.nextBtn.querySelector('span').textContent = 'Далі ➡️';
    if (auto) this.say(null, true);
  }

  /** «Де живе звук?»: the right place shows the word; a wrong one shakes, and nothing tells where it is. */
  answer(btn) {
    const { place, word } = this.item;
    if (btn.dataset.place !== place) {
      btn.classList.remove('is-wrong');
      void btn.offsetWidth;
      btn.classList.add('is-wrong');
      if (!this.marked) { SpeechProgress.again('sound', this.sound); this.said += 1; }
      this.marked = true;
      this.hint(`Ні. Послухай ще раз, де чути «${this.sound}».`);
      this.say(null, true, 0.6);
      return;
    }
    this.answered = true;
    btn.classList.add('is-right');
    if (!this.marked) { SpeechProgress.clean('sound', this.sound); this.clean += 1; this.said += 1; }
    this.stage.replaceChildren(this.word());
    this.stage.dataset.text = word;
    this.stage.setAttribute('aria-label', word);
    this.hint(`Так! Звук ${this.sound.toUpperCase()} ${SOUND_PLACE_NAME[place]}: ${word}.`, true);
    this.nextBtn.disabled = false;
    speechManager.speak(word, null, true, { rate: 0.8 });
  }

  next() {
    this.index += 1;
    if (this.index >= this.items.length) { this.finish(); return; }
    this.show({ auto: true });
  }

  mark(clean) {
    if (this.over || this.mode !== 'say') return;
    if (clean) {
      SpeechProgress.clean('sound', this.sound);
      if (!this.marked) { this.clean += 1; this.said += 1; }
      this.next();
      return;
    }
    SpeechProgress.again('sound', this.sound);
    if (!this.marked) this.said += 1;
    this.marked = true;
    this.hint(`Ще раз, повільно. Не загуби «${this.sound}» — ось він, світиться.`);
    this.say(null, true, 0.6);
  }

  finish() {
    this.over = true;
    SpeechProgress.roundDone('sound', this.sound);
    this.tools.forget();
    const text = mirrorRoundDone(this.clean, this.said).replace('Чисто', this.mode === 'where' ? 'Почув' : 'Чисто');
    this.hint(text, true);
    this.markRow.hidden = true;
    this.placesEl.hidden = true;
    this.nextBtn.disabled = false;
    this.nextBtn.querySelector('span').textContent = '🔁 Ще раз';
    speechManager.speak(text.replace(' ⭐', ''), null, true);
  }

  /** The word, slowly. «Скажи слово» starts with the sound alone (its recording), so the child knows what to keep. */
  async say(trigger = null, auto = false, rate = 0.8) {
    if (this.over) return;
    const word = this.item.word;
    if (auto && this.mode === 'say' && this.index === 0 && !this.marked) await playLetterSounds(this.sound);
    if (this.over || this.item?.word !== word) return;
    speechManager.speak(word, trigger, auto, { rate });
  }

  hint(text, success = false) {
    this.hintText.textContent = text;
    this.hintEl.hidden = !text;
    this.hintEl.classList.toggle('success-banner', success);
  }

  stop() {
    speechManager.stop();
    this.tools.reset();
  }
}
