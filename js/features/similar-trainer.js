import { speechManager } from '../audio/speech.js';
import { ALPHABET_DATA, RAW_LETTERS_SHAPES } from '../data/letters.js';
import {
  allPairs, gapText, makeSimilarRound, pairLabel, parseOwnPairs, shownLetter, similarFindWrong, similarQuestion, similarRight,
  similarRoundDone, similarWrong,
} from '../data/similar.js';
import { between, morphPathD, morphPlan, SCRIPT_MORPH } from '../data/similar-morph.js';
import { untraced } from '../recognize/printed.js';
import { pointsToPathD } from '../render/path.js';
import { createSvgElement } from '../render/svg.js';
import { SimilarProgress } from '../state/similar-progress.js';

/** The extents of the letters, so they keep their real sizes: capitals tall, small letters short. */
const VIEW = { upper: '70 16 242 246', lower: '96 47 212 246', both: '70 16 242 278' };
const COLOR = { print: '#334155', script: '#1d4ed8' };
/** After a right answer the next task comes after this pause. */
export const SIM_NEXT_DELAY = 1500;

const samePoint = (pts) => pts.every((p) => p[0] === pts[0][0] && p[1] === pts[0][1]);

/** A letter's strokes as the app draws it: printed (the recognizer's form, with its dots) or script. */
function strokesOf(letter, caseKey, form) {
  return form === 'print'
    ? untraced(RAW_LETTERS_SHAPES[letter][caseKey].print)
    : ALPHABET_DATA[letter][caseKey === 'upper' ? 'uppercase' : 'lowercase'].activeScriptStrokes.map((s) => s.points);
}

const inkPath = (d, color) => createSvgElement('path', {
  d, fill: 'none', stroke: color, 'stroke-width': 13, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
});

/** A letter drawn as the app draws it. */
export function letterSvg(letter, caseKey, form, view = VIEW[caseKey]) {
  const svg = createSvgElement('svg', { viewBox: view, 'aria-hidden': 'true', class: `sim-letter sim-${form}` });
  for (const pts of strokesOf(letter, caseKey, form)) {
    svg.appendChild(samePoint(pts)
      ? createSvgElement('circle', { cx: pts[0][0], cy: pts[0][1], r: 8, fill: COLOR[form] })
      : inkPath(pointsToPathD(pts), COLOR[form]));
  }
  return svg;
}

/** The colour of what tells the two letters apart. */
const DIFF = '#ea580c';
/** How long one letter takes to become the other. */
export const MORPH_MS = 1200;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/**
 * `letter` drawn with what tells it from `other` lit, ready to become `other`: `parts` are its lit paths with the
 * way they go ({path, from, to, appear, vanish}); `at(t)` draws it `t` of the way.
 */
export function morphSvg(letter, other, caseKey, form, { view = VIEW.both, near } = {}) {
  const opts = form === 'script' ? SCRIPT_MORPH : near ? { near } : undefined;
  const plan = morphPlan(strokesOf(letter, caseKey, form), strokesOf(other, caseKey, form), opts);
  const svg = createSvgElement('svg', { viewBox: view, 'aria-hidden': 'true', class: `sim-letter sim-${form}` });
  const layer = (runs) => {
    const g = createSvgElement('g', {});
    for (const pts of runs) g.appendChild(inkPath(morphPathD(pts), COLOR[form]));
    svg.appendChild(g);
    return g;
  };
  const still = [layer(plan.shared), layer(plan.sharedTo)];
  const parts = plan.moves.map((m) => {
    const path = inkPath('', DIFF);
    path.classList.add('sim-diff');
    svg.appendChild(path);
    return { path, ...m };
  });
  const fade = (g, o) => { if (o >= 1) g.removeAttribute('opacity'); else g.setAttribute('opacity', o.toFixed(2)); };
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const at = (t) => {
    // the ink both have: one letter's fades into the other's in the middle of the way
    fade(still[0], clamp((0.55 - t) * 10));
    fade(still[1], clamp((t - 0.45) * 10));
    for (const p of parts) {
      p.path.setAttribute('d', morphPathD(between(p.from, p.to, t)));
      const opacity = p.appear ? t : p.vanish ? 1 - t : 1;
      if (opacity === 1) p.path.removeAttribute('opacity'); else p.path.setAttribute('opacity', opacity.toFixed(2));
    }
  };
  at(0);
  return { svg, parts, at };
}

