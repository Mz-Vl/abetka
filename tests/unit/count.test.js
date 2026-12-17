import { describe, expect, it } from 'vitest';
import { COUNT_OBJECTS, COUNT_ROW, countHint, countQuestion, countRightSpeech, countRows, makeCount } from '../../js/data/count.js';

/** A fixed sequence of «random» numbers. */
const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };

describe('counting («Лічба»)', () => {
  it('within 10: 1–10; within 20: 11–20 (past ten); every number comes up', () => {
    const seen10 = new Set();
    const seen20 = new Set();
    for (let k = 0; k < 400; k++) {
      seen10.add(makeCount(Math.random, null, 10).n);
      seen20.add(makeCount(Math.random, null, 20).n);
    }
    expect([...seen10].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect([...seen20].sort((a, b) => a - b)).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  });

  it('never the same number nor the same object twice in a row', () => {
    const first = makeCount(seq(0.99, 0), null, 10);
    expect(first).toEqual({ n: 10, ...COUNT_OBJECTS[0] });
    // the same draw again: the number wraps to the lowest, the object moves on
    expect(makeCount(seq(0.99, 0), first, 10)).toEqual({ n: 1, ...COUNT_OBJECTS[1] });
    expect(makeCount(seq(0, 0), { n: 11, emoji: '🍐' }, 20).n).toBe(12);
  });

  it('objects stand in rows of five', () => {
    expect(COUNT_ROW).toBe(5);
    expect(countRows(1)).toEqual([1]);
    expect(countRows(5)).toEqual([5]);
    expect(countRows(7)).toEqual([5, 2]);
    expect(countRows(20)).toEqual([5, 5, 5, 5]);
  });

  it('the question names the objects; the right answer is said as a number', () => {
    expect(countQuestion({ many: 'яблук' })).toBe('Скільки яблук? Порахуй.');
    expect(COUNT_OBJECTS.every((o) => o.emoji && o.many)).toBe(true);
    expect(countRightSpeech({ n: 7 })).toBe('Правильно! Сім.');
    expect(countRightSpeech({ n: 11 })).toBe('Правильно! Одинадцять.');
  });

  it('a hint never tells the number: count again, then by rows (when there is more than a row)', () => {
    expect(countHint({ n: 8 }, 1)).toEqual({ text: 'Ні. Порахуй ще раз: торкайся кожного — порахований позначиться.', speech: 'Ні. Порахуй ще раз.' });
    expect(countHint({ n: 8 }, 2).speech).toBe('Ні. Рахуй рядками.');
    expect(countHint({ n: 4 }, 3).speech).toBe('Ні. Порахуй ще раз.');
    for (let n = 1; n <= 20; n++) {
      for (const m of [1, 2]) {
        const { text, speech } = countHint({ n }, m);
        // the only number a hint has is the row of five, and only when there is more than five
        const numbers = (text + speech).match(/\d+/g) || [];
        expect(numbers.every((x) => x === '5' && n > 5)).toBe(true);
      }
    }
  });
});
