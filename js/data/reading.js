import { NUSH_LETTER_GROUPS } from './alphabet.js';

/**
 * Reading, stage 1 — blending two sounds into a syllable: «м» + «а» → «ма».
 * The child slides a finger under the syllable and stretches it aloud («мммааа»);
 * the device voice then says the syllable. The voice never says single sounds:
 * on real devices it says the letter name («ем») or adds a vowel («мммеа»).
 */

/** Vowels a first syllable is made with (я, ю, є, ї soften the consonant — later). */
export const BLEND_VOWELS = ['а', 'о', 'у', 'и', 'і', 'е'];

/** Consonants whose sound can be stretched («ммм»): syllables with them are read first. */
export const LONG_CONSONANTS = ['м', 'н', 'л', 'с', 'в', 'з', 'ш', 'ж', 'р', 'ф', 'х', 'г'];

/** Consonants that cannot be stretched: said shortly and straight into the vowel («т-ааа»). */
export const SHORT_CONSONANTS = ['т', 'к', 'п', 'д', 'б', 'ґ', 'ц', 'ч', 'щ'];

/** Letters a child reads with when too few letters are learned yet: the first NUSH stage. */
export const STARTER_LETTERS = NUSH_LETTER_GROUPS[0].letters;

/** How many syllables make one round. */
export const ROUND_SIZE = 5;

export const isLongConsonant = (c) => LONG_CONSONANTS.includes(c);

/**
 * Syllables «consonant + vowel» from the given letters (any case): syllables with a long consonant
 * first, then the short ones. Each is { text, consonant, vowel, long }.
 */
export function blendSyllables(letters) {
  const set = new Set([...letters].map((ch) => ch.toLowerCase()));
  const vowels = BLEND_VOWELS.filter((v) => set.has(v));
  const make = (list, long) => list.filter((c) => set.has(c))
    .flatMap((c) => vowels.map((v) => ({ text: c + v, consonant: c, vowel: v, long })));
  return [...make(LONG_CONSONANTS, true), ...make(SHORT_CONSONANTS, false)];
}

/**
 * Letters to read with: the learned ones, or the starter letters when the learned ones
 * do not make a single syllable yet. fallback — the starter letters were used.
 */
export function readingLetters(learned) {
  const own = [...learned];
  if (blendSyllables(own).length > 0) return { letters: own, fallback: false };
  return { letters: STARTER_LETTERS.slice(), fallback: true };
}

/**
 * One round: ROUND_SIZE syllables in a random order, no syllable twice and, when there are
 * enough, no consonant twice in a row. Syllables with a long consonant come before the short ones.
 * avoidFirst — the last syllable of the previous round does not open the next one.
 */
export function makeBlendRound(letters, rnd = Math.random, avoidFirst = null) {
  const all = blendSyllables(letters);
  if (!all.length) return [];
  const shuffle = (list) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const long = shuffle(all.filter((s) => s.long));
  const short = shuffle(all.filter((s) => !s.long));
  let order = [...long, ...short];
  if (order.length > 1 && avoidFirst && order[0].text === avoidFirst) order = [...order.slice(1), order[0]];
  const picked = [];
  let rest = order.slice();
  while (picked.length < ROUND_SIZE) {
    const prev = picked[picked.length - 1];
    // fewer syllables than a round: go over them again, never the same one twice in a row
    if (!rest.length) rest = order.length > 1 ? order.filter((s) => s.text !== prev.text) : order.slice();
    // the next syllable of the same kind (long / short) that starts with another consonant, if any
    let k = prev ? rest.findIndex((s) => s.long === rest[0].long && s.consonant !== prev.consonant) : 0;
    if (k === -1) k = 0;
    picked.push(rest.splice(k, 1)[0]);
  }
  return picked;
}

/**
 * How the syllable is stretched aloud, letter by letter: «мммааа», «тааа».
 * The share of the consonant in it is also its share of the finger's path.
 */
export function stretchOf(syllable) {
  const c = syllable.long ? syllable.consonant.repeat(3) : syllable.consonant;
  return c + syllable.vowel.repeat(3);
}

/** The part of the path (0…1) where the consonant ends and the vowel starts. */
export function consonantShare(syllable) {
  return (syllable.long ? 3 : 1) / stretchOf(syllable).length;
}

/** How full each letter is at a point of the path (0…1): { consonant, vowel }, each 0…1. */
export function letterFill(syllable, progress) {
  const p = Math.min(1, Math.max(0, progress));
  const share = consonantShare(syllable);
  return {
    consonant: Math.min(1, p / share),
    vowel: Math.max(0, (p - share) / (1 - share)),
  };
}

/** The task under the syllable, on the screen. */
export function blendTask(syllable) {
  return syllable.long
    ? `Веди пальцем і тягни голосом: «${stretchOf(syllable)}».`
    : `«${syllable.consonant}» — коротко, і одразу тягни «${syllable.vowel.repeat(3)}».`;
}

/** The same, said by the voice: short, and never a single sound. */
export const BLEND_TASK_SPEECH = 'Веди пальцем і читай.';

