import { NUMBER_WORDS, OPS, resultOf } from './numbers.js';

/**
 * Examples within 10 («Приклади»): the child picks the answer on a pad 0–10.
 * Pure helpers for the questions and for the hints after a wrong answer.
 */
export const ANSWERS = Array.from({ length: 11 }, (_, n) => n);

/** "Скільки буде три плюс чотири?" */
export const questionSpeech = (ex) => `Скільки буде ${NUMBER_WORDS[ex.a]} ${OPS[ex.op].word} ${NUMBER_WORDS[ex.b]}?`;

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

/** Praise after the right answer: "Правильно! Три плюс чотири — буде сім!" */
export const rightAnswerSpeech = (ex) =>
  `Правильно! ${NUMBER_WORDS[ex.a].replace(/^./, (c) => c.toUpperCase())} ${OPS[ex.op].word} ${NUMBER_WORDS[ex.b]} — буде ${NUMBER_WORDS[resultOf(ex)]}!`;
