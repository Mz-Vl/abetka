import { LINE_MAX, NUMBER_WORDS, OPS, exampleWords, resultOf } from './numbers.js';

/**
 * Examples within 10 or 20 («Приклади»): the child picks the answer on a pad 0–10 (or 0–20).
 * Pure helpers for the questions and for the hints after a wrong answer.
 */
export const answersFor = (max = LINE_MAX) => Array.from({ length: max + 1 }, (_, n) => n);
export const ANSWERS = answersFor(LINE_MAX);

/** An example that goes over ten: 8 + 5 (8 → 13), 13 − 6 (13 → 7). */
export function goesOverTen({ a, b, op }) {
  const r = resultOf({ a, b, op });
  return op === '+' ? a < 10 && r > 10 : a > 10 && r < 10;
}

/**
 * The way over ten, step by step, without the answer, for the screen: «Доповни до 10: 8 + 2 = 10, потім додай ще 3.»
 * null when the example does not go over ten. (Said short: «Доповни до десяти.»)
 */
export function overTenTip(ex) {
  if (!goesOverTen(ex)) return null;
  if (ex.op === '+') {
    const k = 10 - ex.a;
    return { text: `Доповни до 10: ${ex.a} + ${k} = 10, потім додай ще ${ex.b - k}.` };
  }
  const k = ex.a - 10;
  return { text: `Спершу до 10: ${ex.a} − ${k} = 10, потім відніми ще ${ex.b - k}.` };
}

/**
 * What is said is short — the child wants to tap on; the screen keeps the details.
 * "Три плюс чотири?"
 */
export const questionSpeech = (ex) => `${exampleWords(ex)}?`;

/** "Скільки буде 3 + 4? Натисни відповідь." */
export const questionText = (ex) => `Скільки буде ${ex.a} ${OPS[ex.op].sign} ${ex.b}? Натисни відповідь.`;

/**
 * The hint after a wrong answer `n` (mistakes: how many wrong answers so far, this one included).
 * It names the usual slip when it can see it: the other operation, or a miss by one.
 */
export function wrongAnswerHint(ex, n, mistakes = 1) {
  const right = resultOf(ex);
  const otherWay = ex.op === '+' ? ex.a - ex.b : ex.a + ex.b;
  let why;
  if (n === otherWay && n !== right) {
    why = ex.op === '+' ? 'Тут плюс — додаємо, число стає більшим.' : 'Тут мінус — віднімаємо, число стає меншим.';
  } else if (Math.abs(n - right) === 1) {
    why = 'Майже! Перелічи ще раз.';
  } else if (ex.op === '+' ? n <= ex.a : n >= ex.a) {
    why = ex.op === '+' ? `Коли додаємо, виходить більше, ніж ${ex.a}.` : `Коли віднімаємо, виходить менше, ніж ${ex.a}.`;
  } else {
    why = 'Спробуй ще раз.';
  }
  const tip = mistakes >= 2 ? ' Натисни «На промені» — жабка порахує.' : '';
  return `Ні, не ${n}. ${why}${tip}`;
}

/**
 * What is shown and said after a wrong answer: the hint above; for an example that goes over ten, from the second
 * mistake on — the way over ten instead («Доповни до 10: 8 + 2 = 10, потім додай ще 3.»).
 */
export function wrongAnswer(ex, n, mistakes = 1) {
  const tip = mistakes >= 2 ? overTenTip(ex) : null;
  const text = tip ? `Ні, не ${n}. ${tip.text}` : wrongAnswerHint(ex, n, mistakes);
  return { text, speech: wrongAnswerSpeech(ex, n, mistakes) };
}

/** What is said after a wrong answer: a few words — the slip, then from the second mistake where to look. */
export function wrongAnswerSpeech(ex, n, mistakes = 1) {
  const right = resultOf(ex);
  const otherWay = ex.op === '+' ? ex.a - ex.b : ex.a + ex.b;
  let why;
  if (n === otherWay && n !== right) why = ex.op === '+' ? 'Ні. Тут плюс.' : 'Ні. Тут мінус.';
  else if (Math.abs(n - right) === 1) why = 'Майже!';
  else if (ex.op === '+' ? n <= ex.a : n >= ex.a) why = ex.op === '+' ? 'Ні. Має бути більше.' : 'Ні. Має бути менше.';
  else why = 'Ні, спробуй ще.';
  if (mistakes < 2) return why;
  return `${why} ${overTenTip(ex) ? 'Доповни до десяти.' : 'Подивись на промені.'}`;
}

/** Praise after the right answer, short: "Правильно! Сім!" */
export const rightAnswerSpeech = (ex) => `Правильно! ${NUMBER_WORDS[resultOf(ex)].replace(/^./, (c) => c.toUpperCase())}!`;
