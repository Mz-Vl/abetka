/**
 * Reading, stage 6 — dictation with magnets: the voice says a word, the child builds it from magnet letters, one
 * sound after another. The magnets are the word's own letters and a couple of others, so the child must listen.
 */
import { VOWEL_LETTERS } from './alphabet.js';
import { LADDER_STARTER_LETTERS, isOwnSource, ladderLetters, randomPick, readableWords, wordSyllables } from './reading.js';

export const DICTATION_ROUND_SIZE = 5;
/** Short words only: a first grader builds 3–5 letters, a longer word is too many sounds to keep in mind. */
export const DICTATION_MIN_LETTERS = 3;
export const DICTATION_MAX_LETTERS = 5;
/** How many magnets more than the word needs: letters it does not have. */
export const EXTRA_MAGNETS = 4;
/** Wrong magnets for one place before the right one is shown. */
export const HINT_AFTER = 2;

const isVowel = (ch) => VOWEL_LETTERS.has(ch.toUpperCase());
/** Whether a word can be a dictation word: small letters only, DICTATION_MIN_LETTERS–DICTATION_MAX_LETTERS long. */
export const fitsDictation = (word) => /^[а-щьюяєіїґ]+$/.test(word) && [...word].length >= DICTATION_MIN_LETTERS && [...word].length <= DICTATION_MAX_LETTERS;

/** Dictation words made only of the given letters, shortest first. */
export function dictationWords(letters) {
  return readableWords(letters).filter((w) => fitsDictation(w.word));
}

/** Letters for the dictation: the learned ones, or NUSH stages 1–2 when they make too few words (as the ladder). */
export function dictationLetters(learned) {
  const own = [...learned];
  if (dictationWords(own).length >= 3) return { letters: own, fallback: false };
  return ladderLetters([]);
}

/** The dictation words of a source: its own list ({ own: true, dictation }), or the words of the letters. */
export function dictationPool(source) {
  if (!isOwnSource(source)) return dictationWords(source);
  return (source.dictation || source.pictures || []).filter((w) => fitsDictation(w.word));
}

/**
 * The words a round is topped up with when its source has fewer than DICTATION_ROUND_SIZE: those of the fill
 * letters and the starter letters, not already in the source.
 */
export function dictationFill(pool, fill) {
  if (!fill) return [];
  const have = new Set(pool.map((w) => w.word));
  return dictationWords([...new Set([...fill, ...LADDER_STARTER_LETTERS])]).filter((w) => !have.has(w.word));
}

/**
 * One round: DICTATION_ROUND_SIZE different words, shorter first; avoid — the last word of the round before.
 * A source with fewer words (two own words, three of the chosen letters) gives all of them, and the round is
 * topped up from the fill letters (null — not topped up: «Читай з літерою» keeps to its letter).
 */
export function makeDictationRound(source, rnd = Math.random, avoid = null, pick = randomPick(rnd), fill = null) {
  const pool = dictationPool(source);
  const picked = pick(pool, Math.min(DICTATION_ROUND_SIZE, pool.length), avoid);
  if (picked.length < DICTATION_ROUND_SIZE) picked.push(...pick(dictationFill(pool, fill), DICTATION_ROUND_SIZE - picked.length, avoid));
  return picked.sort((a, b) => [...a.word].length - [...b.word].length);
}

/**
 * The magnets for a word: each of its letters (twice if it has it twice) and EXTRA_MAGNETS letters it does not
 * have — a vowel and a consonant when there are, from the letters read with — in a random order.
 */
export function magnetsFor(word, letters, rnd = Math.random) {
  const own = [...word];
  const pool = [...new Set([...letters].map((ch) => ch.toLowerCase()))].filter((ch) => /^[а-щьюяєіїґ]$/.test(ch) && !own.includes(ch) && ch !== 'ь');
  const take = (list) => (list.length ? list.splice(Math.floor(rnd() * list.length), 1)[0] : null);
  const vowels = pool.filter(isVowel);
  const consonants = pool.filter((ch) => !isVowel(ch));
  const extra = [];
  for (let i = 0; i < EXTRA_MAGNETS; i++) {
    const ch = take(i % 2 === 0 ? vowels : consonants) ?? take(i % 2 === 0 ? consonants : vowels);
    if (ch) extra.push(ch);
  }
  const magnets = [...own, ...extra];
  for (let i = magnets.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [magnets[i], magnets[j]] = [magnets[j], magnets[i]];
  }
  return magnets;
}

/** The colour of a magnet: vowels red, consonants blue, the soft sign grey (as on the reading screen). */
export const magnetColour = (ch) => (ch === 'ь' ? 'm-sign' : isVowel(ch) ? 'm-red' : 'm-blue');

/** Whether ch is the next letter of the word after `placed` letters. */
export const isNextLetter = (word, placed, ch) => [...word][placed] === ch;

/** The task said when a word is given: «Склади слово: мама.» */
export const dictationSpeech = (word) => `Склади слово: ${word}.`;
/** Said after a wrong magnet: the word again, slowly by syllables. */
export const dictationRepeat = (word) => `Послухай ще раз: ${wordSyllables(word).join(', ')}.`;

export const DICTATION_TASK = 'Послухай слово й склади його з магнітів — звук за звуком.';
