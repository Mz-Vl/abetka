import { describe, expect, it } from 'vitest';
import { ANSWERS, answersFor, goesOverTen, overTenTip, questionSpeech, questionText, rightAnswerSpeech, wrongAnswer, wrongAnswerHint, wrongAnswerSpeech } from '../../js/data/examples.js';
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
    // said short — the child wants to tap on; the screen asks in full
    expect(questionSpeech(ex(3, '+', 4))).toBe('Три плюс чотири?');
    expect(questionSpeech(ex(9, '-', 8))).toBe('Дев’ять мінус вісім?');
    expect(questionText(ex(9, '-', 8))).toBe('Скільки буде 9 − 8? Натисни відповідь.');
  });

  it('praises the right answer with the whole example', () => {
    expect(rightAnswerSpeech(ex(3, '+', 4))).toBe('Правильно! Сім!');
  });
});

describe('examples: the hint names the slip', () => {
  it('the other operation: added instead of subtracting and back', () => {
    expect(wrongAnswerHint(ex(7, '-', 2), 9)).toBe('Ні, не 9. Тут мінус — віднімаємо, число стає меншим.');
    expect(wrongAnswerHint(ex(5, '+', 3), 2)).toBe('Ні, не 2. Тут плюс — додаємо, число стає більшим.');
  });

  it('a miss by one is not named: «Майже» would give the answer away', () => {
    expect(wrongAnswerHint(ex(3, '+', 3), 5)).toBe('Ні, не 5. Спробуй ще раз.');
    expect(wrongAnswerHint(ex(3, '+', 3), 7)).toBe('Ні, не 7. Спробуй ще раз.');
    expect(wrongAnswerHint(ex(8, '-', 3), 4)).toBe('Ні, не 4. Спробуй ще раз.');
    expect(wrongAnswerSpeech(ex(3, '+', 3), 5, 1)).toBe('Ні, спробуй ще.');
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

describe('examples within 20', () => {
  const ex = (a, op, b) => ({ a, op, b });

  it('the pad within 20 has 0–20, and every example within 20 has its answer on it', () => {
    expect(answersFor(20)).toHaveLength(21);
    expect(answersFor(10)).toEqual(ANSWERS);
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 500; i++) expect(answersFor(20)).toContain(resultOf(makeExample('mix', rnd, null, 20)));
  });

  it('knows which examples go over ten', () => {
    expect(goesOverTen(ex(8, '+', 5))).toBe(true);
    expect(goesOverTen(ex(13, '-', 6))).toBe(true);
    expect(goesOverTen(ex(10, '+', 5))).toBe(false); // from ten: nothing to make up
    expect(goesOverTen(ex(12, '+', 5))).toBe(false);
    expect(goesOverTen(ex(15, '-', 5))).toBe(false); // lands on ten
    expect(goesOverTen(ex(3, '+', 4))).toBe(false);
  });

  it('shows the way over ten without giving the answer', () => {
    expect(overTenTip(ex(8, '+', 5))).toEqual({ text: 'Доповни до 10: 8 + 2 = 10, потім додай ще 3.' });
    expect(overTenTip(ex(13, '-', 6))).toEqual({ text: 'Спершу до 10: 13 − 3 = 10, потім відніми ще 3.' });
    expect(overTenTip(ex(12, '+', 5))).toBeNull();
  });

  it('the way over ten replaces the hint from the second mistake', () => {
    const first = wrongAnswer(ex(8, '+', 5), 12, 1);
    expect(first.text).toBe(wrongAnswerHint(ex(8, '+', 5), 12, 1));
    expect(first.text).toBe('Ні, не 12. Спробуй ще раз.');
    expect(first.speech).toBe('Ні, спробуй ще.');
    expect(wrongAnswer(ex(8, '+', 5), 3, 2)).toEqual({
      text: 'Ні, не 3. Доповни до 10: 8 + 2 = 10, потім додай ще 3.',
      speech: 'Ні. Тут плюс. Доповни до десяти.', // 3 is 8 − 5: subtracted instead
    });
    // not over ten: the usual hint with the number line
    expect(wrongAnswer(ex(12, '+', 5), 3, 2).text).toContain('Натисни «На промені»');
  });
});

describe('what is said is short: the child wants to tap on', () => {
  const ex = (a, op, b) => ({ a, op, b });
  const words = (s) => s.split(/\s+/).filter(Boolean).length;

  it('after a wrong answer: the slip in a few words, then where to look', () => {
    expect(wrongAnswerSpeech(ex(3, '+', 3), 0, 1)).toBe('Ні. Тут плюс.');
    expect(wrongAnswerSpeech(ex(7, '-', 4), 11, 1)).toBe('Ні. Тут мінус.');
    expect(wrongAnswerSpeech(ex(3, '+', 3), 2, 1)).toBe('Ні. Має бути більше.');
    expect(wrongAnswerSpeech(ex(9, '-', 3), 10, 1)).toBe('Ні. Має бути менше.');
    expect(wrongAnswerSpeech(ex(3, '+', 3), 9, 1)).toBe('Ні, спробуй ще.');
    expect(wrongAnswerSpeech(ex(3, '+', 3), 5, 2)).toBe('Ні, спробуй ще. Подивись на промені.');
    expect(wrongAnswerSpeech(ex(13, '-', 6), 9, 2)).toBe('Ні, спробуй ще. Доповни до десяти.');
  });

  it('nothing said in the maths is longer than eight words', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 300; i++) {
      const e = makeExample('mix', rnd, null, i % 2 ? 20 : 10);
      expect(words(questionSpeech(e))).toBeLessThanOrEqual(8);
      expect(words(rightAnswerSpeech(e))).toBeLessThanOrEqual(8);
      for (const n of answersFor(20)) for (const m of [1, 2]) expect(words(wrongAnswer(e, n, m).speech)).toBeLessThanOrEqual(8);
    }
  });
});
