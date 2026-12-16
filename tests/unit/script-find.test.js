import { beforeEach, describe, expect, it } from 'vitest';
import { UKRAINIAN_ALPHABET_ORDER as ABC } from '../../js/data/alphabet.js';
import { ALPHABET_DATA } from '../../js/data/letters.js';
import {
  SF_AGAIN_AFTER, askAgain, makeQueue, sfCase, sfOrder, sfQuestion, sfRight, sfRoundDone, sfWrong, shownTarget, shuffled,
  tableOrder, trickyLetters,
} from '../../js/data/script-find.js';
import { ScriptProgress } from '../../js/state/script-progress.js';

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const sorted = (list) => [...list].sort();

describe('find a script letter: the table', () => {
  it('in alphabet order: all 33 letters from А to Я', () => {
    expect(tableOrder('alpha')).toEqual(ABC);
    expect(ABC).toHaveLength(33);
  });

  it('shuffled: every letter once, never in alphabet order, never the layout before', () => {
    const rnd = seeded(3);
    let prev = null;
    for (let i = 0; i < 300; i++) {
      const list = tableOrder('mixed', rnd, prev);
      expect(sorted(list)).toEqual(sorted(ABC));
      expect(list).not.toEqual(ABC);
      expect(list).not.toEqual(prev);
      prev = list;
    }
  });

  it('a random that keeps the order still gives a new layout', () => {
    const keep = () => 0.999999; // Fisher–Yates swaps every letter with itself
    expect(shuffled(ABC, keep)).toEqual(ABC);
    const list = tableOrder('mixed', keep);
    expect(list).not.toEqual(ABC);
    expect(sorted(list)).toEqual(sorted(ABC));
    // a random that gives the same layout every time: the next press still changes it
    const zero = () => 0;
    const first = tableOrder('mixed', zero);
    expect(first).not.toEqual(ABC);
    const second = tableOrder('mixed', zero, first);
    expect(second).not.toEqual(first);
    expect(sorted(second)).toEqual(sorted(ABC));
  });

  it('modes that are not offered fall back to pairs and alphabet order', () => {
    expect(sfCase('upper')).toBe('upper');
    expect(sfCase('both')).toBe('both');
    expect(sfCase('big')).toBe('both');
    expect(sfOrder('mixed')).toBe('mixed');
    expect(sfOrder(undefined)).toBe('alpha');
  });

  it('every letter has a script and a printed form of the same strokes (the change from one to the other)', () => {
    for (const l of ABC) {
      for (const c of ['uppercase', 'lowercase']) {
        const { printStrokes, scriptStrokes } = ALPHABET_DATA[l][c];
        expect(scriptStrokes.length, `${l} ${c}`).toBe(printStrokes.length);
        expect(scriptStrokes.length, `${l} ${c}`).toBeGreaterThan(0);
        scriptStrokes.forEach((st, i) => expect(st.points.length).toBe(printStrokes[i].points.length));
      }
    }
  });
});