/**
 * «Схожі літери»: two letters a child mixes up (И and Н…). A round: the letter shown printed or in script — which
 * is it?; a letter heard — show it; a word with a gap — which letter is missing?; and a table of both letters to
 * find all of one. «👀 Чим відрізняються» shows both letters with what tells them apart; a mistake tells both, never
 * which one is on the screen. The grown-up can add pairs of their own.
 */
export class SimilarTrainer {
  constructor({ rnd = Math.random, pairId, ownIds = () => [], saveOwnIds = () => {}, noticedIds = () => [] } = {}) {
    this.pairsEl = document.getElementById('sim-pairs');
    this.introEl = document.getElementById('sim-intro');
    this.compareEl = document.getElementById('sim-compare');
    this.morphEl = document.getElementById('sim-morph');
    this.questionEl = document.getElementById('sim-question');
    this.countEl = document.getElementById('sim-count');
    this.stageEl = document.getElementById('sim-stage');
    this.answersEl = document.getElementById('sim-answers');
    this.hintEl = document.getElementById('hint-sim');
    this.hintTextEl = document.getElementById('hint-text-sim');
    this.speakBtn = document.getElementById('btn-speak-sim');
    this.nextBtn = document.getElementById('btn-next-sim');
    this.ownForm = document.getElementById('sim-own-form');
    this.ownInput = document.getElementById('sim-own-input');
    this.ownStatus = document.getElementById('sim-own-status');
    this.rnd = rnd;
    this.ownIds = ownIds;
    this.noticedIds = noticedIds;
    this.saveOwnIds = saveOwnIds;
    this.pairId = pairId;
    this.timers = new Set();
    this.speechText = '';
    this.tasks = null;
    /** Called with the pair id when the child picks another pair. */
    this.onPair = null;

    this.speakBtn.addEventListener('click', () => speechManager.speak(this.roundOver ? this.speechText : this.question().speech, this.speakBtn));
    this.nextBtn.addEventListener('click', () => {
      if (!this.roundOver) return;
      this.newRound();
      this.ask();
    });
    this.ownForm.addEventListener('submit', (e) => { e.preventDefault(); this.keepOwn(); });
    this.introEl.addEventListener('toggle', () => { if (this.introEl.open) SimilarProgress.markSeen(this.pair.id); });
  }

  get pairs() { return allPairs(this.ownIds(), this.noticedIds()); }

  get pair() { return this.pairs.find((p) => p.id === this.pairId) || this.pairs[0]; }

  /** Another pair: from the chips or the route. */
  setPair(id) {
    const pair = this.pairs.find((p) => p.id === id);
    if (!pair || (this.tasks && pair.id === this.pair.id)) return false;
    this.pairId = pair.id;
    this.newRound();
    return true;
  }

  renderPairs() {
    this.pairsEl.innerHTML = '';
    for (const p of this.pairs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'segmented-btn sim-pair';
      b.dataset.pair = p.id;
      const hard = SimilarProgress.hard(p.id);
      // ⚠️ still mixed up here; 🔎 mixed up in «Писані літери» or «Письмо»
      b.textContent = `${pairLabel(p)}${hard ? ' ⚠️' : ''}${p.noticed ? ' 🔎' : ''}`;
      b.title = [hard && 'Ще плутається', p.noticed && 'Плутає в інших вправах'].filter(Boolean).join('. ');
      if (!b.title) b.removeAttribute('title');
      b.setAttribute('aria-pressed', String(p.id === this.pair.id));
      b.addEventListener('click', () => {
        if (!this.setPair(p.id)) return;
        this.onPair?.(this.pairId);
        this.ask();
      });
      this.pairsEl.appendChild(b);
    }
    // one row that scrolls sideways: the pair being learned is brought into view
    const on = this.pairsEl.querySelector('[aria-pressed="true"]');
    if (on) this.pairsEl.scrollLeft = on.offsetLeft - (this.pairsEl.clientWidth - on.offsetWidth) / 2;
  }