/** A slide that was too fast to stretch the sound (ms). */
export const MIN_SLIDE_MS = 700;

// ---------------------------------------------------------------------------
// Reading, stage 2 — the word ladder: «м → ма → мам → мама». Each rung adds one letter to the one above,
// so the child never reads a whole new word at once: only one new sound is added to what was just read.
// ---------------------------------------------------------------------------

/**
 * Words for the ladder, each with a picture shown when the whole word is read.
 * Plain letters only (no ь, apostrophe or я/ю/є/ї): every rung must be easy to say.
 */
export const LADDER_WORDS = [
  { word: 'мама', picture: '👩' }, { word: 'тато', picture: '👨' }, { word: 'сом', picture: '🐟' },
  { word: 'ніс', picture: '👃' }, { word: 'рак', picture: '🦞' }, { word: 'рука', picture: '✋' },
  { word: 'сова', picture: '🦉' }, { word: 'лис', picture: '🦊' }, { word: 'ліс', picture: '🌲' },
  { word: 'кіт', picture: '🐱' }, { word: 'кит', picture: '🐳' }, { word: 'мак', picture: '🌺' },
  { word: 'рис', picture: '🍚' }, { word: 'мило', picture: '🧼' }, { word: 'сани', picture: '🛷' },
  { word: 'лама', picture: '🦙' }, { word: 'рот', picture: '👄' }, { word: 'ноти', picture: '🎵' },
  { word: 'лимон', picture: '🍋' }, { word: 'молоко', picture: '🥛' }, { word: 'ракета', picture: '🚀' },
  { word: 'слон', picture: '🐘' }, { word: 'лев', picture: '🦁' }, { word: 'пес', picture: '🐶' },
  { word: 'вовк', picture: '🐺' }, { word: 'торт', picture: '🎂' },
  { word: 'вода', picture: '💧' }, { word: 'нога', picture: '🦵' }, { word: 'зима', picture: '❄️' },
  { word: 'гора', picture: '⛰️' }, { word: 'дім', picture: '🏠' }, { word: 'жук', picture: '🐞' },
  { word: 'жаба', picture: '🐸' }, { word: 'хата', picture: '🏡' }, { word: 'ніч', picture: '🌙' },
  { word: 'зуб', picture: '🦷' }, { word: 'каша', picture: '🥣' }, { word: 'банан', picture: '🍌' },
  { word: 'качка', picture: '🦆' }, { word: 'миша', picture: '🐭' }, { word: 'риба', picture: '🐠' },
  { word: 'дерево', picture: '🌳' }, { word: 'кавун', picture: '🍉' }, { word: 'сумка', picture: '👜' },
];

/** How many words make one round of the ladder. */
export const LADDER_ROUND_SIZE = 3;

/** Fewer words than this from the learned letters: the ladder reads with the first two NUSH stages. */
export const LADDER_MIN_WORDS = 3;

/** Letters a child climbs the ladder with when too few letters are learned: NUSH stages 1 and 2. */
export const LADDER_STARTER_LETTERS = [...NUSH_LETTER_GROUPS[0].letters, ...NUSH_LETTER_GROUPS[1].letters];

/** The rungs of a word: «мама» → ['м', 'ма', 'мам', 'мама']. */
export function ladderSteps(word) {
  const chars = [...word];
  return chars.map((_, i) => chars.slice(0, i + 1).join(''));
}

/** Ladder words made only of the given letters (any case), shortest first. */
export function ladderWords(letters) {
  const set = new Set([...letters].map((ch) => ch.toLowerCase()));
  return LADDER_WORDS.filter((w) => [...w.word].every((ch) => set.has(ch)))
    .sort((a, b) => [...a.word].length - [...b.word].length);
}

/**
 * Letters for the ladder: the learned ones, or NUSH stages 1–2 when the learned ones make fewer than
 * LADDER_MIN_WORDS words. fallback — the starter letters were used.
 */
export function ladderLetters(learned) {
  const own = [...learned];
  if (ladderWords(own).length >= LADDER_MIN_WORDS) return { letters: own, fallback: false };
  return { letters: LADDER_STARTER_LETTERS.slice(), fallback: true };
}

/**
 * One round: LADDER_ROUND_SIZE different words picked at random, shorter words first.
 * avoidFirst — the last word of the previous round is not picked again when there are other words.
 */
export function makeLadderRound(letters, rnd = Math.random, avoidFirst = null) {
  const all = ladderWords(letters);
  let pool = all.length > LADDER_ROUND_SIZE ? all.filter((w) => w.word !== avoidFirst) : all.slice();
  const picked = [];
  while (picked.length < LADDER_ROUND_SIZE && pool.length) {
    picked.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  }
  return picked.sort((a, b) => [...a.word].length - [...b.word].length);
}

/** The task on the screen, and the same said by the voice once on entry. */
export const LADDER_TASK = 'Читай сходинку вголос, а тоді натисни на неї — перевір себе 🔊';
export const LADDER_TASK_SPEECH = 'Читай по сходинках.';
