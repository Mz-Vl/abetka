import { speechManager } from '../audio/speech.js';
import { ALPHABET_DATA } from '../data/letters.js';
import {
  SF_NUDGE_AFTER, askAgain, makeQueue, sfCase, sfOrder, sfQuestion, sfRight, sfRoundDone, sfWrong, shownTarget, tableOrder,
} from '../data/script-find.js';
import { pointsToPathD } from '../render/path.js';
import { createSvgElement, easeInOutCubic, interpolatePoints } from '../render/svg.js';
import { Confusions } from '../state/confusions.js';
import { ScriptProgress } from '../state/script-progress.js';

const SVG_NS_VIEW = {
  // the extents of all the letters, so they keep their real sizes: capitals tall, small letters short
  upper: '70 16 242 246',
  lower: '96 47 212 246',
  both: '70 16 242 278',
};
const SCRIPT_COLOR = '#1d4ed8';
const PRINT_COLOR = '#334155';
const MORPH_MS = 450;
const HOLD_MS = 1100;
/** After a right answer the next question comes after this pause. */
export const SF_NEXT_DELAY = 1400;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const samePoint = (pts) => pts.every((p) => p[0] === pts[0][0] && p[1] === pts[0][1]);

/**
 * «Знайди писану літеру»: the table of script letters (pairs, capitals or small ones; in alphabet order or shuffled);
 * the voice asks for a letter and its printed form is shown. A right tap: the letter turns into the printed one and
 * back, green; the next one comes. A wrong tap: the tapped letter turns into its printed form — «it is П, not Н» —
 * and back; the asked letter comes again a few questions later; after two wrong taps it pulses.
 */
