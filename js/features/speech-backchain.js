import { speechManager } from '../audio/speech.js';
import {
  backchainRound, backchainSteps, mirrorRoundDone, parseSpeechWords, shuffledSyllables, syllablesOf, wordOf,
} from '../data/speech.js';
import { SpeechProgress } from '../state/speech-progress.js';
import { SayTools, playLetterSound } from './say-tools.js';

const VOWELS = 'аоуиеіяюєї';
/** A wrong syllable shakes this long. */
export const BC_SHAKE_MS = 400;

/** How the voice says a step: syllable by syllable, then the whole («пі, тан. пітан»); one syllable once. */
export function stepSpeech(step) {
  const syl = syllablesOf(step);
  return syl.length > 1 ? `${syl.join(', ')}. ${wordOf(step)}` : step;
}

/**
 * «Слово з кінця»: a long word built from its end — «тан», «пі-тан», «ка-пі-тан» — the syllables not said yet are
 * empty slots before it, and the new one is lit. Then «Склади по порядку»: the syllables shuffled below, the child
 * taps them in order into the slots (a wrong one shakes; the answer is never shown). The voice says each step, the
 * child says it and can record it; the grown-up marks «✓ Чисто» or «✗ Ще раз».
 */
export class SpeechBackchainTrainer {
  /**
   * @param {object} o
   * @param {() => string[]} o.sounds — the child's sounds
   * @param {() => string[]} o.ownWords @param {(words: string[]) => void} o.saveOwnWords
   * @param {'sounds'|'own'} [o.source]
   */
  constructor({ sounds, ownWords, saveOwnWords, source = 'sounds', rnd = Math.random }) {
    this.soundsOf = sounds;
    this.ownWords = ownWords;
    this.saveOwnWords = saveOwnWords;
    this.source = source === 'own' ? 'own' : 'sounds';
    this.rnd = rnd;
    this.onChange = () => {};
    this.firstWord = null;
    const $ = (id) => document.getElementById(id);
    this.sourceEl = $('bc-source');
    this.ownBox = $('bc-own');
    this.ownInput = $('bc-own-input');
    this.ownList = $('bc-own-list');
    this.stage = $('bc-stage');
    this.bank = $('bc-bank');
    this.dirEl = $('bc-dir');
    this.countEl = $('bc-count');
    this.hintEl = $('hint-bc');
    this.hintText = $('hint-text-bc');
    this.listenBtn = $('btn-bc-listen');
    this.markRow = $('bc-mark');
    this.nextBtn = $('btn-bc-next');
    this.tools = new SayTools({ record: $('btn-bc-record'), play: $('btn-bc-play'), hint: (t) => this.hint(t) });

    this.listenBtn.addEventListener('click', () => this.say(this.listenBtn));
    $('btn-bc-clean').addEventListener('click', () => this.mark(true));
    $('btn-bc-again').addEventListener('click', () => this.mark(false));
    this.nextBtn.addEventListener('click', () => (this.over ? this.start() : this.next()));
    this.stage.addEventListener('click', (e) => {
      const m = e.target.closest('.bc-letter');
      if (m) playLetterSound(m.dataset.letter);
    });
    this.bank.addEventListener('click', (e) => {
      const b = e.target.closest('.bc-card');
      if (b && !b.disabled) this.pick(b);
    });
    this.sourceEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-bc-source]');
      if (!b || b.dataset.bcSource === this.source) return;
      this.source = b.dataset.bcSource;
      this.onChange();
      this.drawOwn();
      this.start();
    });
    $('bc-own-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.addOwn();
    });
    this.ownList.addEventListener('click', (e) => {
      const b = e.target.closest('[data-remove]');
      if (!b) return;
      this.saveOwnWords(this.ownWords().filter((w) => w !== b.dataset.remove));
      this.drawOwn();
      if (this.source === 'own') this.start();
    });
  }

  /** The words typed: split, kept; the bad ones named in the hint. */
  addOwn() {
    const text = this.ownInput.value;
    const words = parseSpeechWords(text);
    const typed = text.split(/[\s,;]+/).filter(Boolean);
    const had = this.ownWords();
    const all = [...had, ...words.filter((w) => !had.includes(w))];
    this.saveOwnWords(all);
    this.ownInput.value = '';
    this.drawOwn();
    if (words.length && this.source !== 'own') {
      this.source = 'own';
      this.onChange();
    }
    if (words.length) this.start();
    // after the new round, which clears the hint
    if (typed.length > words.length) this.hint('Деякі слова не додано: потрібно хоча б два склади, лише українські літери.');
  }

  drawOwn() {
    const own = this.ownWords();
    this.sourceEl.querySelectorAll('[data-bc-source]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.bcSource === this.source)));
    this.ownBox.hidden = this.source !== 'own';
    this.ownList.replaceChildren(...own.map((w) => {
      const li = document.createElement('li');
      li.className = 'bc-own-word';
      const t = document.createElement('span');
      t.textContent = w;
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'bc-own-remove';
      x.dataset.remove = w;
      x.textContent = '✕';
      x.setAttribute('aria-label', `Прибрати ${wordOf(w)}`);
      li.append(t, x);
      return li;
    }));
  }

  /** A new round. Own words chosen but none yet: the field to type them in, no round. */
  start() {
    this.drawOwn();
    const own = this.source === 'own' ? this.ownWords() : [];
    this.over = false;
    this.clean = 0;
    this.said = 0;
    if (this.source === 'own' && !own.length) {
      this.words = [];
      this.stage.replaceChildren();
      this.bank.replaceChildren();
      this.bank.hidden = true;
      this.markRow.hidden = true;
      this.nextBtn.hidden = true;
      this.countEl.textContent = '';
      this.dirEl.textContent = '';
      this.hint('Напишіть слова, які дитина каже неправильно, — наприклад «капітан» або «про-блем-ка».');
      return;
    }
    this.nextBtn.hidden = false;
    this.words = backchainRound(this.soundsOf(), { own, rnd: this.rnd, avoidFirst: this.firstWord });
    this.firstWord = this.words[0];
    this.index = 0;
    this.startWord();
  }

  get word() { return this.words[this.index]; }

  startWord() {
    this.steps = backchainSteps(this.word);
    this.step = 0;
    this.phase = 'build';
    this.show({ auto: true });
  }

  /** The letters of a syllable as small magnets (a tap plays a sound). */
  card(syl, cls = '') {
    const c = document.createElement('span');
    c.className = `bc-syl ${cls}`.trim();
    c.dataset.syl = syl;
    for (const ch of syl) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `magnet bc-letter ${VOWELS.includes(ch) ? 'm-red' : 'm-blue'}`;
      b.dataset.letter = ch;
      b.textContent = ch.toUpperCase();
      b.setAttribute('aria-label', `Звук ${ch.toUpperCase()}`);
      c.append(b);
    }
    return c;
  }

  slot() {
    const s = document.createElement('span');
    s.className = 'bc-slot';
    s.setAttribute('aria-hidden', 'true');
    return s;
  }

  get text() { return this.phase === 'order' ? this.word : this.steps[this.step]; }

  show({ auto = false } = {}) {
    this.tools.forget();
    this.marked = false;
    this.hint('');
    const syl = syllablesOf(this.word);
    this.countEl.textContent = `${this.index + 1} / ${this.words.length}`;
    const row = document.createElement('div');
    row.className = 'bc-row';
    if (this.phase === 'build') {
      const shown = this.step + 1;
      syl.forEach((s, i) => {
        if (i < syl.length - shown) row.append(this.slot());
        else row.append(this.card(s, i === syl.length - shown ? 'is-new' : ''));
      });
      this.dirEl.textContent = `З кінця · крок ${shown} з ${syl.length}`;
      this.bank.hidden = true;
      this.markRow.hidden = false;
      this.nextBtn.disabled = false;
      this.nextBtn.querySelector('span').textContent = shown < syl.length ? '⬅️ Ще склад' : 'Далі ➡️';
    } else {
      this.placed = 0;
      syl.forEach(() => row.append(this.slot()));
      this.dirEl.textContent = 'Склади по порядку';
      this.bank.hidden = false;
      this.bank.replaceChildren(...shuffledSyllables(this.word, this.rnd).map(({ s, i }) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bc-card';
        b.dataset.index = String(i);
        b.dataset.syl = s;
        b.textContent = s.toUpperCase();
        return b;
      }));
      this.markRow.hidden = true;
      this.nextBtn.disabled = true;
      this.nextBtn.querySelector('span').textContent = 'Далі ➡️';
    }
    this.stage.replaceChildren(row);
    this.stage.dataset.text = this.phase === 'order' ? '' : this.text;
    this.stage.dataset.phase = this.phase;
    this.stage.setAttribute('aria-label', this.phase === 'order' ? 'Склади слово' : `Скажи: ${wordOf(this.text)}`);
    if (auto) this.say(null, true);
  }

  /** «Склади по порядку»: the next syllable goes to its slot; another one shakes. */
  pick(btn) {
    const want = syllablesOf(this.word)[this.placed];
    if (btn.dataset.syl !== want) {
      btn.classList.remove('is-wrong');
      void btn.offsetWidth;
      btn.classList.add('is-wrong');
      setTimeout(() => btn.classList.remove('is-wrong'), BC_SHAKE_MS);
      this.hint('Не цей. Послухай слово ще раз 🔊 і скажи його по складах.');
      return;
    }
    const slot = this.stage.querySelectorAll('.bc-slot')[0];
    slot.replaceWith(this.card(want, 'is-placed'));
    btn.disabled = true;
    btn.classList.add('is-used');
    this.placed += 1;
    this.hint('');
    if (this.placed === syllablesOf(this.word).length) {
      this.stage.dataset.text = this.word;
      this.stage.setAttribute('aria-label', `Скажи: ${wordOf(this.word)}`);
      this.bank.hidden = true;
      this.markRow.hidden = false;
      this.nextBtn.disabled = false;
      this.hint('Склав! А тепер скажи все слово.', true);
      speechManager.speak(wordOf(this.word), null, true, { rate: 0.8 });
    }
  }

  next() {
    if (this.phase === 'build' && this.step < this.steps.length - 1) {
      this.step += 1;
      this.show({ auto: true });
      return;
    }
    if (this.phase === 'build') {
      this.phase = 'order';
      this.show({ auto: true });
      return;
    }
    SpeechProgress.roundDone('backchain', this.word);
    this.index += 1;
    if (this.index >= this.words.length) { this.finish(); return; }
    this.startWord();
  }

  mark(clean) {
    if (this.over || !this.words.length) return;
    if (clean) {
      SpeechProgress.clean('backchain', this.word);
      if (!this.marked) { this.clean += 1; this.said += 1; }
      this.next();
      return;
    }
    SpeechProgress.again('backchain', this.word);
    if (!this.marked) this.said += 1;
    this.marked = true;
    this.hint('Ще раз — повільно, склад за складом.');
    speechManager.speak(stepSpeech(this.text), null, true, { rate: 0.6 });
  }

  finish() {
    this.over = true;
    this.tools.forget();
    const text = mirrorRoundDone(this.clean, this.said);
    this.hint(text, true);
    this.markRow.hidden = true;
    this.bank.hidden = true;
    this.nextBtn.disabled = false;
    this.nextBtn.querySelector('span').textContent = '🔁 Ще раз';
    speechManager.speak(text.replace(' ⭐', ''), null, true);
  }

  say(trigger = null, auto = false) {
    if (this.over || !this.words.length) return;
    // before the syllables are put in order, the word is heard whole: the order is for the child to find
    const text = this.phase === 'order' ? wordOf(this.word) : stepSpeech(this.text);
    speechManager.speak(text, trigger, auto, { rate: 0.8 });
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
