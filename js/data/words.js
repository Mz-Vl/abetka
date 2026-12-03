import { LETTER_SPECS } from './letter-specs.js';
import { letterType } from './alphabet.js';
import { APOSTROPHE, addApostrophes, misplacedApostrophe, normalizeApostrophes } from './apostrophe.js';

/**
 * Built-in training words. How letters are joined in a word lives in geometry/joins.js.
 * Names and place names start with a capital; the rest of the bank is lowercase and
 * some of those words are shown capitalized too (see withCapitals).
 */
export const WORD_BANK = [
  'ма', 'на', 'ну', 'мама', 'ми', 'сон', 'сом', 'ніс', 'сир', 'рак', 'рука', 'вода', 'сова', 'липа', 'лис', 'ліс',
  'коза', 'кіт', 'дім', 'сад', 'зима', 'тато', 'дуб', 'гора', 'гуси', 'ґава', 'жук', 'жаба', 'шапка', 'хата', 'муха',
  'чай', 'ніч', 'цибуля', 'щука', 'фарба', 'юла', 'яма', 'ялинка', 'їжак', 'єнот', 'мій', 'кінь', 'сіль', 'день', 'пень',
  'вікно', 'бобер', 'булка', 'м’яч', 'п’ять', 'сім’я', 'в’юн', 'з’їв',
  // names and places — always written with a capital letter
  'Ніна', 'Інна', 'Оля', 'Ліна', 'Марко', 'Рома', 'Тарас', 'Іван', 'Яна', 'Юра', 'Єва', 'Галя', 'Київ', 'Львів', 'Дніпро'
];

/** Share of the suggested words and syllables that start with a capital letter. */
export const CAPITAL_SHARE = 0.2;

const lower = (w) => w.toLowerCase();
const capitalize = (w) => w.charAt(0).toUpperCase() + w.slice(1);
const isCapitalized = (w) => w.charAt(0) !== w.charAt(0).toLowerCase();
const hasLetter = (w, ch) => lower(w).includes(lower(ch));

/**
 * Makes about CAPITAL_SHARE of the list start with a capital letter (names already count),
 * so a child also practises capitals at the start of a word. Deterministic: the same list
 * always gives the same result; capitalized items are spread over the list, not grouped.
 */
export function withCapitals(list, share = CAPITAL_SHARE) {
  const result = list.slice();
  if (result.length < 3) return result;
  const target = Math.max(1, Math.round(result.length * share));
  let missing = target - result.filter(isCapitalized).length;
  if (missing <= 0) return result;
  const taken = new Set(result.map(lower));
  // walk from the second item with a stride, so capitals are spread out and the first item stays lowercase
  const stride = Math.max(2, Math.floor(result.length / target));
  for (let start = 1; start < stride && missing > 0; start++) {
    for (let i = start; i < result.length && missing > 0; i += stride) {
      const w = result[i];
      if (isCapitalized(w) || letterType(w.charAt(0)) === 'sign') continue;
      result[i] = capitalize(w);
      taken.add(lower(w));
      missing--;
    }
  }
  return result;
}

export function wordsForLetter(ch) {
  const list = WORD_BANK.filter((w) => hasLetter(w, ch)).sort((a, b) => a.length - b.length);
  return list.length ? withCapitals(list.slice(0, 6)) : ['мама'];
}


// Validates a custom word: Ukrainian letters (and an apostrophe) only, up to 10 letters.
// The first letter keeps its case (names: «Оля»), the rest is lowercase.
// A missing apostrophe is added where the spelling rule is unambiguous (мята → м’ята), see apostrophe.js.
export function normalizeTrainingWord(raw) {
  const cleaned = normalizeApostrophes(raw).replace(/[\s-]/g, '');
  if (!cleaned) return { ok: false, msg: 'Введи слово або склад.' };
  const typed = cleaned.charAt(0) + cleaned.slice(1).toLowerCase();
  const bad = [...typed].filter(c => c !== APOSTROPHE && !LETTER_SPECS[c.toUpperCase()]);
  if (bad.length) return { ok: false, msg: `Не можу написати «${bad.join('')}» — використовуй лише українські літери.` };
  if (misplacedApostrophe(typed)) return { ok: false, msg: 'Апостроф пишемо лише після приголосної перед я, ю, є, ї.' };
  if (typed.replaceAll(APOSTROPHE, '').length > 10) return { ok: false, msg: 'Слово задовге: до 10 букв, щоб воно вмістилося в рядок.' };
  if (typed.charAt(0) === 'Ь') return { ok: false, msg: 'Слово не може починатися з великого «Ь».' };
  const { word, added } = addApostrophes(typed);
  return { ok: true, word, apostropheAdded: added.length > 0 };
}

export function parseWordList(raw) {
  return String(raw || '').split(/[,;\n]+|\s+/).map(x => x.trim()).filter(Boolean);
}

/**
 * Syllables from the chosen letters: mostly consonant + vowel («на», «но»),
 * and about every third one the other way round, starting with the vowel («ан», «он»).
 */
// «м'я», «б'ю», «з'ї»: such pairs need an apostrophe — fine in words, but not offered as bare syllables
const needsApostrophe = (c, v) => v === 'ї' || ('бпвмфр'.includes(c) && 'яює'.includes(v)) || (c === 'й' && v !== 'о');

export function syllablesFor(letters) {
  const lows = letters.map(lower);
  const vow = lows.filter((c) => letterType(c) === 'vowel');
  const cons = lows.filter((c) => letterType(c) === 'consonant');
  const out = [];
  let pair = 0;
  cons.forEach((c) => vow.forEach((v) => {
    if (needsApostrophe(c, v)) return;
    out.push(c + v);
    // vowels like «я», «ю», «є», «ї» rarely start such syllables in copybooks — keep those consonant-first
    if (pair % 2 === 1 && !'яюєї'.includes(v)) out.push(v + c);
    pair++;
  }));
  return Array.from(new Set(out));
}

export const MAX_SUGGESTED = 8;
const MAX_SYLLABLES = 5;

// Words for a lesson from the chosen letters: syllables + words from the bank, ~20% with a capital
export function suggestWordsFor(letters, existing = []) {
  const lows = letters.map(lower);
  const taken = new Set(existing.map(lower));
  let found = WORD_BANK.filter((w) => [...lower(w)].every((c) => lows.includes(c)));
  if (found.length < 3) {
    found = found.concat(
      WORD_BANK.filter((w) => lows.some((c) => hasLetter(w, c)) && !found.includes(w))
        .sort((a, b) => a.length - b.length)
        .slice(0, 4),
    );
  }
  const syll = syllablesFor(letters).filter((s) => !taken.has(s));
  const syllSet = new Set(syll);
  // a bank word that equals a syllable («ма», «на») is listed once, as a syllable
  const words = found.filter((w) => !taken.has(lower(w)) && !syllSet.has(lower(w)));
  // leave room for words: syllables take at most MAX_SYLLABLES places (more if there are few words)
  const syllCount = Math.min(syll.length, Math.max(MAX_SYLLABLES, MAX_SUGGESTED - words.length));
  const picked = syll.slice(0, syllCount).concat(words).slice(0, MAX_SUGGESTED);
  return withCapitals(picked);
}
