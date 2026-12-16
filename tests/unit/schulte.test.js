import { beforeEach, describe, expect, it } from 'vitest';
import {
  SCHULTE_DEFAULT_SIZE, clockText, makeSchulte, schulteQuestion, schulteResult, schulteSize, secondsWord, timeSpeech, timeText,
} from '../../js/data/schulte.js';
import { MathProgress } from '../../js/state/math-progress.js';

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const sorted = (cells) => [...cells].sort((a, b) => a - b);
const inOrder = (cells) => cells.every((v, i) => v === i + 1);

describe('Schulte table: the tables', () => {
  it('3×3 holds 1–9 and 4×4 holds 1–16, each number once, never in order', () => {
    const rnd = seeded(7);
    for (const size of [3, 4]) {
      for (let i = 0; i < 300; i++) {
        const cells = makeSchulte(size, rnd);
        expect(sorted(cells)).toEqual(Array.from({ length: size * size }, (_, k) => k + 1));
        expect(inOrder(cells)).toBe(false);
      }
    }
  });

  it('a size that is not offered falls back to 4×4', () => {
    expect(SCHULTE_DEFAULT_SIZE).toBe(4);
    expect(schulteSize('3')).toBe(3);
    expect(schulteSize(5)).toBe(4);
    expect(schulteSize(undefined)).toBe(4);
    expect(makeSchulte(7, seeded(3))).toHaveLength(16);
  });

  it('every number gets to every cell (the shuffle is fair enough)', () => {
    const rnd = seeded(5);
    const seen = Array.from({ length: 9 }, () => new Set());
    for (let i = 0; i < 400; i++) makeSchulte(3, rnd).forEach((n, cell) => seen[cell].add(n));
    seen.forEach((numbers) => expect(numbers.size).toBe(9));
  });

  it('never the same table twice in a row, even with a broken random', () => {
    const zero = () => 0;
    const first = makeSchulte(4, zero);
    const second = makeSchulte(4, zero, first);
    expect(second).not.toEqual(first);
    expect(inOrder(second)).toBe(false);
    expect(sorted(second)).toEqual(sorted(first));
    // the random that would give the numbers in order: still not in order
    const one = () => 0.999999;
    expect(inOrder(makeSchulte(3, one))).toBe(false);
  });
});

describe('Schulte table: the task', () => {
  it('digits on the screen, words aloud: «до дев’яти», «до шістнадцяти»', () => {
    expect(schulteQuestion(3)).toEqual({
      text: 'Знайди числа від 1 до 9 по порядку. Почни з 1.',
      speech: 'Знайди числа від одного до дев’яти по порядку. Почни з одного.',
    });
    expect(schulteQuestion(4).speech).toBe('Знайди числа від одного до шістнадцяти по порядку. Почни з одного.');
    expect(schulteQuestion(4).text).toBe('Знайди числа від 1 до 16 по порядку. Почни з 1.');
  });
});

describe('Schulte table: the time', () => {
  it('«секунда / секунди / секунд»', () => {
    const forms = [1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111].map((n) => `${n} ${secondsWord(n)}`);
    expect(forms).toEqual([
      '1 секунда', '2 секунди', '4 секунди', '5 секунд', '11 секунд', '12 секунд', '14 секунд',
      '21 секунда', '22 секунди', '25 секунд', '101 секунда', '111 секунд',
    ]);
  });

  it('the result on the screen and aloud: whole seconds, at least one; minutes from 60', () => {
    expect(timeText(400)).toBe('1 с');
    expect(timeText(25_400)).toBe('25 с');
    expect(timeText(59_400)).toBe('59 с');
    expect(timeText(65_000)).toBe('1 хв 05 с');
    expect(timeSpeech(25_000)).toBe('25 секунд');
    expect(timeSpeech(22_000)).toBe('22 секунди');
    expect(timeSpeech(61_000)).toBe('1 хвилина 1 секунда');
    expect(timeSpeech(120_000)).toBe('2 хвилини');
    expect(timeSpeech(300_000)).toBe('5 хвилин');
  });

  it('the running clock counts whole seconds from zero', () => {
    expect(clockText(0)).toBe('0 с');
    expect(clockText(999)).toBe('0 с');
    expect(clockText(12_300)).toBe('12 с');
    expect(clockText(61_000)).toBe('1 хв 01 с');
    expect(clockText(-5)).toBe('0 с');
  });

  it('the first time, a new record, not a record (the same seconds are no record)', () => {
    expect(schulteResult(25_000, 0)).toEqual({ text: 'Готово! Твій час: 25 с ⭐', speech: 'Готово! Твій час: 25 секунд.', record: true });
    expect(schulteResult(20_000, 25_000)).toEqual({ text: 'Новий рекорд: 20 с! 🏆', speech: 'Новий рекорд! 20 секунд.', record: true });
    expect(schulteResult(30_000, 25_000)).toEqual({
      text: 'Готово! Твій час: 30 с. Рекорд: 25 с ⭐', speech: 'Готово! Твій час: 30 секунд.', record: false,
    });
    expect(schulteResult(25_300, 24_800).record).toBe(false);
  });
});

describe('Schulte table: progress', () => {
  beforeEach(() => MathProgress.reset());

  it('counts the tables of each size and keeps the best time', () => {
    expect(MathProgress.schulte(4)).toEqual({ done: 0, best: 0 });
    MathProgress.finishSchulte(4, 30_000);
    MathProgress.finishSchulte(4, 20_000);
    MathProgress.finishSchulte(4, 25_000);
    MathProgress.finishSchulte(3, 9_000.6);
    expect(MathProgress.schulte(4)).toEqual({ done: 3, best: 20_000 });
    expect(MathProgress.schulte(3)).toEqual({ done: 1, best: 9_001 });
    MathProgress.reset();
    expect(MathProgress.schulte(3)).toEqual({ done: 0, best: 0 });
  });
});
