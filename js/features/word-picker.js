import { addOwnWords, pickWordGroups, toggleOwnWord } from '../data/own-reading.js';
import { showPicture } from '../ui/picture.js';
import { OwnPicker } from './own-picker.js';

/**
 * «Свої слова» (#/reading/pick/words): the words to read, picked by a tap from the built-in ones (with their
 * pictures, by the number of syllables) or typed in — with a picture-emoji if you like («море 🌊»). The switch
 * «Показувати картинку» says whether a word read shows its picture (pictures(on) saves it).
 */
export class WordPicker extends OwnPicker {
  constructor({ load, save, onRead, pictures }) {
    super({
      prefix: 'pickw',
      keyOf: (w) => w.word,
      toggle: toggleOwnWord,
      add: addOwnWords,
      forms: ['слово', 'слова', 'слів'],
      clearAsk: 'Прибрати всі вибрані слова?',
      cleared: 'Усі слова прибрано.',
      none: 'Нових слів не додано.',
      buildGrid: (gridEl, onTap) => {
        const buttons = new Map();
        for (const { title, words } of pickWordGroups()) {
          const group = document.createElement('div');
          group.className = 'pickw-group';
          group.setAttribute('role', 'group');
          group.setAttribute('aria-label', title);
          const h = document.createElement('h2');
          h.className = 'pickw-title';
          h.textContent = title;
          h.setAttribute('aria-hidden', 'true');
          const grid = document.createElement('div');
          grid.className = 'pickw-grid';
          for (const w of words) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pickw-word';
            btn.setAttribute('aria-pressed', 'false');
            const pic = document.createElement('span');
            pic.className = 'pickw-pic';
            pic.setAttribute('aria-hidden', 'true');
            showPicture(pic, w.picture, { lazy: true });
            const text = document.createElement('span');
            text.className = 'pickw-text';
            text.textContent = w.word;
            btn.append(pic, text);
            btn.addEventListener('click', () => onTap(w));
            buttons.set(w.word, btn);
            grid.append(btn);
          }
          group.append(h, grid);
          gridEl.append(group);
        }
        return buttons;
      },
      load,
      save,
      onRead,
    });
    this.picturesBox = document.getElementById('pickw-pictures');
    this.picturesBox.addEventListener('change', () => pictures.set(this.picturesBox.checked));
    this.pictures = pictures;
  }

  open() {
    this.picturesBox.checked = this.pictures.get();
    super.open();
  }
}