  /**
   * «Чим відрізняються»: «Перетворення» (the pairs with `morph`) — one letter becomes the other at a tap, what tells
   * them apart lit; then both letters, printed and script, capital and small, the lit part on each, with what tells each.
   */
  renderCompare() {
    const pair = this.pair;
    const [a, b] = pair.letters;
    this.stopMorph();
    this.morphEl.innerHTML = '';
    this.morphs = [];
    const morph = pair.morph;
    this.morphEl.hidden = !morph;
    if (morph) {
      const forms = document.createElement('div');
      forms.className = 'sim-morph-forms';
      for (const fc of morph.forms) {
        const [form, c] = fc.split('-');
        const m = morphSvg(a, b, c, form, { near: morph.near });
        this.morphs.push(m);
        forms.appendChild(m.svg);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sim-morph-btn';
      btn.id = 'btn-sim-morph';
      btn.title = 'Помаранчеве — те, чим вони різняться';
      btn.addEventListener('click', () => this.morph());
      this.morphBtn = btn;
      this.morphAt = 0;
      this.labelMorph();
      this.morphEl.append(forms, btn);
    }

    // both letters in all four forms, the part that tells them apart lit where the morph shows it; with a morph the
    // tips come first and the forms fold away (the morph already shows them), so the task stays on the first screen
    this.compareEl.innerHTML = '';
    const tip = (l) => {
      const p = document.createElement('p');
      p.className = 'sim-tip';
      p.innerHTML = '<b></b> — <span></span>';
      p.querySelector('b').textContent = `${l}${l.toLowerCase()}`;
      p.querySelector('span').textContent = pair.tips[l];
      return p;
    };
    const grid = document.createElement('div');
    grid.className = 'sim-compare-grid';
    for (const l of pair.letters) {
      const other = l === a ? b : a;
      const col = document.createElement('div');
      col.className = 'sim-compare-col';
      const letters = document.createElement('div');
      letters.className = 'sim-compare-forms';
      for (const form of ['print', 'script']) {
        for (const c of ['upper', 'lower']) {
          letters.appendChild(morph?.forms.includes(`${form}-${c}`)
            ? morphSvg(l, other, c, form, { near: morph.near }).svg
            : letterSvg(l, c, form, VIEW.both));
        }
      }
      col.append(letters);
      if (!morph) col.append(tip(l));
      grid.appendChild(col);
    }
    if (morph) {
      const tips = document.createElement('div');
      tips.className = 'sim-tips';
      tips.append(...pair.letters.map(tip));
      const forms = document.createElement('details');
      forms.className = 'sim-forms';
      const summary = document.createElement('summary');
      summary.textContent = '🔤 Обидві букви в усіх формах';
      forms.append(summary, grid);
      this.compareEl.append(tips, forms);
    } else this.compareEl.append(grid);
    // open the first time the pair is met; then the child recalls it
    this.introEl.open = !SimilarProgress.seen(pair.id);
    if (this.introEl.open) SimilarProgress.markSeen(pair.id);
  }

  /** The morph button names the way it goes now: «И → Н», then back. */
  labelMorph() {
    const [a, b] = this.pair.letters;
    const [from, to] = this.morphAt ? [b, a] : [a, b];
    this.morphBtn.textContent = `▶ ${from} → ${to}`;
    this.morphEl.dataset.shows = from;
  }

  /** One letter becomes the other, smoothly (at once for those who ask for less motion); a tap again goes back. */
  morph() {
    if (this.morphFrame) return;
    const start = this.morphAt;
    const end = 1 - start;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    const step = (now) => {
      const k = still ? 1 : Math.min(1, (now - t0) / MORPH_MS);
      const t = start + (end - start) * ease(k);
      this.morphs.forEach((m) => m.at(t));
      if (k < 1) { this.morphFrame = requestAnimationFrame(step); return; }
      this.morphFrame = 0;
      this.morphAt = end;
      this.labelMorph();
    };
    this.morphFrame = requestAnimationFrame(step);
  }

  /** Leaving mid-way: the letter is drawn whole again, as it was before the tap. */
  stopMorph() {
    if (!this.morphFrame) return;
    cancelAnimationFrame(this.morphFrame);
    this.morphFrame = 0;
    this.morphs.forEach((m) => m.at(this.morphAt));
  }

  newRound() {
    this.clearTimers();
    this.tasks = makeSimilarRound(this.pair, this.rnd);
    this.index = 0;
    this.firstTry = 0;
    this.roundOver = false;
    this.renderPairs();
    this.renderCompare();
    this.showTask();
  }

  get task() { return this.tasks[this.index]; }

  question() { return similarQuestion(this.task); }

  showTask() {
    const t = this.task;
    this.mistakes = 0;
    this.busy = false;
    this.found = 0;
    const q = this.question();
    this.questionEl.textContent = q.text;
    this.countEl.textContent = `${this.index} / ${this.tasks.length}`;
    this.stageEl.innerHTML = '';
    this.stageEl.dataset.kind = t.kind;
    this.answersEl.innerHTML = '';
    this.answersEl.hidden = t.kind === 'find';
    if (t.kind === 'print' || t.kind === 'script') {
      this.stageEl.appendChild(letterSvg(t.letter, t.caseKey, t.kind));
      this.nameStage(t.kind === 'print' ? 'Друкована буква' : 'Писана буква');
    } else if (t.kind === 'hear') {
      const ear = document.createElement('button');
      ear.type = 'button';
      ear.className = 'sim-ear';
      ear.textContent = '👂 Послухати';
      ear.addEventListener('click', () => speechManager.speak(q.speech, ear));
      this.stageEl.appendChild(ear);
      this.nameStage(null);
    } else if (t.kind === 'gap') {
      const word = document.createElement('span');
      word.className = 'sim-word';
      [...gapText(t)].forEach((c, i) => {
        const s = document.createElement('span');
        s.textContent = c;
        if (i === t.at) { s.className = 'sim-gap'; s.textContent = '?'; }
        word.appendChild(s);
      });
      this.stageEl.appendChild(word);
      this.nameStage(`Слово: ${gapText(t).replace('_', ' пропуск ')}`);
    } else {
      this.renderFind(t);
    }
    if (t.kind !== 'find') {
      for (const l of this.pair.letters) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sim-answer';
        b.dataset.letter = l;
        b.textContent = shownLetter(l, t.caseKey === 'upper' ? 'upper' : 'lower');
        b.addEventListener('click', () => this.answer(l, b));
        this.answersEl.appendChild(b);
      }
    }
    this.setHint('', '', false, false);
    this.nextBtn.hidden = true;
    this.nextBtn.classList.remove('ready');
  }

