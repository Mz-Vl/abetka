import { addOwnSentences, pickSentenceGroups, toggleOwnSentence } from '../data/own-reading.js';
import { showPicture } from '../ui/picture.js';
import { OwnPicker } from './own-picker.js';

/**
 * «Свої речення» (#/reading/pick/sentences): the sentences to read, picked by a tap from the built-in ones (with
 * their pictures, by the letters they need) or typed in — one per line, with a picture-emoji if you like.
 */
export class SentencePicker extends OwnPicker {
  constructor({ load, save, onRead }) {
    super({
      prefix: 'picks',
      keyOf: (s) => s.text,
      toggle: toggleOwnSentence,
      add: addOwnSentences,
      forms: ['речення', 'речення', 'речень'],
      clearAsk: 'Прибрати всі вибрані речення?',
      cleared: 'Усі речення прибрано.',
      none: 'Нових речень не додано.',
      listOf: (texts) => texts.map((t) => `«${t}»`).join(' '),
      buildGrid: (gridEl, onTap) => {
        const buttons = new Map();
        for (const { title, sentences } of pickSentenceGroups()) {
          const group = document.createElement('div');
          group.className = 'pickw-group';
          group.setAttribute('role', 'group');
          group.setAttribute('aria-label', title);
          const h = document.createElement('h2');
          h.className = 'pickw-title';
          h.textContent = title;
          h.setAttribute('aria-hidden', 'true');
          const list = document.createElement('div');
          list.className = 'picks-grid';
          for (const s of sentences) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'picks-sentence';
            btn.setAttribute('aria-pressed', 'false');
            const pic = document.createElement('span');
            pic.className = 'picks-pic';
            pic.setAttribute('aria-hidden', 'true');
            showPicture(pic, s.picture, { lazy: true });
            const text = document.createElement('span');
            text.className = 'picks-text';
            text.textContent = s.text;
            btn.append(pic, text);
            btn.addEventListener('click', () => onTap(s));
            buttons.set(s.text, btn);
            list.append(btn);
          }
          group.append(h, list);
          gridEl.append(group);
        }
        return buttons;
      },
      load,
      save,
      onRead,
    });
    // Enter adds what is typed (as in the other pickers); Shift+Enter starts a new line
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.addTyped(); }
    });
  }
}
