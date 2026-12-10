import { LINE_MAX, NUMBER_WORDS } from './numbers.js';

/**
 * Comparing numbers 0–10 («Порівняння»): two numbers with a row of objects under each,
 * the child picks «>», «<» or «=». Pure helpers: the pairs, the sign, what is said and the hints.
 */
export const SIGNS = {
  '>': { sign: '>', label: 'більше', phrase: 'більше, ніж' },
  '<': { sign: '<', label: 'менше', phrase: 'менше, ніж' },
  '=': { sign: '=', label: 'дорівнює', phrase: 'дорівнює' },
};

/** «дорівнює трьом»: numbers in the dative case. */
export const NUMBER_DATIVE = [
  'нулю', 'одному', 'двом', 'трьом', 'чотирьом', 'п’ятьом', 'шістьом', 'сімом', 'вісьмом', 'дев’ятьом', 'десятьом',
  'одинадцятьом', 'дванадцятьом', 'тринадцятьом', 'чотирнадцятьом', 'п’ятнадцятьом', 'шістнадцятьом', 'сімнадцятьом',
  'вісімнадцятьом', 'дев’ятнадцятьом', 'двадцятьом',
];

/** Objects for the rows: two different ones per task, so the pairs are easy to see. */
export const OBJECTS = ['🍎', '🍐', '🐟', '⭐', '🌸', '🐞', '🍓', '🎈', '🐥', '🍄'];

export const signOf = (a, b) => (a > b ? '>' : a < b ? '<' : '=');

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * A random pair within 0–10 (or 0–20: then at least one number is past ten): about one in four is equal,
 * the others differ. Never the same pair twice in a row; two different objects for the rows.
 */
export function makeComparison(rnd = Math.random, prev = null, max = LINE_MAX) {
  const pick = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const low = max > LINE_MAX ? LINE_MAX + 1 : 0; // within 20: the bigger number is in the second ten
  let a, b;
  for (let tries = 0; tries < 40; tries++) {
    if (rnd() < 0.25) {
      a = pick(low, max);
      b = a;
    } else {
      a = pick(0, max);
      b = pick(0, max - 1);
      if (b >= a) b += 1; // any number but a
    }
    if (Math.max(a, b) >= low && (!prev || prev.a !== a || prev.b !== b)) break;
  }
  if (Math.max(a, b) < low) a = low; // tiny chance left: lift it into the second ten
  if (prev && prev.a === a && prev.b === b) b = b === max ? b - 1 : b + 1; // tiny chance left: a neighbour of b
  const i = pick(0, OBJECTS.length - 1);
  const j = (i + 1 + pick(0, OBJECTS.length - 2)) % OBJECTS.length;
  return { a, b, left: OBJECTS[i], right: OBJECTS[j] };
}

/** "7 ○ 3" while unsolved, "7 > 3" when solved. */
export const compareText = ({ a, b }, solved = false) => `${a} ${solved ? signOf(a, b) : '○'} ${b}`;

/** "Порівняй: сім і три." */
export const compareQuestion = ({ a, b }) => `Порівняй: ${NUMBER_WORDS[a]} і ${NUMBER_WORDS[b]}.`;

/** "Сім більше, ніж три." / "Три дорівнює трьом." */
export function compareSentence({ a, b }) {
  const s = signOf(a, b);
  return s === '=' ? `${cap(NUMBER_WORDS[a])} дорівнює ${NUMBER_DATIVE[b]}.` : `${cap(NUMBER_WORDS[a])} ${SIGNS[s].phrase} ${NUMBER_WORDS[b]}.`;
}

/** "7 більше, ніж 3." in digits, for the screen. */
export function compareSentenceDigits({ a, b }) {
  const s = signOf(a, b);
  return s === '=' ? `${a} дорівнює ${b}.` : `${a} ${SIGNS[s].phrase} ${b}.`;
}

/**
 * The hint after a wrong sign (mistakes: how many wrong answers so far, this one included).
 * First it asks to make pairs (the extra objects show where there are more);
 * from the second mistake on it also reminds which way the sign opens.
 */
/** What is said after a wrong sign: a few words; the screen keeps the whole hint. */
export function compareHintSpeech({ a, b }, picked, mistakes = 1) {
  const right = signOf(a, b);
  if (right === '=') return 'Ні. Їх порівну.';
  if (mistakes >= 2) {
    if (a > LINE_MAX && b > LINE_MAX) return `Ні. Порівняй ${NUMBER_WORDS[a - 10]} і ${NUMBER_WORDS[b - 10]}.`;
    return 'Ні. Знак — до більшого числа.';
  }
  return picked === '=' ? 'Ні, числа різні. Склади пари.' : 'Ні. Склади пари.';
}

export function compareHint({ a, b }, picked, mistakes = 1) {
  const right = signOf(a, b);
  let text;
  if (right === '=') {
    text = 'Ні. Кожен предмет має пару — їх порівну.';
  } else if (picked === '=') {
    text = `Ні, ${a} і ${b} — різні числа. Склади пари: зайві предмети там, де більше.`;
  } else {
    text = 'Ні. Склади пари: зайві предмети там, де більше.';
  }
  if (mistakes >= 2 && right !== '=') {
    // both past ten: the tens are equal, so what comes after them decides — said instead of the pairs, to stay short
    if (a > LINE_MAX && b > LINE_MAX) return `Ні. В обох числах є десяток — порівняй, що після нього: ${a - 10} і ${b - 10}.`;
    text += ' Знак відкривається до більшого числа.';
  }
  return text;
}