  /** A letter or a word on the stage is one picture with a name; buttons on it (👂, the table) are not. */
  nameStage(label) {
    if (label) {
      this.stageEl.setAttribute('role', 'img');
      this.stageEl.setAttribute('aria-label', label);
    } else {
      this.stageEl.removeAttribute('role');
      this.stageEl.removeAttribute('aria-label');
    }
  }

  renderFind(t) {
    const grid = document.createElement('div');
    grid.className = 'sim-find';
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', 'Літери');
    t.tiles.forEach((tile, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sim-tile';
      b.dataset.letter = tile.letter;
      // the name would give the answer away: the tile is numbered by its place
      b.setAttribute('aria-label', `Літера ${i + 1}`);
      b.appendChild(letterSvg(tile.letter, tile.caseKey, tile.form, VIEW.both));
      b.addEventListener('click', () => this.tapTile(tile, b));
      grid.appendChild(b);
    });
    this.stageEl.appendChild(grid);
    this.nameStage(null);
  }

  ask() {
    if (!this.tasks) this.newRound();
    if (!this.roundOver) speechManager.speak(this.question().speech, null, true);
  }

  answer(letter, btn) {
    if (this.busy || this.roundOver) return;
    if (letter === this.task.letter) {
      btn.classList.add('right');
      if (this.task.kind === 'gap') {
        const gap = this.stageEl.querySelector('.sim-gap');
        gap.textContent = letter.toLowerCase();
        gap.classList.add('filled');
      }
      this.right();
      return;
    }
    this.wrong(btn);
    const w = similarWrong(this.task, this.pair);
    this.setHint(w.text, w.speech);
    speechManager.speak(w.speech, null, true);
  }

