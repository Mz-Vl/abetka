import { describe, expect, it } from 'vitest';
import { ANSWERS, questionSpeech, questionText, rightAnswerSpeech, wrongAnswerHint } from '../../js/data/examples.js';
import { makeExample, resultOf } from '../../js/data/numbers.js';
import { MathProgress } from '../../js/state/math-progress.js';

const ex = (a, op, b) => ({ a, op, b });

describe('examples: the answer pad covers every answer', () => {
  it('has 0–10, and every example within 10 has its answer on it', () => {
    expect(ANSWERS).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 500; i++) expect(ANSWERS).toContain(resultOf(makeExample('mix', rnd)));
  });
});

describe('examples: what the child hears and reads', () => {
  it('asks the question in words and in digits', () => {
    expect(questionSpeech(ex(3, '+', 4))).toBe('Скільки буде три плюс чотири?');
    expect(questionSpeech(ex(9, '-', 8))).toBe('Скільки буде дев’ять мінус вісім?');
    expect(questionText(ex(9, '-', 8))).toBe('Скільки буде 9 − 8? Натисни відповідь.');
  });

  it('praises the right answer with the whole example', () => {
    expect(rightAnswerSpeech(ex(3, '+', 4))).toBe('Правильно! Три плюс чотири — буде сім!');
  });
});

describe('examples: the hint names the slip', () => {
  it('the other operation: added instead of subtracting and back', () => {
    expect(wrongAnswerHint(ex(7, '-', 2), 9)).toBe('Ні, не 9. Тут мінус — віднімаємо, число стає меншим.');
    expect(wrongAnswerHint(ex(5, '+', 3), 2)).toBe('Ні, не 2. Тут плюс — додаємо, число стає більшим.');
  });

  it('a miss by one: count again', () => {
    expect(wrongAnswerHint(ex(3, '+', 3), 5)).toBe('Ні, не 5. Майже! Перелічи ще раз.');
    expect(wrongAnswerHint(ex(8, '-', 3), 6)).toBe('Ні, не 6. Майже! Перелічи ще раз.');
  });

  it('the wrong side of the first number: adding makes more, subtracting makes less', () => {
    expect(wrongAnswerHint(ex(4, '+', 5), 4)).toBe('Ні, не 4. Коли додаємо, виходить більше, ніж 4.');
    expect(wrongAnswerHint(ex(4, '-', 3), 6)).toBe('Ні, не 6. Коли віднімаємо, виходить менше, ніж 4.');
  });

  it('anything else: try again', () => {
    expect(wrongAnswerHint(ex(2, '+', 3), 9)).toBe('Ні, не 9. Спробуй ще раз.');
  });

  it('from the second mistake on, points to the number line', () => {
    expect(wrongAnswerHint(ex(2, '+', 3), 9, 2)).toBe('Ні, не 9. Спробуй ще раз. Натисни «На промені» — жабка порахує.');
    expect(wrongAnswerHint(ex(2, '+', 3), 9, 1)).not.toContain('промені');
  });
});

describe('maths progress: examples', () => {
  it('counts solved examples, the ones without a mistake and the best run; reset clears them', () => {
    MathProgress.reset();
    expect(MathProgress.examples()).toEqual({ solved: 0, firstTry: 0, best: 0 });
    MathProgress.solveExample(true, 1);
    MathProgress.solveExample(true, 2);
    MathProgress.solveExample(false, 0);
    expect(MathProgress.examples()).toEqual({ solved: 3, firstTry: 2, best: 2 });
    MathProgress.reset();
    expect(MathProgress.examples()).toEqual({ solved: 0, firstTry: 0, best: 0 });
  });
});
