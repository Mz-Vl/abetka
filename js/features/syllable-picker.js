import { OWN_MAX, addOwnSyllables, pickRows, toggleOwnSyllable } from '../data/own-reading.js';
import { pluralUk } from '../utils/plural.js';

/**
 * «Свої склади» (#/reading/pick): the syllables to read, picked by a tap from the grid or typed in.
 * Every change is saved at once (save), so nothing is lost when the screen is left; «Читати» (onRead) starts
 * reading them.
 */
export class SyllablePicker {
  constructor({ load, save, onRead }) {
    this.load = load;
    this.save = save;
    this.onRead = onRead;
    this.list = [];
    this.form = document.getElementById('pick-form');
    this.input = document.getElementById('pick-input');
    this.status = document.getElementById('pick-status');
    this.countEl = document.getElementById('pick-count');
    this.chosenEl = document.getElementById('pick-chosen');
    this.gridEl = document.getElementById('pick-grid');
    this.readBtn = document.getElementById('btn-pick-read');
    this.clearBtn = document.getElementById('btn-pick-clear');
    this.buttons = new Map(); // syllable → its grid button
    this.buildGrid();
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.addTyped(); });
    this.clearBtn.addEventListener('click', () => {
      if (!this.list.length || !window.confirm('Прибрати всі вибрані склади?')) return;
      this.change([]);
      this.say('Усі склади прибрано.');
    });
    this.readBtn.addEventListener('click', () => { if (this.list.length) this.onRead(); });
  }

  buildGrid() {
    for (const { consonant, syllables } of pickRows()) {
      const row = document.createElement('div');
      row.className = 'pick-row';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', `Склади з «${consonant}»`);
      for (const s of syllables) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pick-syl';
        btn.textContent = s;
        btn.setAttribute('aria-pressed', 'false');
        btn.addEventListener('click', () => this.toggle(s));
        this.buttons.set(s, btn);
        row.append(btn);
      }
      this.gridEl.append(row);
    }
  }

  /** Shows the screen with the saved syllables. */
  open() {
    this.list = this.load();
    this.status.hidden = true;
    this.input.value = '';
    this.render();
  }

  toggle(syllable) {
    const { list, full } = toggleOwnSyllable(this.list, syllable);
    if (full) { this.say(`Можна вибрати не більше ${OWN_MAX} складів.`, true); return; }
    this.change(list);
    this.status.hidden = true;
  }

  addTyped() {
    const text = this.input.value;
    if (!text.trim()) { this.input.focus(); return; }
    const { list, added, errors } = addOwnSyllables(this.list, text);
    this.change(list);
    this.input.value = '';
    this.status.innerHTML = '';
    const ok = document.createElement('p');
    ok.className = 'own-ok';
    ok.textContent = added.length ? `Додано: ${added.join(', ')}.` : 'Нових складів не додано.';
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
    this.countEl.textContent = n ? `Вибрано ${n} ${pluralUk(n, ['склад', 'склади', 'складів'])}` : 'Ще нічого не вибрано';
    this.buttons.forEach((btn, s) => btn.setAttribute('aria-pressed', String(this.list.includes(s))));
    this.chosenEl.innerHTML = '';
    for (const s of this.list) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'pick-chip';
      chip.setAttribute('aria-label', `Прибрати «${s}»`);
      chip.innerHTML = '<span></span><span class="pick-x" aria-hidden="true">×</span>';
      chip.firstChild.textContent = s;
      chip.addEventListener('click', () => {
        // the focus stays in the list: on the chip now in its place, or the field when none is left
        const at = this.list.indexOf(s);
        this.toggle(s);
        (this.chosenEl.children[Math.min(at, this.list.length - 1)] || this.input).focus();
      });
      this.chosenEl.append(chip);
    }
    this.chosenEl.hidden = !n;
    this.readBtn.disabled = !n;
    this.clearBtn.hidden = !n;
  }
}