describe('find a script letter: the questions', () => {
  it('a round asks every letter once, shuffled; it does not start with the letter asked last', () => {
    const rnd = seeded(9);
    const firsts = new Set();
    for (let i = 0; i < 200; i++) {
      const q = makeQueue(rnd, 'А');
      expect(sorted(q)).toEqual(sorted(ABC));
      expect(q[0]).not.toBe('А');
      firsts.add(q[0]);
    }
    expect(firsts.size).toBeGreaterThan(20);
    // even when the shuffle puts it first
    expect(makeQueue(() => 0.999999, 'А')[0]).not.toBe('А');
  });

  it('a missed letter comes back a few questions later, once', () => {
    expect(SF_AGAIN_AFTER).toBe(3);
    expect(askAgain(['Б', 'В', 'Г', 'Д'], 'Н')).toEqual(['Б', 'В', 'Н', 'Г', 'Д']);
    expect(askAgain(['Б'], 'Н')).toEqual(['Б', 'Н']);
    expect(askAgain([], 'Н')).toEqual(['Н']);
    expect(askAgain(['Б', 'Н', 'В'], 'Н')).toEqual(['Б', 'Н', 'В']);
    const q = ['Б', 'В'];
    askAgain(q, 'Н');
    expect(q).toEqual(['Б', 'В']); // the queue is not changed in place
  });

  it('the printed letter to find: a pair, a capital or a small one', () => {
    expect(shownTarget('Н', 'both')).toBe('Нн');
    expect(shownTarget('Н', 'upper')).toBe('Н');
    expect(shownTarget('Н', 'lower')).toBe('н');
    expect(shownTarget('Ї', 'lower')).toBe('ї');
  });

  it('asked aloud by the letter name; «велику» / «маленьку» when only one kind is shown', () => {
    expect(sfQuestion('Н', 'both')).toEqual({ text: 'Знайди писану «Нн»', speech: 'Знайди букву Ен.' });
    expect(sfQuestion('Н', 'upper')).toEqual({ text: 'Знайди писану «Н»', speech: 'Знайди велику букву Ен.' });
    expect(sfQuestion('П', 'lower')).toEqual({ text: 'Знайди писану «п»', speech: 'Знайди маленьку букву Пе.' });
    // the soft sign is not a «буква» and has no capital in writing
    expect(sfQuestion('Ь', 'upper').speech).toBe('Знайди знак м’якшення.');
    expect(sfQuestion('Ь', 'lower').speech).toBe('Знайди знак м’якшення.');
  });

  it('a right tap, a wrong tap and the end of a round', () => {
    expect(sfRight('Н', 'both')).toEqual({ text: 'Так! Це «Нн» ⭐', speech: 'Так! Це буква Ен.' });
    expect(sfWrong('П', 'Н', 'lower')).toEqual({ text: 'Це «п». Шукай «н».', speech: 'Це буква Пе. Шукай букву Ен.' });
    expect(sfWrong('Ь', 'Р', 'upper').speech).toBe('Це знак м’якшення. Шукай букву Ер.');
    expect(sfRoundDone(33, 33)).toEqual({ text: 'Усі 33 літери знайдено з першого разу! 🏆', speech: 'Молодець! Усі літери з першого разу!' });
    expect(sfRoundDone(30, 33)).toEqual({ text: 'Усі 33 літери знайдено! З першого разу — 30 ⭐', speech: 'Молодець! Усі літери знайдено.' });
  });
});

describe('find a script letter: progress', () => {
  beforeEach(() => ScriptProgress.reset());

  it('the letters mixed up most: mistakes first, then fewer right answers, then alphabet order', () => {
    const stats = {
      П: { right: 1, wrong: 3 }, Т: { right: 0, wrong: 3 }, Ш: { right: 5, wrong: 1 }, И: { right: 5, wrong: 1 },
      А: { right: 9, wrong: 0 }, X: { right: 0, wrong: 9 },
    };
    // Т before П: fewer right answers; И before Ш: the same numbers, alphabet order
    expect(trickyLetters(stats)).toEqual(['Т', 'П', 'И']);
    expect(trickyLetters(stats, 5)).toEqual(['Т', 'П', 'И', 'Ш']);
    expect(trickyLetters({})).toEqual([]);
    expect(trickyLetters(null)).toEqual([]);
  });

  it('counts the letters found at the first try, the missed ones and the rounds', () => {
    ScriptProgress.right('Н');
    ScriptProgress.right('Н');
    ScriptProgress.missed('П');
    ScriptProgress.right('П');
    ScriptProgress.roundDone();
    expect(ScriptProgress.letter('Н')).toEqual({ right: 2, wrong: 0 });
    expect(ScriptProgress.letter('П')).toEqual({ right: 1, wrong: 1 });
    expect(ScriptProgress.letter('Я')).toEqual({ right: 0, wrong: 0 });
    expect(ScriptProgress.found()).toBe(3);
    expect(ScriptProgress.rounds()).toBe(1);
    expect(trickyLetters(ScriptProgress.stats())).toEqual(['П']);
    const copy = ScriptProgress.stats();
    copy.Н.right = 99;
    expect(ScriptProgress.letter('Н').right).toBe(2); // a copy, not the store
    ScriptProgress.reset();
    expect(ScriptProgress.found()).toBe(0);
    expect(ScriptProgress.rounds()).toBe(0);
  });
});
