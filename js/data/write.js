import { LETTER_PHONETICS, UKRAINIAN_ALPHABET_ORDER, spokenCase } from './alphabet.js';
import { shuffled } from './script-find.js';
import { blendSyllables, closedSyllables, randomPick, readingLetters } from './reading.js';
import { dictationLetters, dictationWords } from './dictation.js';
import { drawFavored, hasSound } from './bag.js';

/**
 * «Письмо»: a printed letter is shown, the child writes it by hand on a clean lined sheet, the app checks it.
 * Pure helpers — easy to unit test.
 */

/** Which letters to write: capitals, small ones, or both by turns. */
export const WR_CASES = ['upper', 'lower', 'both'];
export const WR_ORDERS = ['alpha', 'mixed'];
export const wrCase = (c) => (WR_CASES.includes(c) ? c : 'upper');
export const wrOrder = (o) => (WR_ORDERS.includes(o) ? o : 'alpha');
/** The letter is shown («see»), or only said — the child recalls how it looks («ear»). */
export const WR_SHOWS = ['see', 'ear'];
export const wrShow = (v) => (WR_SHOWS.includes(v) ? v : 'see');
/** What to write: one letter at a time, syllables or words — each letter in its own cell. */
export const WR_KINDS = ['letters', 'syllables', 'words', 'own'];
export const wrKind = (k) => (WR_KINDS.includes(k) ? k : 'letters');
/** Syllables and words: a cell for each letter, or a free line («Рядок») where the app finds the letters itself. */
export const WR_LINES = ['cells', 'line'];
export const wrLine = (l) => (WR_LINES.includes(l) ? l : 'cells');
/** Syllables or words in a round. */
export const WR_ITEMS_ROUND = 5;
/** Mistakes before the model of the letter is shown on the sheet. */
export const WR_MODEL_AFTER = 2;

/**
 * The tasks of a round: { letter, caseKey } for every letter; in alphabet order or shuffled. «Both» writes the
 * capital and then the small letter of each one.
 */
export function makeTasks(caseMode, order, rnd = Math.random) {
  const letters = wrOrder(order) === 'mixed' ? shuffled(UKRAINIAN_ALPHABET_ORDER, rnd) : [...UKRAINIAN_ALPHABET_ORDER];
  const cases = { upper: ['upper'], lower: ['lower'], both: ['upper', 'lower'] }[wrCase(caseMode)];
  // the soft sign has no capital in words, but it has one in the alphabet: it is written too
  return letters.flatMap((letter) => cases.map((caseKey) => ({ letter, caseKey })));
}

/** The letter as it is shown: «М» or «м». */
export const shown = ({ letter, caseKey }) => (caseKey === 'lower' ? letter.toLowerCase() : letter);

const isSign = (letter) => letter === 'Ь';

/**
 * The task: «Напиши «М»» on the screen, «Напиши велику букву Ем.» aloud. Hidden (by ear): the screen does not tell
 * the letter.
 */
export function wrQuestion(task, { hidden = false } = {}) {
  const which = isSign(task.letter) ? '' : { upper: 'велику ', lower: 'маленьку ' }[task.caseKey];
  return {
    text: hidden ? `Послухай і напиши ${which || ''}літеру` : `Напиши «${shown(task)}»`,
    speech: `Напиши ${which}${spokenCase(LETTER_PHONETICS[task.letter], 'acc')}.`,
  };
}

/** Written well. */
export function wrRight(task) {
  return {
    text: `Так! Це «${shown(task)}» ⭐`,
    speech: `Молодець! Це ${LETTER_PHONETICS[task.letter].spoken}.`,
  };
}

/**
 * Not yet: what is wrong, never how to fix it by the letter's own parts (the child looks at the letter shown).
 * reason — from the recognizer; mistakes — how many tries so far went wrong (with this one); hidden — by ear, the
 * letter not shown yet: the words do not name it either.
 */
export function wrFeedback(reason, task, mistakes = 1, { hidden = false } = {}) {
  const t = hidden ? 'ту літеру' : `«${shown(task)}»`;
  const say = {
    empty: ['Напиши літеру на аркуші.', 'Напиши літеру на аркуші.'],
    small: ['Напиши більшою — від лінії до лінії.', 'Напиши більшою, від лінії до лінії.'],
    big: ['Напиши трохи меншою — між лініями.', 'Напиши трохи меншою, між лініями.'],
    mirror: ['Літера дивиться в інший бік. Спробуй ще раз.', 'Літера дивиться в інший бік. Спробуй ще раз.'],
    missing: hidden
      ? ['Чогось не вистачає. Пригадай, як вона виглядає.', 'Чогось не вистачає. Пригадай, як вона виглядає.']
      : [`Чогось не вистачає. Подивись на ${t} уважно.`, 'Чогось не вистачає. Подивись на літеру уважно.'],
    extra: ['Тут є щось зайве. Спробуй ще раз.', 'Тут є щось зайве. Спробуй ще раз.'],
  }[reason] || (hidden
    ? ['Це інша літера. Послухай ще раз і спробуй.', 'Це інша літера. Послухай ще раз.']
    : [`Не схоже на ${t}. Спробуй ще раз.`, 'Не схоже. Спробуй ще раз.']);
  if (reason === 'empty' || mistakes < WR_MODEL_AFTER) return { text: say[0], speech: say[1], model: false };
  return { text: `${say[0]} Подивись, як її пишуть.`, speech: `${say[1]} Подивись, як її пишуть.`, model: true };
}

