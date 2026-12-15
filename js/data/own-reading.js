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

/** Splits a text into entries: by commas, semicolons and new lines. */
export function ownEntries(text) {
  return String(text || '').split(/[,;\n]+/u).map((s) => s.trim()).filter(Boolean);
}

/**
 * Syllables for the «Склади» slide: two or three letters with one vowel — «ма», «ам», «мак».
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
    else if ((entry.match(VOWELS) || []).length !== 1) reason = 'у складі має бути одна голосна';
    else if (![2, 3].includes([...entry].length)) reason = 'склад — це 2 або 3 літери';
    else if ([...entry].length === 3 && !(entry[1].match(VOWELS))) reason = 'у складі з трьох літер голосна посередині';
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
  if (parseOwnSyllables(text).syllables.length === 1) return `#/reading/one/${enc}`;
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
