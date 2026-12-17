import { SENTENCES, sentenceLetters } from './sentences.js';
import {
  BLEND_VOWELS, IOTATED_VOWELS, LADDER_MAX_LETTERS, LADDER_MIN_WORDS, LADDER_STARTER_LETTERS, LADDER_WORDS, LONG_CONSONANTS, READING_WORDS,
  SHORT_CONSONANTS, STARTER_LETTERS, blendSyllables, closedSyllables, clusterSyllables, cvcSyllables, softSyllables, vcvSyllables,
  wordSyllables,
} from './reading.js';
import { fitsDictation } from './dictation.js';

/**
 * «Читай з літерою»: all the reading of one letter, as on a page of a primer — its syllables («га», «аг», «гам»),
 * then words with it on the ladder, by syllables and with pictures. Pure: the letter and the learned letters in,
 * a round source for the reading exercises out (the shape of the own lists, see own-reading.js).
 */

const SLIDE_LETTERS = new Set([...BLEND_VOWELS, ...IOTATED_VOWELS, ...LONG_CONSONANTS, ...SHORT_CONSONANTS]);

/** Fewer open syllables of the letter than this from the learned letters: the starter letters are added. */
export const LETTER_MIN_SYLLABLES = 3;

const lower = (letters) => [...letters].map((ch) => ch.toLowerCase());
const has = (ch) => (s) => s.text.includes(ch);

/**
 * The words with the letter: those of the learned letters and it; while they are fewer than LADDER_MIN_WORDS,
 * also of NUSH stages 1–2, then any. Fewer syllables first, then shorter.
 */
function wordsWith(ch, learned, words) {
  const key = (w) => wordSyllables(w.word).length * 100 + [...w.word].length;
  const withIt = words.filter((w) => w.word.includes(ch)).sort((a, b) => key(a) - key(b));
  const of = (letters) => {
    const set = new Set([...lower(letters), ch]);
    return withIt.filter((w) => [...w.word].every((c) => set.has(c)));
  };
  for (const list of [of(learned), of([...learned, ...LADDER_STARTER_LETTERS])]) {
    if (list.length >= LADDER_MIN_WORDS) return list;
  }
  return withIt;
}

/** The sentences with the letter, widened as the words are (see wordsWith); shorter first. */
function sentencesWith(ch, learned) {
  const len = (s) => sentenceLetters(s.text).length;
  const withIt = SENTENCES.filter((s) => sentenceLetters(s.text).includes(ch)).sort((a, b) => len(a) - len(b));
  const of = (letters) => {
    const set = new Set([...lower(letters), ch]);
    return withIt.filter((s) => sentenceLetters(s.text).every((c) => set.has(c)));
  };
  for (const list of [of(learned), of([...learned, ...LADDER_STARTER_LETTERS])]) {
    if (list.length >= LADDER_MIN_WORDS) return list;
  }
  return withIt;
}

/**
 * The source for reading with the letter: { own: true, letter, open, soft, closed, cvc, vcv, cluster, syllables, ladder,
 * sylwords, pictures, sentences }. Its syllables are made of the learned letters and it (with the starter letters while
 * they make fewer than LETTER_MIN_SYLLABLES open ones); its words — see wordsWith.
 * я, ю, є read first in soft syllables («ля», «ню»: those are its «open» ones), ї — in «їм», «їж».
 */
export function letterSource(letter, learned = []) {
  const ch = String(letter).toLowerCase();
  const iotated = IOTATED_VOWELS.includes(ch);
  // the syllables a round starts with: the open ones, or for я, ю, є, ї the soft (or closed) ones
  const firstOf = (letters) => {
    if (!iotated) return blendSyllables(letters).filter(has(ch));
    const soft = softSyllables(letters).filter(has(ch));
    return soft.length ? soft : closedSyllables(letters).filter(has(ch));
  };
  let base = [...lower(learned), ch];
  if (firstOf(base).length < LETTER_MIN_SYLLABLES) base = [...base, ...lower(iotated ? LADDER_STARTER_LETTERS : STARTER_LETTERS)];
  const slide = SLIDE_LETTERS.has(ch);
  const open = slide ? firstOf(base) : [];
  // a consonant: also its soft syllables when я, ю or є is learned («ля» for «л»)
  const soft = slide && !iotated ? softSyllables(base).filter(has(ch)) : [];
  const closed = slide && !(iotated && open[0] && open[0].kind === 'closed') ? closedSyllables(base).filter(has(ch)) : [];
  const cvc = slide ? cvcSyllables(base).filter(has(ch)) : [];
  const vcv = slide ? vcvSyllables(base).filter(has(ch)) : [];
  const cluster = slide ? clusterSyllables(base).filter(has(ch)) : [];
  // the ladder and «По складах» read the plain words too («тихо», «читає»); the pictures and the dictation do not
  const ladder = wordsWith(ch, learned, READING_WORDS.filter((w) => [...w.word].length <= LADDER_MAX_LETTERS));
  const sylwords = wordsWith(ch, learned, READING_WORDS.filter((w) => wordSyllables(w.word).length >= 2));
  const pictures = wordsWith(ch, learned, LADDER_WORDS.filter((w) => w.picture));
  // the dictation: short words with a picture, widened as the others (not just those of `pictures` that are short)
  const dictation = wordsWith(ch, learned, LADDER_WORDS.filter((w) => w.picture && fitsDictation(w.word)));
  const sentences = sentencesWith(ch, learned);
  return { own: true, letter: ch, open, soft, closed, cvc, vcv, cluster, syllables: [...open, ...soft, ...closed, ...cvc, ...vcv, ...cluster], ladder, sylwords, pictures, dictation, sentences };
}

/** Whether there is anything to read with the letter (no: й, ь — not in syllables or the words yet). */
export function canReadWith(letter, learned = []) {
  const s = letterSource(letter, learned);
  return s.open.length > 0 || s.ladder.length > 0;
}

/**
 * Where «📖 Читай з …» starts: «Склади» when the letter makes syllables; otherwise (й, ь — only plain words such as
 * «малий», «осінь») «По складах», or the ladder.
 */
export function readWithScreen(letter, learned = []) {
  const s = letterSource(letter, learned);
  if (s.syllables.length) return 'reading';
  return s.sylwords.length ? 'sylwords' : 'ladder';
}

/**
 * The reading of a lesson: the syllables, words and sentences of each of its letters (as «Читай з літерою», with
 * the lesson's letters counted as learned), together — each item once, in the order of the letters.
 */
export function lessonSource(letters, learned = []) {
  const known = [...new Set([...learned, ...letters].map((ch) => ch.toUpperCase()))];
  const sources = letters.map((ch) => letterSource(ch, known));
  const merge = (list, keyOf) => {
    const seen = new Set();
    return sources.flatMap((s) => s[list]).filter((it) => {
      const key = keyOf(it);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const byText = (it) => it.text;
  const byWord = (it) => it.word;
  // letter: the round is made like one of a letter (see makeBlendRound)
  const src = { own: true, letter: letters.join('').toLowerCase(), letters: letters.map((ch) => ch.toLowerCase()) };
  for (const list of ['open', 'soft', 'closed', 'cvc', 'vcv', 'cluster', 'syllables', 'sentences']) src[list] = merge(list, byText);
  for (const list of ['ladder', 'sylwords', 'pictures', 'dictation']) src[list] = merge(list, byWord);
  return src;
}
