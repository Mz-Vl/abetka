import { BLEND_VOWELS, LADDER_WORDS, LONG_CONSONANTS, SHORT_CONSONANTS, makeSyllable, wordSyllables } from './reading.js';

/**
 * A parent's own syllables and words for the reading exercises («Мої»): typed in the settings, checked here.
 * Pure: the text in, the items and what was not taken (with the reason, in Ukrainian) out.
 */

/** At most this many of each. */
export const OWN_MAX = 100;

const UA_LETTERS = /^[абвгґдеєжзиіїйклмнопрстуфхцчшщьюя’]+$/u;
const VOWELS = /[аеєиіїоуюя]/gu;
const SLIDE_LETTERS = new Set([...BLEND_VOWELS, ...LONG_CONSONANTS, ...SHORT_CONSONANTS]);
const PICTURE = /\p{Extended_Pictographic}/u;

/** Lowercase, the apostrophes made one (’), «ʼ'`» → «’». */
const tidy = (text) => text.toLowerCase().replace(/['ʼ`]/gu, '’').trim();

/** One vowel («ма», «сто», «стра»), or «vowel + consonant + vowel» («ама»). */
const isSlideSyllable = (t) => {
  const n = (t.match(VOWELS) || []).length;
  return n === 1 || (n === 2 && [...t].length === 3 && !t[1].match(VOWELS) && Boolean(t[0].match(VOWELS)));
};

/** Splits a text into entries: by commas, semicolons and new lines. */
export function ownEntries(text) {
  return String(text || '').split(/[,;\n]+/u).map((s) => s.trim()).filter(Boolean);
}

/**
 * Syllables for the «Склади» slide: two to four letters with one vowel — «ма», «ам», «мак», «сто», «ост», «стра» —
 * or «vowel + consonant + vowel» («ама»).
 * Only the letters the slide can stretch: no я, ю, є, ї, й, ь or apostrophe yet. Each entry may hold several,
 * separated by spaces. Returns { syllables: [text], errors: [{ entry, reason }] }.
 */
export function parseOwnSyllables(text) {
  const syllables = [];
  const errors = [];
  const entries = ownEntries(text).flatMap((e) => e.split(/\s+/u));
  for (const raw of entries) {
    const entry = tidy(raw);
    let reason = null;
    if (!UA_LETTERS.test(entry)) reason = 'лише українські літери';
    else if (![...entry].every((ch) => SLIDE_LETTERS.has(ch))) reason = 'літер я, ю, є, ї, й, ь і апострофа в складах ще немає';
    else if ([...entry].length < 2 || [...entry].length > 4) reason = 'склад — це від 2 до 4 літер';
    else if (!isSlideSyllable(entry)) reason = 'у складі має бути одна голосна (або так, як «ама»)';
    if (reason) errors.push({ entry: raw, reason });
    else if (!syllables.includes(entry)) syllables.push(entry);
  }
  if (syllables.length > OWN_MAX) {
    errors.push({ entry: syllables.slice(OWN_MAX).join(', '), reason: `не більше ${OWN_MAX} складів` });
    syllables.length = OWN_MAX;
  }
  return { syllables, errors };
}

/**
 * Words for the ladder, «По складах» and «Картинки»: one per line or comma, with a picture (an emoji) after it
 * if you like — «лампа 💡». Returns { words: [{ word, picture }], errors: [{ entry, reason }] }.
 */
export function parseOwnWords(text) {
  const words = [];
  const errors = [];
  for (const raw of ownEntries(text)) {
    const [first, ...rest] = raw.split(/\s+/u);
    const word = tidy(first);
    const picture = rest.join('').trim();
    let reason = null;
    if (!UA_LETTERS.test(word)) reason = 'лише українські літери, одне слово';
    else if (!(word.match(VOWELS) || []).length) reason = 'у слові немає голосної';
    else if ([...word].length < 2 || [...word].length > 12) reason = 'слово від 2 до 12 літер';
    else if (picture && (!PICTURE.test(picture) || /\p{L}/u.test(picture) || [...picture].length > 8)) reason = 'після слова — лише картинка-емодзі';
    if (reason) errors.push({ entry: raw, reason });
    else if (!words.some((w) => w.word === word)) words.push({ word, picture });
  }
  if (words.length > OWN_MAX) {
    errors.push({ entry: words.slice(OWN_MAX).map((w) => w.word).join(', '), reason: `не більше ${OWN_MAX} слів` });
    words.length = OWN_MAX;
  }
  return { words, errors };
}

/** What each exercise takes from the own lists (empty — it reads from the learned letters instead). */
export function ownPools({ syllables = [], words = [] } = {}) {
  return {
    syllables: syllables.map(makeSyllable),
    ladder: words.slice(),
    sylwords: words.filter((w) => wordSyllables(w.word).length >= 2),
    pictures: words.filter((w) => w.picture),
  };
}

/** The own lists back as text, for the settings fields. */
export function ownText({ syllables = [], words = [] } = {}) {
  return {
    syllables: syllables.join(', '),
    words: words.map((w) => (w.picture ? `${w.word} ${w.picture}` : w.word)).join('\n'),
  };
}

/**
 * Where to read one word or syllable of a lesson («📖 Прочитай» on the «Слова» step): a syllable the slide can
 * read («ма», «ам», «сом») — in «Склади»; a word of two syllables or more — in «По складах»; any other word
 * («вовк», «м’яч») — on the ladder. null — nothing to read.
 */
export function readingRouteFor(item) {
  const text = tidy(String(item || ''));
  if (!text || !UA_LETTERS.test(text)) return null;
  const enc = encodeURIComponent(text);
  // a word that is a syllable too («вовк», «стіл») reads better on the ladder
  const asSyllable = parseOwnSyllables(text).syllables;
  if (asSyllable.length === 1 && !['cluster', 'vcv'].includes(makeSyllable(text).kind)) return `#/reading/one/${enc}`;
  if (wordSyllables(text).length >= 2) return `#/reading/words/${enc}`;
  return `#/reading/ladder/${enc}`;
}

/**
 * A round source of just this one word or syllable (as the own lists are), with its picture when the built-in
 * words have one: each exercise reads it once.
 */
export function singleSource(item) {
  const text = tidy(String(item || ''));
  const known = LADDER_WORDS.find((w) => w.word === text);
  const word = { word: text, picture: known ? known.picture : '' };
  const syllable = parseOwnSyllables(text).syllables;
  return {
    own: true,
    single: true,
    syllables: syllable.map(makeSyllable),
    ladder: [word],
    sylwords: wordSyllables(text).length >= 2 ? [word] : [],
    pictures: word.picture ? [word] : [],
  };
}

// ---------------------------------------------------------------------------
// «Свої склади» on the reading screen: the own syllables picked by a tap or typed in.
// ---------------------------------------------------------------------------

const CONSONANT_ORDER = 'бвгґджзклмнпрстфхцчшщ';

/** The syllables to pick from: open ones, a row for each consonant the slide can read, in alphabet order. */
export function pickRows() {
  return [...CONSONANT_ORDER]
    .filter((c) => LONG_CONSONANTS.includes(c) || SHORT_CONSONANTS.includes(c))
    .map((consonant) => ({ consonant, syllables: BLEND_VOWELS.map((v) => consonant + v) }));
}

/** A tap on a syllable: picked → not, not → picked (at the end). full — not added, OWN_MAX are picked already. */
export function toggleOwnSyllable(list, syllable) {
  if (list.includes(syllable)) return { list: list.filter((s) => s !== syllable), full: false };
  if (list.length >= OWN_MAX) return { list: list.slice(), full: true };
  return { list: [...list, syllable], full: false };
}

/**
 * Typed syllables added to the picked ones (checked as in the settings). added — the new ones; errors — what
 * was not taken and why; one already picked is neither.
 */
export function addOwnSyllables(list, text) {
  const { syllables, errors } = parseOwnSyllables(text);
  const out = list.slice();
  const added = [];
  const over = [];
  for (const s of syllables) {
    if (out.includes(s)) continue;
    if (out.length >= OWN_MAX) { over.push(s); continue; }
    out.push(s);
    added.push(s);
  }
  if (over.length) errors.push({ entry: over.join(', '), reason: `не більше ${OWN_MAX} складів` });
  return { list: out, added, errors };
}

// ---------------------------------------------------------------------------
// «Свої слова» on the reading screens: the own words picked from the built-in ones by a tap or typed in.
// ---------------------------------------------------------------------------

const byWord = (a, b) => a.word.localeCompare(b.word, 'uk');

/**
 * The built-in words to pick from (each with its picture), by the number of syllables, in alphabet order:
 * one («кіт»), two («ма‿ма»), three or more («мо‿ло‿ко»).
 */
export function pickWordGroups() {
  const groups = [
    { syllables: 1, title: 'Один склад', words: [] },
    { syllables: 2, title: 'Два склади', words: [] },
    { syllables: 3, title: 'Три склади і більше', words: [] },
  ];
  for (const w of LADDER_WORDS) groups[Math.min(wordSyllables(w.word).length, 3) - 1].words.push({ word: w.word, picture: w.picture });
  for (const g of groups) g.words.sort(byWord);
  return groups;
}

/** A tap on a built-in word: picked → not, not → picked (at the end, with its picture). full — OWN_MAX are picked. */
export function toggleOwnWord(list, item) {
  if (list.some((w) => w.word === item.word)) return { list: list.filter((w) => w.word !== item.word), full: false };
  if (list.length >= OWN_MAX) return { list: list.slice(), full: true };
  return { list: [...list, { word: item.word, picture: item.picture || '' }], full: false };
}

/**
 * Typed words added to the picked ones (checked as in the settings). A built-in word typed without a picture gets
 * its own («кіт» → 🐱). added — the new words; errors — what was not taken and why; one already picked is neither.
 */
export function addOwnWords(list, text) {
  const { words, errors } = parseOwnWords(text);
  const out = list.slice();
  const added = [];
  const over = [];
  for (const w of words) {
    if (out.some((o) => o.word === w.word)) continue;
    if (out.length >= OWN_MAX) { over.push(w.word); continue; }
    const known = LADDER_WORDS.find((k) => k.word === w.word);
    const item = { word: w.word, picture: w.picture || (known ? known.picture : '') };
    out.push(item);
    added.push(item.word);
  }
  if (over.length) errors.push({ entry: over.join(', '), reason: `не більше ${OWN_MAX} слів` });
  return { list: out, added, errors };
}

/** Where «Читати» goes with the picked words: by syllables when some have two or more, else the ladder. */
export function ownWordsRoute(list) {
  return list.some((w) => wordSyllables(w.word).length >= 2) ? '#/reading/words' : '#/reading/ladder';
}
