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
export const NUMBER_DATIVE = ['нулю', 'одному', 'двом', 'трьом', 'чотирьом', 'п’ятьом', 'шістьом', 'сімом', 'вісьмом', 'дев’ятьом', 'десятьом'];

/** Objects for the rows: two different ones per task, so the pairs are easy to see. */
export const OBJECTS = ['🍎', '🍐', '🐟', '⭐', '🌸', '🐞', '🍓', '🎈', '🐥', '🍄'];

export const signOf = (a, b) => (a > b ? '>' : a < b ? '<' : '=');

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * A random pair within 0–10: about one in four is equal, the others differ.
 * Never the same pair twice in a row; two different objects for the rows.
 */
export function makeComparison(rnd = Math.random, prev = null) {
  const pick = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  let a, b;
  for (let tries = 0; tries < 20; tries++) {
    a = pick(0, LINE_MAX);
    if (rnd() < 0.25) b = a;
    else {
      b = pick(0, LINE_MAX - 1);
      if (b >= a) b += 1; // any number but a
    }
    if (!prev || prev.a !== a || prev.b !== b) break;
  }
  if (prev && prev.a === a && prev.b === b) b = b === LINE_MAX ? b - 1 : b + 1; // tiny chance left: a neighbour of b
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
  if (mistakes >= 2 && right !== '=') text += ' Знак відкривається до більшого числа.';
  return text;
}
