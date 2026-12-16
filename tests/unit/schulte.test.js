import { beforeEach, describe, expect, it } from 'vitest';
import {
  SCHULTE_DEFAULT_SIZE, SCHULTE_KEYS, clockText, sayNumber, schulteKey, schulteKeyLabel, schulteLabel, schulteMode,
  schulteSequence, makeSchulte, schulteQuestion, schulteResult, schulteSize, secondsWord, timeSpeech, timeText,
} from '../../js/data/schulte.js';
import { MathProgress } from '../../js/state/math-progress.js';

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const sorted = (cells) => [...cells].sort((a, b) => a - b);
const inOrder = (cells) => cells.every((v, i) => v === i + 1);
const backwards = (cells) => cells.every((v, i) => v === cells.length - i);

describe('Schulte table: the tables', () => {
  it('3×3 holds 1–9 and 4×4 holds 1–16, each number once, never in order', () => {
    const rnd = seeded(7);
    for (const size of [3, 4]) {
      for (let i = 0; i < 300; i++) {
        const cells = makeSchulte(size, rnd);
        expect(sorted(cells)).toEqual(Array.from({ length: size * size }, (_, k) => k + 1));
        expect(inOrder(cells)).toBe(false);
        expect(backwards(cells)).toBe(false);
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
    expect(backwards(makeSchulte(3, one))).toBe(false);
    // a random that shuffles 1…9 into 9…1 every time (Fisher–Yates picks j = 0, 1, 2, 3, 4, 3, 2, 1)
    const picks = [0, 1, 2, 3, 4, 3, 2, 1];
    let k = 0;
    const toBackwards = () => { const i = 8 - (k % 8); const j = picks[k % 8]; k += 1; return (j + 0.5) / (i + 1); };
    const cells = makeSchulte(3, toBackwards);
    expect(k).toBeGreaterThan(8); // it was tried again
    expect(backwards(cells)).toBe(false);
    expect(inOrder(cells)).toBe(false);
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

describe('Schulte table: backwards, tens and hundreds', () => {
  it('the numbers to find: forwards, backwards, by tens and hundreds', () => {
    expect(schulteSequence({ size: 3 })).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(schulteSequence({ size: 3, order: 'down' })).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(schulteSequence({ size: 3, step: 10 })).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90]);
    const hundreds = schulteSequence({ size: 4, order: 'down', step: 100 });
    expect(hundreds).toHaveLength(16);
    expect(hundreds.slice(0, 3)).toEqual([1600, 1500, 1400]);
    expect(hundreds.at(-1)).toBe(100);
  });

  it('a mode that is not offered falls back: 4×4, forwards, ones', () => {
    expect(schulteMode({ size: 9, order: 'sideways', step: 5 })).toEqual({ size: 4, order: 'up', step: 1 });
    expect(schulteMode({ size: '3', order: 'down', step: '10' })).toEqual({ size: 3, order: 'down', step: 10 });
    expect(schulteMode()).toEqual({ size: 4, order: 'up', step: 1 });
  });

  it('every kind has its own record key; 1–9 and 1–16 keep the old ones', () => {
    expect(schulteKey({ size: 4 })).toBe('4');
    expect(schulteKey({ size: 3 })).toBe('3');
    expect(schulteKey({ size: 3, order: 'down' })).toBe('3-down');
    expect(schulteKey({ size: 4, step: 10 })).toBe('4-x10');
    expect(schulteKey({ size: 4, order: 'down', step: 100 })).toBe('4-down-x100');
    expect(SCHULTE_KEYS).toHaveLength(12);
    expect(new Set(SCHULTE_KEYS).size).toBe(12);
    expect(SCHULTE_KEYS.slice(0, 4)).toEqual(['3', '4', '3-down', '4-down']);
  });

  it('the labels: the first and the last number, also from a record key', () => {
    expect(schulteLabel({ size: 4 })).toBe('1–16');
    expect(schulteLabel({ size: 4, order: 'down' })).toBe('16–1');
    expect(schulteLabel({ size: 3, step: 10 })).toBe('10–90');
    expect(schulteLabel({ size: 4, order: 'down', step: 100 })).toBe('1600–100');
    expect(SCHULTE_KEYS.map(schulteKeyLabel)).toEqual([
      '1–9', '1–16', '9–1', '16–1', '10–90', '10–160', '90–10', '160–10', '100–900', '100–1600', '900–100', '1600–100',
    ]);
    expect(schulteKeyLabel('5-down')).toBeNull();
    expect(schulteKeyLabel('4-x7')).toBeNull();
  });

  it('the task backwards, by tens and hundreds: «від шістнадцяти до одного», «десятки», «сотні»', () => {
    expect(schulteQuestion({ size: 4, order: 'down' })).toEqual({
      text: 'Знайди числа від 16 до 1 у зворотному порядку. Почни з 16.',
      speech: 'Знайди числа від шістнадцяти до одного у зворотному порядку. Почни з шістнадцяти.',
    });
    expect(schulteQuestion({ size: 3, step: 10 })).toEqual({
      text: 'Знайди десятки від 10 до 90 по порядку. Почни з 10.',
      speech: 'Знайди десятки від десяти до дев’яноста по порядку. Почни з десяти.',
    });
    expect(schulteQuestion({ size: 4, order: 'down', step: 10 }).speech)
      .toBe('Знайди десятки від ста шістдесяти до десяти у зворотному порядку. Почни зі ста шістдесяти.');
    expect(schulteQuestion({ size: 3, step: 100 }).speech).toBe('Знайди сотні від ста до дев’ятисот по порядку. Почни зі ста.');
    expect(schulteQuestion({ size: 4, order: 'down', step: 100 }).speech)
      .toBe('Знайди сотні від тисячі шестисот до ста у зворотному порядку. Почни з тисячі шестисот.');
    // every kind is said without a gap
    for (const key of SCHULTE_KEYS) {
      const [size, down, step] = /^(\d)(-down)?(?:-x(\d+))?$/.exec(key).slice(1);
      expect(schulteQuestion({ size: Number(size), order: down ? 'down' : 'up', step: Number(step || 1) }).speech).not.toMatch(/undefined/);
    }
  });

  it('numbers aloud: words up to 20, digits after', () => {
    expect(sayNumber(7)).toBe('сім');
    expect(sayNumber(20)).toBe('двадцять');
    expect(sayNumber(30)).toBe('30');
    expect(sayNumber(1500)).toBe('1500');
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

  it('the kinds are kept apart', () => {
    MathProgress.finishSchulte('4', 30_000);
    MathProgress.finishSchulte('4-down', 40_000);
    expect(MathProgress.schulte('4')).toEqual({ done: 1, best: 30_000 });
    expect(MathProgress.schulte('4-down')).toEqual({ done: 1, best: 40_000 });
    expect(MathProgress.schulte('4-x10')).toEqual({ done: 0, best: 0 });
  });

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