/** The end of a round. */
/** How many of the lesson's words are written in its «Напиши» step. */
export const WR_LESSON_WORDS = 3;

/**
 * The «Напиши» step of a lesson: each of its letters as a capital and as a small one, then up to WR_LESSON_WORDS of
 * its words that fit the cells (small letters, no apostrophe, at most 6 letters), in the lesson's order.
 */
export function makeLessonTasks(letters = [], words = []) {
  const tasks = [];
  for (const ch of letters) {
    const letter = String(ch).toUpperCase();
    if (!UKRAINIAN_ALPHABET_ORDER.includes(letter)) continue;
    for (const caseKey of ['upper', 'lower']) tasks.push({ kind: 'letters', cells: [{ letter, caseKey }] });
  }
  const fit = parseWriteWords((words || []).filter((w) => typeof w === 'string').join(' ')).words.slice(0, WR_LESSON_WORDS);
  for (const text of fit) tasks.push({ kind: 'words', text, cells: [...text].map((c) => ({ letter: c.toUpperCase(), caseKey: 'lower' })) });
  return tasks;
}

/** The end of a lesson's «Напиши». */
export function wrLessonDone(firstTry, total) {
  const all = firstTry === total;
  return {
    text: all ? 'Усе з уроку написано з першого разу! 🏆' : `Усе з уроку написано! З першого разу — ${firstTry} з ${total} ⭐`,
    speech: all ? 'Молодець! Усе з першого разу!' : 'Молодець! Усе написано.',
  };
}

export function wrRoundDone(firstTry, total) {
  const all = firstTry === total;
  return {
    text: all ? `Усі літери написано з першого разу! 🏆` : `Усі літери написано! З першого разу — ${firstTry} з ${total} ⭐`,
    speech: all ? 'Молодець! Усі літери з першого разу!' : 'Молодець! Усі літери написано.',
  };
}

/**
 * A round of syllables or words, from the letters the child has started (as in «Читання»: the first ones of the
 * NUSH order while they make too few): WR_ITEMS_ROUND items, each { kind, text, cells: [{ letter, caseKey }] } —
 * small letters, one cell for each. Syllables: open ones («ма») and closed ones («ам», «мак»); words: 3–5 letters.
 */
/** The grown-up's own words for «Письмо»: any syllable or word of small letters that fits the cells. */
export const WR_OWN_MAX = 60;
export const WR_OWN_LETTERS = [1, 6];
const WR_OWN_RE = /^[а-щьюяєіїґ]+$/u;

/**
 * Parses the grown-up's own words (by spaces, commas or lines; capitals are made small, «'» and «-» are not letters
 * the app writes). Returns { words: ['мак', …] (no repeats, at most WR_OWN_MAX), skipped: [{ entry, reason }] }.
 */