  tapTile(tile, btn) {
    if (this.busy || this.roundOver || btn.classList.contains('right')) return;
    if (tile.letter === this.task.letter) {
      btn.classList.add('right');
      btn.disabled = true;
      this.found += 1;
      const all = this.task.tiles.filter((x) => x.letter === this.task.letter).length;
      if (this.found === all) this.right();
      else this.setHint(`Так! Ще ${all - this.found}`, '', true);
      return;
    }
    this.wrong(btn);
    const w = similarFindWrong(this.pair);
    this.setHint(w.text, w.speech);
    speechManager.speak(w.speech, null, true);
  }

  wrong(btn) {
    if (this.mistakes === 0) SimilarProgress.missed(this.pair.id);
    this.mistakes += 1;
    btn.classList.remove('shake');
    void btn.offsetWidth; // restart the shake
    btn.classList.add('wrong', 'shake');
    btn.addEventListener('animationend', () => btn.classList.remove('shake', 'wrong'), { once: true });
  }

  right() {
    this.busy = true;
    if (this.mistakes === 0) { this.firstTry += 1; SimilarProgress.right(this.pair.id); }
    const r = similarRight(this.task, this.pair);
    this.setHint(r.text, r.speech, true);
    speechManager.speak(r.speech, null, true);
    this.countEl.textContent = `${this.index + 1} / ${this.tasks.length}`;
    this.later(() => this.advance(), SIM_NEXT_DELAY);
  }

  advance() {
    if (this.index + 1 >= this.tasks.length) { this.finishRound(); return; }
    this.index += 1;
    this.showTask();
    this.ask();
  }

  finishRound() {
    this.roundOver = true;
    this.busy = false;
    SimilarProgress.roundDone(this.pair.id);
    this.renderPairs();
    const r = similarRoundDone(this.firstTry, this.tasks.length, this.pair);
    this.questionEl.textContent = '🎉';
    this.stageEl.innerHTML = '';
    this.answersEl.innerHTML = '';
    this.setHint(r.text, r.speech, true);
    speechManager.speak(r.speech, null, true);
    this.nextBtn.hidden = false;
    this.nextBtn.classList.add('ready');
  }

  /** «Свої пари»: the grown-up's pairs are kept (what is not a pair is told), and the chips show them. */
  keepOwn() {
    const { pairs, skipped } = parseOwnPairs(this.ownInput.value);
    this.saveOwnIds(pairs);
    this.ownInput.value = pairs.join(', ');
    const lines = [pairs.length ? `Збережено пар: ${pairs.length}.` : 'Своїх пар немає.'];
    if (skipped.length) lines.push(`Не пара з двох різних літер: ${skipped.map((s) => `«${s}»`).join(', ')}.`);
    this.ownStatus.textContent = lines.join(' ');
    this.ownStatus.hidden = false;
    if (!this.pairs.some((p) => p.id === this.pairId)) this.pairId = this.pairs[0].id;
    this.renderPairs();
  }

  /** The grown-up's pairs in the field, as saved. */
  loadOwn() {
    if (document.activeElement !== this.ownInput) this.ownInput.value = this.ownIds().join(', ');
  }

  later(fn, ms) {
    const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms);
    this.timers.add(id);
  }

  clearTimers() {
    this.timers.forEach((id) => clearTimeout(id));
    this.timers.clear();
  }

  /** Leaving the screen: a task answered is passed at once next time. */
  stop() {
    const pending = this.busy && !this.roundOver;
    this.clearTimers();
    this.stopMorph();
    if (pending) {
      if (this.index + 1 >= this.tasks.length) this.finishRound();
      else { this.index += 1; this.showTask(); }
    }
  }

  setHint(text, speech = text, success = false, shown = true) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.hidden = !shown;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
