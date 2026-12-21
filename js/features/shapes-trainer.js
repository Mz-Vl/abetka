import { speechManager } from '../audio/speech.js';
import { SHAPE_KINDS, makeShapesTask, shade, shapeRight, shapeSet, shapeSvg, shapeWrong, shapesDone, shapesQuestion, targetsOf } from '../data/shapes.js';
import { MathProgress } from '../state/math-progress.js';
import { flashWrong } from '../ui/dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Shapes («Фігури»): «Знайди всі трикутники» among eight shapes. A right tap marks the shape found; a wrong one is
 * red for a moment and names what it is («Ні, це квадрат.»). How many there are is not shown: the child looks at
 * every shape. When the last one is found the task is done.
 */
export class ShapesTrainer {
  constructor({ rnd = Math.random, set = 'basic' } = {}) {
    this.fieldEl = document.getElementById('shapes-field');
    this.hintEl = document.getElementById('hint-shapes');
    this.hintTextEl = document.getElementById('hint-text-shapes');
    this.speakBtn = document.getElementById('btn-speak-shapes');
    this.nextBtn = document.getElementById('btn-next-shapes');
    this.streakEl = document.getElementById('shapes-streak');
    this.headingEl = document.getElementById('heading-shapes');
    this.rnd = rnd;
    this.set = shapeSet(set);
    this.setBtns = [...document.querySelectorAll('[data-shapes-set]')];
    /** Called with the set the child picked. */
    this.onSetChange = null;
    this.setBtns.forEach((b) => b.addEventListener('click', () => {
      const next = shapeSet(b.dataset.shapesSet);
      if (next === this.set) return;
      this.set = next;
      this.onSetChange?.(next);
      this.newTask();
      this.ask();
    }));
    this.run = 0;
    this.task = null;
    this.speechText = '';
    this.nextBtn.addEventListener('click', () => this.goNext());
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
    this.newTask();
  }

  newTask() {
    this.task = makeShapesTask(this.rnd, this.task?.kind ?? null, this.set);
    this.setBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shapesSet === this.set)));
    this.fieldEl.classList.remove('solved');
    this.found = 0;
    this.mistakes = 0;
    this.solved = false;
    this.render();
  }

  render() {
    this.fieldEl.innerHTML = '';
    this.task.items.forEach((item, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'shape-btn';
      b.dataset.kind = item.kind;
      b.setAttribute('aria-label', `Фігура ${i + 1}`);
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.setAttribute('aria-hidden', 'true');
      const shape = shapeSvg(item);
      // a flat shape is one element; a solid is its faces, each lighter or darker
      for (const part of shape.parts || [{ ...shape, shade: 'base' }]) svg.appendChild(this.drawPart(part, item.color));
      b.appendChild(svg);
      b.addEventListener('click', () => this.tap(b, item));
      this.fieldEl.appendChild(b);
    });
    this.headingEl.textContent = `Знайди всі ${SHAPE_KINDS[this.task.kind].many}`;
    const q = shapesQuestion(this.task);
    this.setHint(q, q);
    this.nextBtn.classList.remove('ready');
    this.syncStreak();
  }

  drawPart({ tag, attrs, shade: how }, color) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined) el.setAttribute(k, String(v));
    if (how === 'shine' || how === 'shadow') {
      el.setAttribute('fill', how === 'shine' ? '#ffffff' : '#000000');
      el.setAttribute('fill-opacity', how === 'shine' ? '0.55' : '0.18');
      el.setAttribute('class', 'shape-light');
    } else el.setAttribute('fill', shade(color, how));
    return el;
  }

  ask() {
    if (!this.solved) speechManager.speak(shapesQuestion(this.task), null, true);
  }

  tap(btn, item) {
    if (this.solved || btn.classList.contains('found')) return;
    if (item.kind === this.task.kind) {
      btn.classList.add('found');
      btn.setAttribute('aria-pressed', 'true');
      this.found += 1;
      if (this.found < targetsOf(this.task)) {
        speechManager.speak(shapeRight(item.kind), null, true);
        return;
      }
      this.solved = true;
      const clean = this.mistakes === 0;
      if (clean) this.run += 1; else this.run = 0;
      MathProgress.solveTask('shapes', clean, this.run);
      this.fieldEl.classList.add('solved');
      const done = shapesDone(this.task);
      this.setHint(`${done} ⭐`, done, true);
      speechManager.speak(done, null, true);
      this.nextBtn.classList.add('ready');
      this.syncStreak();
      return;
    }
    this.mistakes += 1;
    this.run = 0;
    flashWrong(btn);
    const said = shapeWrong(item.kind);
    this.setHint(`${said} ${shapesQuestion(this.task)}`, said);
    speechManager.speak(said, null, true);
    this.syncStreak();
  }

  goNext() {
    if (!this.solved) {
      this.setHint('Спершу знайди всі.', 'Спершу знайди всі.');
      speechManager.speak('Спершу знайди всі.', null, true);
      return;
    }
    this.fieldEl.classList.remove('solved');
    this.newTask();
    this.ask();
  }

  syncStreak() {
    this.streakEl.hidden = this.run < 2;
    this.streakEl.textContent = `Поспіль без помилок: ${this.run} ⭐`;
  }

  setHint(text, speech = text, success = false) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
