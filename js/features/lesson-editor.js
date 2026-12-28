/**
 * "New lesson / Edit lesson" dialog: name, letters, training words.
 */
import { UKRAINIAN_ALPHABET_ORDER, letterType } from '../data/alphabet.js';
import { normalizeTrainingWord, parseWordList, suggestWordsFor } from '../data/words.js';
import { DEFAULT_LESSON_PARTS, LESSON_PARTS, lessonParts } from '../data/lesson-plan.js';
import { LessonStore, autoLessonName, followLessonName } from '../state/lessons.js';
import { $ } from '../ui/dom.js';

const byAlphabet = (a, b) => UKRAINIAN_ALPHABET_ORDER.indexOf(a) - UKRAINIAN_ALPHABET_ORDER.indexOf(b);

/**
 * @param {{ onSaved: (lessonId: string, wasActive: boolean) => void, onDeleted: (lessonId: string, wasActive: boolean) => void }} hooks
 */
export function createLessonEditor({ onSaved, onDeleted }) {
  const modal = $('lesson-modal');
  const nameInput = $('lesson-name');
  const lettersBox = $('lesson-letters');
  const wordsBox = $('lesson-words');
  const partsBox = $('lesson-parts');
  const wordInput = $('lesson-word-input');
  const msg = $('lesson-msg');
  let draft = null;
  let returnFocusTo = null;

  const renderDraft = () => {
    lettersBox.innerHTML = '';
    UKRAINIAN_ALPHABET_ORDER.forEach((ch) => {
      const picked = draft.letters.includes(ch);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `letter-chip-btn type-${letterType(ch)}` + (picked ? ' picked' : '');
      b.textContent = ch;
      b.setAttribute('aria-pressed', String(picked));
      b.addEventListener('click', () => {
        const before = draft.letters;
        draft.letters = picked ? draft.letters.filter((x) => x !== ch) : draft.letters.concat(ch).sort(byAlphabet);
        // an automatic name («Літери А, Е») follows the letters; a typed one is kept
        nameInput.value = followLessonName(nameInput.value, before, draft.letters);
        renderDraft();
        lettersBox.querySelectorAll('button')[UKRAINIAN_ALPHABET_ORDER.indexOf(ch)]?.focus();
      });
      lettersBox.appendChild(b);
    });
    // what the lesson is made of: a tap adds or takes away a part
    partsBox.innerHTML = '';
    LESSON_PARTS.forEach((part) => {
      const on = draft.parts.includes(part.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'letter-chip-btn lesson-part-btn' + (on ? ' picked' : '');
      b.dataset.part = part.id;
      b.textContent = `${part.icon} ${part.name}`;
      b.setAttribute('aria-pressed', String(on));
      // toggled in place: the buttons stay where they are under the finger
      b.addEventListener('click', () => {
        const now = !draft.parts.includes(part.id);
        draft.parts = now ? [...draft.parts, part.id] : draft.parts.filter((x) => x !== part.id);
        b.classList.toggle('picked', now);
        b.setAttribute('aria-pressed', String(now));
      });
      partsBox.appendChild(b);
    });
    wordsBox.innerHTML = '';
    draft.words.forEach((w) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'word-chip own';
      chip.textContent = w;
      const x = document.createElement('span');
      x.className = 'word-chip-remove';
      x.setAttribute('aria-hidden', 'true');
      x.textContent = '×';
      chip.appendChild(x);
      chip.setAttribute('aria-label', `Видалити слово ${w}`);
      chip.addEventListener('click', () => { draft.words = draft.words.filter((v) => v !== w); renderDraft(); });
      wordsBox.appendChild(chip);
    });
  };

  const open = (lesson) => {
    returnFocusTo = document.activeElement;
    draft = lesson
      ? { id: lesson.id, name: lesson.name, letters: lesson.letters.slice(), words: (lesson.words || []).slice(), parts: lessonParts(lesson), isNew: false }
      : { id: `lesson-${Date.now()}`, name: '', letters: [], words: [], parts: DEFAULT_LESSON_PARTS.slice(), isNew: true };
    $('lesson-modal-title').textContent = draft.isNew ? 'Новий урок' : 'Редагувати урок';
    $('lesson-delete').hidden = draft.isNew;
    nameInput.value = draft.name;
    wordInput.value = '';
    msg.textContent = '';
    renderDraft();
    modal.hidden = false;
    // to the name, unless the grown-up is already typing in another field of the dialog (then the text stays there)
    setTimeout(() => { if (!modal.hidden && !modal.contains(document.activeElement)) nameInput.focus(); }, 50);
  };

  const close = () => {
    modal.hidden = true;
    draft = null;
    if (returnFocusTo && document.contains(returnFocusTo)) returnFocusTo.focus();
  };

  const addDraftWords = () => {
    const errors = [];
    const withApostrophe = [];
    parseWordList(wordInput.value).forEach((item) => {
      const r = normalizeTrainingWord(item);
      if (r.ok) {
        if (!draft.words.includes(r.word)) draft.words.push(r.word);
        if (r.apostropheAdded) withApostrophe.push(r.word);
      } else errors.push(r.msg);
    });
    msg.textContent = errors[0] || (withApostrophe.length ? `Поставили апостроф: ${withApostrophe.join(', ')}.` : '');
    if (!errors.length) wordInput.value = '';
    renderDraft();
  };

  $('lesson-word-add').addEventListener('click', addDraftWords);
  wordInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addDraftWords(); } });
  $('lesson-word-suggest').addEventListener('click', () => {
    if (!draft.letters.length) { msg.textContent = 'Спершу обери літери уроку.'; return; }
    const add = suggestWordsFor(draft.letters, draft.words);
    draft.words = draft.words.concat(add);
    msg.textContent = add.length ? '' : 'Нових слів не знайшлося — додай свої.';
    renderDraft();
  });
  $('lesson-cancel').addEventListener('click', close);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) close(); });

  $('lesson-delete').addEventListener('click', () => {
    if (!draft || !window.confirm(`Видалити урок «${draft.name || 'без назви'}»?`)) return;
    const id = draft.id;
    const wasActive = LessonStore.active()?.id === id;
    LessonStore.remove(id);
    close();
    onDeleted(id, wasActive);
  });

  $('lesson-save').addEventListener('click', () => {
    if (wordInput.value.trim()) addDraftWords();
    if (!draft.letters.length) { msg.textContent = 'Обери хоча б одну літеру.'; return; }
    if (!draft.parts.length) { msg.textContent = 'Обери, що буде в уроці: хоча б одну частину.'; return; }
    const onlyWords = draft.parts.length === 1 && draft.parts[0] === 'words';
    if (onlyWords && !draft.words.length) { msg.textContent = 'Додай слова уроку або обери ще щось.'; return; }
    const name = nameInput.value.trim() || autoLessonName(draft.letters);
    const id = draft.id;
    const wasActive = LessonStore.active()?.id === id;
    const parts = LESSON_PARTS.map((p) => p.id).filter((p) => draft.parts.includes(p));
    LessonStore.upsert({ id, name, letters: draft.letters, words: draft.words, parts });
    close();
    onSaved(id, wasActive);
  });

  return { open, isOpen: () => !modal.hidden };
}
