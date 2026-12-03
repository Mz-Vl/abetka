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
 *  4. a labial right after one of these prefixes or з- (зв'язок, розв'язати, зм'якшити).
 * Cases that depend on meaning (пір'я but буря, з'явитися but зябра) are left as typed:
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

export const normalizeApostrophes = (s) => String(s || '').replace(APOSTROPHE_VARIANTS, APOSTROPHE);

const isLoanword = (lower) => LOANWORD_STEMS.some((stem) => lower.startsWith(stem));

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
      || (i === 0 && c === 'з' && Z_STEMS.some((stem) => lower.replace('з', 'з’').startsWith(stem)));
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
