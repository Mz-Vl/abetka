/**
 * Apostrophe in Ukrainian words (Український правопис, § 7).
 *
 * The trainer draws the apostrophe as a short stroke at the top between two letters that are not
 * joined. Words typed without it get it added where the rule is unambiguous from the letters alone:
 *  1. after б, п, в, м, ф before я, ю, є, ї — when the labial starts the word or follows a vowel or р
 *     (м'ята, б'ю, п'ять, верб'я), but not after another consonant (свято, цвях, тьмяний);
 *     loanwords where the labial is soft (бюро, пюре…) are listed as exceptions;
 *  2. any consonant before ї (з'їв, під'їзд, пір'ї);
 *  3. after the prefixes від-, під-, над-, роз-, без- before я, ю, є (від'ємний, роз'яснити),
 *     and after з- before є, ю and in the stems з'яв-, з'ясув- (з'єднати, з'явитися);
 *  4. a labial right after one of these prefixes or з- (зв'язок, розв'язати, зм'якшити);
 *  5. after р at the end of a syllable before я, ю, є (пір'я, подвір'я, бур'ян, кур'єр). Letters alone
 *     do not tell it from a soft р (буря, моряк, звіря), so it is added for known stems only (R_STEMS).
 * Other cases that depend on meaning (з'явитися but зябра) are left as typed:
 * an apostrophe typed by hand is always kept.
 */
export const APOSTROPHE = '’';

// every way a user may type an apostrophe → one character
const APOSTROPHE_VARIANTS = /['ʼ`´‘’]/g;
const LABIALS = 'бпвмф';
const IOTATED = 'яюєї';
const VOWELS = 'аеєиіїоуюя';
const CONSONANTS = 'бвгґджзйклмнпрстфхцчшщ';
// soft labials in loanwords: no apostrophe
const LOANWORD_STEMS = ['бюро', 'бюджет', 'бюлетен', 'бюст', 'бювет', 'бюргер', 'пюре', 'пюпітр', 'мюзикл', 'мюслі', 'мюнхен', 'фюзеляж', 'фюрер', 'бязь', 'зюйд'];
const PREFIXES = ['від', 'під', 'над', 'роз', 'без'];
const Z_STEMS = ['з’яв', 'з’ясув'];
// «р» + apostrophe: the stems where р closes a syllable (the apostrophe is part of the stem)
const R_STEMS = [
  'пір’я', 'бур’ян', 'кур’єр', 'бар’єр', 'кар’єр', 'мар’ян', 'валер’ян', 'матір’ю',
];
// nouns in -гір’я, -вір’я, -зір’я (міжгір’я, подвір’я, повір’я, довір’я, сузір’я) — only with a noun ending,
// so verbs keep a soft р: вірю, вірять, повірю
const R_NOUN_ENDING = /(гір|вір|зір)’(я|ям|ях|ями)$/;
// soft р where the same letters appear without an apostrophe: звіря, звірята, звірячий
const R_EXCEPTIONS = ['звір'];

export const normalizeApostrophes = (s) => String(s || '').replace(APOSTROPHE_VARIANTS, APOSTROPHE);

const isLoanword = (lower) => LOANWORD_STEMS.some((stem) => lower.startsWith(stem));

const rNounEnding = (lower, i) => {
  const m = (lower.slice(0, i + 1) + APOSTROPHE + lower.slice(i + 1)).match(R_NOUN_ENDING);
  return Boolean(m) && m.index + 3 === i + 1;
};

/** True when the word with an apostrophe after position i contains one of the stems around that place. */
const stemWithApostrophe = (lower, i, stems) => {
  const withMark = lower.slice(0, i + 1) + APOSTROPHE + lower.slice(i + 1);
  return stems.some((stem) => {
    const at = i + 1 - stem.indexOf(APOSTROPHE);
    return at >= 0 && withMark.startsWith(stem, at);
  });
};

/** Returns the word with the apostrophes it needs; `added` lists where one was inserted. */
export function addApostrophes(word) {
  const chars = [...normalizeApostrophes(word)];
  const lower = chars.join('').toLowerCase();
  const out = [];
  const added = [];
  for (let i = 0; i < chars.length; i++) {
    const c = lower[i] ?? chars[i].toLowerCase();
    const next = chars[i + 1]?.toLowerCase();
    out.push(chars[i]);
    if (!next || !IOTATED.includes(next) || !CONSONANTS.includes(c)) continue;
    const before = i > 0 ? [...lower][i - 1] : '';
    const prefixEnd = (p) => lower.startsWith(p) && i === p.length - 1;
    const needs =
      next === 'ї'
      || (LABIALS.includes(c) && (!before || VOWELS.includes(before) || before === 'р') && !isLoanword(lower))
      // a labial right after a prefix: зв’язок, розв’язати, зм’якшити, відв’язати
      || (LABIALS.includes(c) && ['з', ...PREFIXES].some((p) => lower.startsWith(p) && i === p.length))
      || (next !== 'ї' && PREFIXES.some(prefixEnd) && lower.length > i + 2)
      || (i === 0 && c === 'з' && (next === 'є' || next === 'ю') && lower.length > 3 && !isLoanword(lower))
      || (i === 0 && c === 'з' && Z_STEMS.some((stem) => lower.replace('з', 'з’').startsWith(stem)))
      || (c === 'р' && !R_EXCEPTIONS.some((stem) => lower.startsWith(stem)) && (stemWithApostrophe(lower, i, R_STEMS) || rNounEnding(lower, i)));
    if (needs) {
      out.push(APOSTROPHE);
      added.push(i + 1);
    }
  }
  return { word: out.join(''), added };
}

/** An apostrophe is written only between a consonant and я, ю, є, ї. */
export function misplacedApostrophe(word) {
  const chars = [...word.toLowerCase()];
  // note: ''.includes check would be true for a missing neighbour, so test for a letter first
  const isIn = (set, c) => Boolean(c) && set.includes(c);
  return chars.some((ch, i) => ch === APOSTROPHE && !(isIn(CONSONANTS, chars[i - 1]) && isIn(IOTATED, chars[i + 1])));
}
