/**
 * Numbers for the number line («числовий промінь»): examples of addition and subtraction within 10 or 20,
 * the jumps that solve them and what is shown and said. Pure functions — easy to unit test.
 */
/** How many numbers the line shows at once (0–10): within 20 it shows a stretch of it, LINE_SPAN steps long. */
export const LINE_MAX = 10;
export const LINE_SPAN = 10;
/** The ranges a child can pick: within 10 and within 20. */
export const RANGES = [10, 20];
export const NUMBER_WORDS = [
  'нуль', 'один', 'два', 'три', 'чотири', 'п’ять', 'шість', 'сім', 'вісім', 'дев’ять', 'десять',
  'одинадцять', 'дванадцять', 'тринадцять', 'чотирнадцять', 'п’ятнадцять', 'шістнадцять', 'сімнадцять', 'вісімнадцять', 'дев’ятнадцять', 'двадцять',
];
// "how many jumps": один стрибок, два стрибки, п’ять стрибків
const JUMP_FORMS = ['стрибок', 'стрибки', 'стрибків'];

export function jumpsWord(n) {
  const mod10 = n % 10, mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return JUMP_FORMS[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return JUMP_FORMS[1];
  return JUMP_FORMS[2];
}

/** «один стрибок», «два стрибки», «п’ять стрибків» (count words agree with «стрибок», masculine). */
export function jumpsText(n) {
  return `${NUMBER_WORDS[n]} ${jumpsWord(n)}`;
}

export const OPS = { '+': { sign: '+', word: 'плюс', dir: 1 }, '-': { sign: '−', word: 'мінус', dir: -1 } };

/**
 * A random example; b is at least 1. kind: '+', '-' or 'mix'. prev: the previous example, never repeated.
 * max 10: a + b ≤ 10 or a − b with a ≤ 10.
 * max 20: the second ten — the sum (or the first number when subtracting) is 11–20, b at most 10,
 * so the whole example fits one stretch of the line; going over ten (8 + 5, 13 − 6) comes up often.
 */
export function makeExample(kind = 'mix', rnd = Math.random, prev = null, max = LINE_MAX) {
  const pick = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const twenty = max > LINE_MAX;
  for (let tries = 0; tries < 20; tries++) {
    const op = kind === 'mix' ? (rnd() < 0.5 ? '+' : '-') : kind;
    let a, b;
    if (!twenty) {
      if (op === '+') { a = pick(0, LINE_MAX - 1); b = pick(1, LINE_MAX - a); } else { a = pick(1, LINE_MAX); b = pick(1, a); }
    } else if (op === '+') {
      const sum = pick(LINE_MAX + 1, max);
      b = pick(Math.max(1, sum - (max - 1)), Math.min(LINE_SPAN, sum));
      a = sum - b;
    } else {
      a = pick(LINE_MAX + 1, max);
      b = pick(1, LINE_SPAN);
    }
    const ex = { a, b, op };
    if (!prev || prev.a !== a || prev.b !== b || prev.op !== op) return ex;
  }
  // tiny ranges can repeat by chance: shift to a neighbouring example
  if (twenty) return prev.op === '+' ? { a: prev.a === max - 1 ? prev.a - 1 : prev.a + 1, b: 1, op: '+' } : { a: prev.a === max ? max - 1 : prev.a + 1, b: 1, op: '-' };
  return prev.op === '+' ? { a: prev.a === 0 ? 1 : prev.a - 1, b: 1, op: '+' } : { a: Math.min(LINE_MAX, prev.a + 1), b: 1, op: '-' };
}

/** The biggest number in an example: 8 + 5 → 13, 13 − 6 → 13. */
export const exampleMax = (ex) => Math.max(ex.a, resultOf(ex));

/**
 * The first number of the stretch of the line shown for an example (LINE_SPAN steps long):
 * 0 within 10; otherwise the example sits in the middle of it, never before 0 or after 20.
 */
export function lineBase(ex, max = RANGES[RANGES.length - 1]) {
  const lo = Math.min(ex.a, resultOf(ex)), hi = Math.max(ex.a, resultOf(ex));
  if (hi <= LINE_MAX) return 0;
  const centred = Math.round((lo + hi - LINE_SPAN) / 2);
  return Math.min(Math.max(centred, 0, hi - LINE_SPAN), lo, max - LINE_SPAN);
}

export const resultOf = ({ a, b, op }) => a + OPS[op].dir * b;

/** Where the frog lands after each jump: 2 + 3 → [3, 4, 5]. */
export function jumpsFor(ex) {
  const dir = OPS[ex.op].dir;
  return Array.from({ length: ex.b }, (_, i) => ex.a + dir * (i + 1));
}

export const exampleText = (ex, withResult = false) =>
  `${ex.a} ${OPS[ex.op].sign} ${ex.b} = ${withResult ? resultOf(ex) : '?'}`;

/** The example in words: "Два плюс три". */
export const exampleWords = (ex) => `${capitalize(NUMBER_WORDS[ex.a])} ${OPS[ex.op].word} ${NUMBER_WORDS[ex.b]}`;

/** Said short — the child wants to tap on: "Два плюс три — п’ять!" */
export const resultSpeech = (ex) => `${exampleWords(ex)} — ${NUMBER_WORDS[resultOf(ex)]}!`;

/** What the frog does: "Жабка стоїть на числі 2 і робить три стрибки вправо." */
export function taskText(ex) {
  const where = OPS[ex.op].dir > 0 ? 'вправо' : 'вліво';
  return `Жабка стоїть на числі ${ex.a}. ${OPS[ex.op].dir > 0 ? 'Додаємо' : 'Віднімаємо'} ${ex.b} — це ${jumpsText(ex.b)} ${where}.`;
}

function capitalize(w) { return w.charAt(0).toUpperCase() + w.slice(1); }
