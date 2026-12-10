/**
 * Numbers 0–10 for the number line («числовий промінь»): examples of addition and subtraction
 * within 10, the jumps that solve them and what is shown and said. Pure functions — easy to unit test.
 */
export const LINE_MAX = 10;
export const NUMBER_WORDS = ['нуль', 'один', 'два', 'три', 'чотири', 'п’ять', 'шість', 'сім', 'вісім', 'дев’ять', 'десять'];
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
 * A random example within 10: a + b (sum ≤ 10) or a − b (a ≤ 10); b is at least 1.
 * kind: '+', '-' or 'mix'. prev: the previous example, which is never repeated.
 */
export function makeExample(kind = 'mix', rnd = Math.random, prev = null) {
  const pick = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  for (let tries = 0; tries < 20; tries++) {
    const op = kind === 'mix' ? (rnd() < 0.5 ? '+' : '-') : kind;
    let a, b;
    if (op === '+') { a = pick(0, LINE_MAX - 1); b = pick(1, LINE_MAX - a); } else { a = pick(1, LINE_MAX); b = pick(1, a); }
    const ex = { a, b, op };
    if (!prev || prev.a !== a || prev.b !== b || prev.op !== op) return ex;
  }
  // tiny ranges can repeat by chance: shift to a neighbouring example
  return prev.op === '+' ? { a: prev.a === 0 ? 1 : prev.a - 1, b: 1, op: '+' } : { a: Math.min(LINE_MAX, prev.a + 1), b: 1, op: '-' };
}

export const resultOf = ({ a, b, op }) => a + OPS[op].dir * b;

/** Where the frog lands after each jump: 2 + 3 → [3, 4, 5]. */
export function jumpsFor(ex) {
  const dir = OPS[ex.op].dir;
  return Array.from({ length: ex.b }, (_, i) => ex.a + dir * (i + 1));
}

export const exampleText = (ex, withResult = false) =>
  `${ex.a} ${OPS[ex.op].sign} ${ex.b} = ${withResult ? resultOf(ex) : '?'}`;

/** "Два плюс три — буде п’ять." */
export const resultSpeech = (ex) =>
  `${capitalize(NUMBER_WORDS[ex.a])} ${OPS[ex.op].word} ${NUMBER_WORDS[ex.b]} — буде ${NUMBER_WORDS[resultOf(ex)]}!`;

/** What the frog does: "Жабка стоїть на числі 2 і робить три стрибки вправо." */
export function taskText(ex) {
  const where = OPS[ex.op].dir > 0 ? 'вправо' : 'вліво';
  return `Жабка стоїть на числі ${ex.a}. ${OPS[ex.op].dir > 0 ? 'Додаємо' : 'Віднімаємо'} ${ex.b} — це ${jumpsText(ex.b)} ${where}.`;
}

function capitalize(w) { return w.charAt(0).toUpperCase() + w.slice(1); }
