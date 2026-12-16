import { addOwnSyllables, pickRows, toggleOwnSyllable } from '../data/own-reading.js';
import { OwnPicker } from './own-picker.js';

/**
 * «Свої склади» (#/reading/pick): the syllables to read, picked by a tap from the grid (a row for each consonant)
 * or typed in.
 */
export class SyllablePicker extends OwnPicker {
  constructor({ load, save, onRead }) {
    super({
      prefix: 'pick',
      keyOf: (s) => s,
      toggle: toggleOwnSyllable,
      add: addOwnSyllables,
      forms: ['склад', 'склади', 'складів'],
      clearAsk: 'Прибрати всі вибрані склади?',
      cleared: 'Усі склади прибрано.',
      none: 'Нових складів не додано.',
      buildGrid: (gridEl, onTap) => {
        const buttons = new Map();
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
            btn.addEventListener('click', () => onTap(s));
            buttons.set(s, btn);
            row.append(btn);
          }
          gridEl.append(row);
        }
        return buttons;
      },
      load,
      save,
      onRead,
    });
  }
}