export function parseWriteWords(text) {
  const words = [];
  const skipped = [];
  for (const raw of String(text || '').split(/[\s,;]+/u).filter(Boolean)) {
    const word = raw.toLowerCase().replace(/[.!?…«»"]+/gu, '');
    if (!word) continue;
    const n = [...word].length;
    if (!WR_OWN_RE.test(word)) skipped.push({ entry: raw, reason: 'лише українські літери, без апострофа' });
    else if (n < WR_OWN_LETTERS[0] || n > WR_OWN_LETTERS[1]) skipped.push({ entry: raw, reason: `не довше ${WR_OWN_LETTERS[1]} літер` });
    else if (!words.includes(word)) words.push(word);
  }
  if (words.length > WR_OWN_MAX) {
    skipped.push({ entry: words.slice(WR_OWN_MAX).join(', '), reason: `не більше ${WR_OWN_MAX} слів` });
    words.length = WR_OWN_MAX;
  }
  return { words, skipped };
}

/** A round of the own words: WR_ITEMS_ROUND of them (all, if fewer), small letters, a cell for each. */
export function makeOwnTasks(words, rnd = Math.random) {
  const list = parseWriteWords((words || []).filter((w) => typeof w === 'string').join(' ')).words;
  return randomPick(rnd)(list.map((text) => ({ text })), Math.min(WR_ITEMS_ROUND, list.length)).map(({ text }) => ({
    kind: 'words',
    own: true,
    text,
    cells: [...text].map((ch) => ({ letter: ch.toUpperCase(), caseKey: 'lower' })),
  }));
}

/**
 * A round of syllables or words made of the learned letters. sounds — the child's hard sounds («Вимова»): about half
 * of the round has one of them, when the letters make such items (see drawFavored).
 */
export function makeItemTasks(kind, learned = [], rnd = Math.random, sounds = []) {
  const random = randomPick(rnd);
  const pick = sounds.length ? (items, n) => drawFavored(items, n, (it) => hasSound(it.text, sounds), (list, k) => random(list, k), rnd) : random;
  const pool = wrKind(kind) === 'words'
    ? dictationWords(dictationLetters(learned).letters).map((w) => w.word)
    : (() => {
      const letters = readingLetters(learned).letters;
      return [...blendSyllables(letters), ...closedSyllables(letters)].map((x) => x.text);
    })();
  const unique = [...new Set(pool)].map((text) => ({ text }));
  return pick(unique, Math.min(WR_ITEMS_ROUND, unique.length)).map(({ text }) => ({
    kind: wrKind(kind),
    text,
    cells: [...text].map((ch) => ({ letter: ch.toUpperCase(), caseKey: 'lower' })),
  }));
}

const itemNoun = (kind) => (kind === 'words' ? 'слово' : 'склад');

/** The task: «Напиши «мама»» on the screen, «Напиши слово: мама.» aloud; by ear the screen does not tell it. */
export function wrItemQuestion(task, { hidden = false } = {}) {
  const noun = itemNoun(task.kind);
  return {
    text: hidden ? `Послухай і напиши ${noun}` : `Напиши «${task.text}»`,
    speech: `Напиши ${noun}: ${task.text}.`,
  };
}

/** Written well: every cell. */
export function wrItemRight(task) {
  return { text: `Так! «${task.text}» ⭐`, speech: `Молодець! ${task.text}.` };
}

/**
 * Not yet, for a syllable or a word: results — the recognizer's reason for each cell ('ok' for a cell written well).
 * The cells that are not right are marked on the sheet; the words say what to do, not how the letters go.
 */
export function wrItemFeedback(results, mistakes = 1, { line = false, crowded = false } = {}) {
  const wrong = results.filter((r) => r !== 'ok');
  const one = wrong.length === 1;
  let say;
  if (line && results.every((r) => r === 'joined')) say = 'Не видно, де яка літера. Пиши кожну окремо, з проміжком.';
  else if (line && crowded && wrong.length) say = 'Літери злиплися. Залиш між ними проміжок і перепиши позначені.';
  else if (line && wrong.includes('empty')) say = 'Не всі літери написано. Напиши кожну літеру слова.';
  else if (results.every((r) => r === 'empty')) say = 'Напиши кожну літеру у своїй клітинці.';
  else if (wrong.includes('empty')) say = 'Не всі клітинки заповнені: одна літера — одна клітинка.';
  else if (wrong.every((r) => r === 'mirror')) say = one ? 'Позначена літера дивиться в інший бік. Перепиши її.' : 'Позначені літери дивляться в інший бік. Перепиши їх.';
  else if (wrong.every((r) => r === 'small')) say = one ? 'Позначену літеру напиши більшою.' : 'Позначені літери напиши більшими.';
  else if (wrong.every((r) => r === 'big')) say = one ? 'Позначену літеру напиши меншою.' : 'Позначені літери напиши меншими.';
  else say = one ? 'Одна літера не вийшла — вона позначена. Перепиши її.' : `Не вийшло літер: ${wrong.length}. Вони позначені — перепиши їх.`;
  const empty = results.every((r) => r === 'empty');
  if (empty || mistakes < WR_MODEL_AFTER) return { text: say, speech: say.replace(' — ', ', '), model: false };
  const more = one ? ' Подивись, як її пишуть.' : ' Подивись, як їх пишуть.';
  return { text: say + more, speech: say.replace(' — ', ', ') + more, model: true };
}

/** The end of a round of syllables or words. */
export function wrItemsDone(kind, firstTry, total) {
  const all = firstTry === total;
  const what = kind === 'syllables' ? 'склади' : 'слова';
  return {
    text: all ? `Усі ${what} написано з першого разу! 🏆` : `Усі ${what} написано! З першого разу — ${firstTry} з ${total} ⭐`,
    speech: all ? `Молодець! Усі ${what} з першого разу!` : `Молодець! Усі ${what} написано.`,
  };
}
