import { OWN_MAX } from '../data/own-reading.js';
import { pluralUk } from '../utils/plural.js';

/**
 * A list to read, picked by a tap from a grid of ready items or typed in: «Свої склади» and «Свої слова».
 * Every change is saved at once (save), so nothing is lost when the screen is left; «Читати» (onRead) starts
 * reading them. The element ids start with `prefix` («pick», «pickw»).
 *
 * keyOf(item) — the text of an item (its key and its label); toggle(list, item) → { list, full };
 * add(list, text) → { list, added, errors }; forms — the plural forms of the item («склад», «склади», «складів»);
 * buildGrid(gridEl, onTap) — fills the grid and returns a Map key → its button; listOf(keys) — the added ones as
 * text («сом, ал, мак.» by default).
 */
export class OwnPicker {
  get buttons() {
    if (!this.gridButtons) this.gridButtons = this.makeGrid();
    return this.gridButtons;
  }

  constructor({ prefix, keyOf, toggle, add, forms, clearAsk, cleared, none, buildGrid, load, save, onRead, listOf = (keys) => `${keys.join(', ')}.` }) {
    Object.assign(this, { keyOf, toggleList: toggle, addList: add, forms, load, save, onRead, none, listOf });
    this.list = [];
    const $ = (id) => document.getElementById(`${prefix}-${id}`);
    this.form = $('form');
    this.input = $('input');
    this.status = $('status');
    this.countEl = $('count');
    this.chosenEl = $('chosen');
    this.readBtn = document.getElementById(`btn-${prefix}-read`);
    this.clearBtn = document.getElementById(`btn-${prefix}-clear`);
    // key → its grid button; the grid (every built-in item) is made when it is first needed, not at the start
    this.makeGrid = () => buildGrid($('grid'), (item) => this.toggle(item));
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.addTyped(); });
    this.clearBtn.addEventListener('click', () => {
      if (!this.list.length || !window.confirm(clearAsk)) return;
      this.change([]);
      this.say(cleared);
    });
    this.readBtn.addEventListener('click', () => { if (this.list.length) this.onRead(this.list); });
  }

  /** Shows the screen with the saved list. */
  open() {
    this.list = this.load();
    this.status.hidden = true;
    this.input.value = '';
    this.render();
  }

  toggle(item) {
    const { list, full } = this.toggleList(this.list, item);
    if (full) { this.say(`Можна вибрати не більше ${OWN_MAX} ${this.forms[2]}.`, true); return; }
    this.change(list);
    this.status.hidden = true;
  }

  addTyped() {
    const text = this.input.value;
    if (!text.trim()) { this.input.focus(); return; }
    const { list, added, errors } = this.addList(this.list, text);
    this.change(list);
    this.input.value = '';
    this.status.innerHTML = '';
    const ok = document.createElement('p');
    ok.className = 'own-ok';
    ok.textContent = added.length ? `Додано: ${this.listOf(added)}` : this.none;
    this.status.append(ok);
    if (errors.length) {
      const ul = document.createElement('ul');
      ul.setAttribute('aria-label', 'Не додано');
      errors.forEach(({ entry, reason }) => {
        const li = document.createElement('li');
        li.textContent = `«${entry}» — ${reason}`;
        ul.append(li);
      });
      this.status.append(ul);
    }
    this.status.hidden = false;
    this.input.focus();
  }

  /** A short message in the status line (error — in red). */
  say(text, error = false) {
    this.status.innerHTML = '';
    const p = document.createElement('p');
    p.className = error ? 'own-error' : 'own-ok';
    p.textContent = text;
    this.status.append(p);
    this.status.hidden = false;
  }

  change(list) {
    this.list = list;
    this.save(list);
    this.render();
  }

  render() {
    const n = this.list.length;
    const keys = this.list.map(this.keyOf);
    this.countEl.textContent = n ? `Вибрано ${n} ${pluralUk(n, this.forms)}` : 'Ще нічого не вибрано';
    this.buttons.forEach((btn, key) => btn.setAttribute('aria-pressed', String(keys.includes(key))));
    this.chosenEl.innerHTML = '';
    for (const item of this.list) {
      const key = this.keyOf(item);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'pick-chip';
      chip.setAttribute('aria-label', `Прибрати «${key}»`);
      chip.innerHTML = '<span></span><span class="pick-x" aria-hidden="true">×</span>';
      chip.firstChild.textContent = key;
      chip.addEventListener('click', () => {
        // the focus stays in the list: on the chip now in its place, or the field when none is left
        const at = this.list.map(this.keyOf).indexOf(key);
        this.toggle(item);
        (this.chosenEl.children[Math.min(at, this.list.length - 1)] || this.input).focus();
      });
      this.chosenEl.append(chip);
    }
    this.chosenEl.hidden = !n;
    this.readBtn.disabled = !n;
    this.clearBtn.hidden = !n;
  }
}