export class ScriptFindTrainer {
  constructor({ rnd = Math.random, caseMode, order } = {}) {
    this.gridEl = document.getElementById('sf-grid');
    this.targetEl = document.getElementById('sf-target');
    this.countEl = document.getElementById('sf-count');
    this.hintEl = document.getElementById('hint-sf');
    this.hintTextEl = document.getElementById('hint-text-sf');
    this.speakBtn = document.getElementById('btn-speak-sf');
    this.nextBtn = document.getElementById('btn-next-sf');
    this.caseBtns = [...document.querySelectorAll('[data-sf-case]')];
    this.orderBtns = [...document.querySelectorAll('[data-sf-order]')];
    this.rnd = rnd;
    this.caseMode = sfCase(caseMode);
    this.order = sfOrder(order);
    this.speechText = '';
    this.layout = null;
    this.target = null;
    this.timers = new Set();
    this.anims = new Map();
    /** Called with { caseMode, order } when the child changes them. */
    this.onMode = null;

    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
    this.nextBtn.addEventListener('click', () => {
      if (this.queue.length || !this.roundOver) return;
      this.newRound();
      this.ask();
    });
    this.caseBtns.forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.sfCase === this.caseMode) return;
      this.caseMode = sfCase(b.dataset.sfCase);
      this.syncButtons();
      this.renderTable();
      this.showQuestion();
      this.onMode?.({ caseMode: this.caseMode, order: this.order });
      this.ask();
    }));
    // «А–Я» puts the letters in order; «🔀 Перемішати» shuffles them — again on every press
    this.orderBtns.forEach((b) => b.addEventListener('click', () => {
      const order = sfOrder(b.dataset.sfOrder);
      if (order === 'alpha' && this.order === 'alpha') return;
      this.order = order;
      this.syncButtons();
      this.layout = tableOrder(this.order, this.rnd, this.layout);
      this.renderTable();
      this.onMode?.({ caseMode: this.caseMode, order: this.order });
    }));
    this.syncButtons();
    // the table (33 letters drawn) is made when the screen is first opened: see ask()
    this.queue = null;
  }

  syncButtons() {
    this.caseBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sfCase === this.caseMode)));
    this.orderBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sfOrder === this.order)));
  }

  newRound() {
    this.clearTimers();
    this.queue = makeQueue(this.rnd, this.target);
    this.total = this.queue.length;
    this.done = 0;
    this.firstTry = 0;
    this.roundOver = false;
    this.layout = tableOrder(this.order, this.rnd, this.layout);
    this.renderTable();
    this.nextQuestion();
  }

  nextQuestion() {
    this.target = this.queue.shift();
    this.mistakes = 0;
    this.busy = false;
    this.gridEl.querySelectorAll('.sf-tile').forEach((t) => t.classList.remove('nudge', 'right', 'wrong'));
    this.showQuestion();
  }

  showQuestion() {
    const q = sfQuestion(this.target, this.caseMode);
    this.targetEl.textContent = shownTarget(this.target, this.caseMode);
    this.targetEl.setAttribute('aria-label', q.text);
    this.countEl.textContent = `${this.done} / ${this.total}`;
    // the question is in the sticky row already («Знайди: Аа»): the answer line stays away until a tap
    this.setHint(q.text, q.speech, false, false);
    this.nextBtn.classList.remove('ready');
    this.nextBtn.hidden = true;
  }

  ask() {
    if (!this.queue) this.newRound();
    if (!this.roundOver) speechManager.speak(sfQuestion(this.target, this.caseMode).speech, null, true);
  }

  /** The cases a tile shows. */
  get cases() { return this.caseMode === 'both' ? ['upper', 'lower'] : [this.caseMode]; }

  renderTable() {
    this.stopAnims();
    this.gridEl.innerHTML = '';
    this.gridEl.dataset.case = this.caseMode;
    for (const letter of this.layout) {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'sf-tile';
      tile.dataset.letter = letter;
      // the name would give the answer away: the tile is numbered by its place instead
      tile.setAttribute('aria-label', `Писана літера ${this.gridEl.children.length + 1}`);
      for (const c of this.cases) tile.appendChild(this.letterSvg(letter, c));
      tile.addEventListener('click', () => this.tap(letter));
      this.gridEl.appendChild(tile);
    }
  }

  letterSvg(letter, c) {
    const data = ALPHABET_DATA[letter][c === 'upper' ? 'uppercase' : 'lowercase'];
    const svg = createSvgElement('svg', { viewBox: SVG_NS_VIEW[this.caseMode === 'both' ? 'both' : c], 'aria-hidden': 'true' });
    svg.classList.add('sf-letter');
    svg._strokes = data.scriptStrokes.map((st, i) => {
      const print = data.printStrokes[i].points;
      const path = createSvgElement('path', {
        fill: 'none', stroke: SCRIPT_COLOR, 'stroke-width': 13, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      });
      svg.appendChild(path);
      // a stroke only one form has fades in or out with the change
      return { path, script: st.points, print, scriptOff: Boolean(st.isCollapseHelper), printOff: samePoint(print) };
    });
    this.drawLetter(svg, 0);
    return svg;
  }

  /** p: 0 — script, 1 — printed. */
  drawLetter(svg, p) {
    const r = Math.round(29 + (51 - 29) * p), g = Math.round(78 + (65 - 78) * p), b = Math.round(216 + (85 - 216) * p);
    for (const s of svg._strokes) {
      s.path.setAttribute('d', pointsToPathD(interpolatePoints(s.script, s.print, p)));
      s.path.setAttribute('stroke', p === 0 ? SCRIPT_COLOR : p === 1 ? PRINT_COLOR : `rgb(${r}, ${g}, ${b})`);
      const opacity = (s.scriptOff ? 0 : 1) * (1 - p) + (s.printOff ? 0 : 1) * p;
      s.path.setAttribute('opacity', String(opacity));
    }
  }

  /** The tile turns into the printed letter, holds, and turns back. */
  showPrinted(tile) {
    const svgs = [...tile.querySelectorAll('svg')];
    this.anims.get(tile)?.();
    tile.classList.add('printed');
    let raf = 0;
    const set = (p) => svgs.forEach((svg) => this.drawLetter(svg, p));
    const cancel = () => { cancelAnimationFrame(raf); };
    const end = () => { set(0); tile.classList.remove('printed'); this.anims.delete(tile); };
    if (reducedMotion()) {
      set(1);
      this.later(() => end(), HOLD_MS + MORPH_MS);
      this.anims.set(tile, end);
      return;
    }
    const start = performance.now();
    const total = MORPH_MS * 2 + HOLD_MS;
    const frame = (now) => {
      const t = now - start;
      if (t >= total) { end(); return; }
      const p = t < MORPH_MS ? t / MORPH_MS : t < MORPH_MS + HOLD_MS ? 1 : 1 - (t - MORPH_MS - HOLD_MS) / MORPH_MS;
      set(easeInOutCubic(Math.min(1, Math.max(0, p))));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    this.anims.set(tile, () => { cancel(); end(); });
  }

  tileOf(letter) { return this.gridEl.querySelector(`.sf-tile[data-letter="${letter}"]`); }

  tap(letter) {
    if (this.busy || this.roundOver) return;
    const tile = this.tileOf(letter);
    if (letter === this.target) {
      this.busy = true;
      if (this.mistakes === 0) { this.firstTry += 1; ScriptProgress.right(letter); }
      this.done += 1;
      tile.classList.remove('nudge', 'wrong');
      tile.classList.add('right');
      this.showPrinted(tile);
      this.countEl.textContent = `${this.done} / ${this.total}`;
      const r = sfRight(letter, this.caseMode);
      this.setHint(r.text, r.speech, true);
      speechManager.speak(r.speech, null, true);
      this.later(() => {
        if (!this.queue.length) { this.finishRound(); return; }
        this.nextQuestion();
        this.ask();
      }, SF_NEXT_DELAY);
      return;
    }
    if (this.mistakes === 0) {
      ScriptProgress.missed(this.target);
      Confusions.add(this.target, letter, 'script');
      this.queue = askAgain(this.queue, this.target);
    }
    this.mistakes += 1;
    tile.classList.remove('shake');
    void tile.offsetWidth; // restart the shake
    tile.classList.add('wrong', 'shake');
    tile.addEventListener('animationend', () => tile.classList.remove('shake'), { once: true });
    this.showPrinted(tile);
    if (this.mistakes >= SF_NUDGE_AFTER) this.tileOf(this.target).classList.add('nudge');
    const w = sfWrong(letter, this.target, this.caseMode);
    this.setHint(w.text, w.speech);
    speechManager.speak(w.speech, null, true);
  }

  finishRound() {
    this.roundOver = true;
    this.busy = false;
    ScriptProgress.roundDone();
    const r = sfRoundDone(this.firstTry, this.total);
    this.targetEl.textContent = '🎉';
    this.targetEl.setAttribute('aria-label', 'Усі літери знайдено');
    this.setHint(r.text, r.speech, true);
    speechManager.speak(r.speech, null, true);
    this.nextBtn.hidden = false;
    this.nextBtn.classList.add('ready');
  }

  later(fn, ms) {
    const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms);
    this.timers.add(id);
  }

  clearTimers() {
    this.timers.forEach((id) => clearTimeout(id));
    this.timers.clear();
  }

  stopAnims() {
    [...this.anims.values()].forEach((stop) => stop());
    this.anims.clear();
  }

  /** Leaving the screen: no question comes on its own; a pending one is shown at once next time. */
  stop() {
    const pending = this.busy && !this.roundOver;
    this.clearTimers();
    this.stopAnims();
    if (pending) {
      if (this.queue.length) this.nextQuestion(); else this.finishRound();
    }
  }

  setHint(text, speech = text, success = false, shown = true) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.hidden = !shown;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
