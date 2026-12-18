import { describe, it, expect } from 'vitest';
import { WR_MODEL_AFTER, makeTasks, shown, wrCase, wrFeedback, wrOrder, wrQuestion, wrRight, wrRoundDone, wrShow } from '../../js/data/write.js';
import { UKRAINIAN_ALPHABET_ORDER as ABC } from '../../js/data/alphabet.js';
import { parentStats } from '../../js/data/parent-stats.js';

const A = { letter: 'А', caseKey: 'upper' };
const b = { letter: 'Б', caseKey: 'lower' };
const REASONS = ['empty', 'mirror', 'other', 'unsure', 'missing', 'extra', 'small', 'big'];

describe('«Письмо» data', () => {
  it('cleans the modes', () => {
    expect([wrCase('lower'), wrCase('x'), wrOrder('mixed'), wrOrder(null), wrShow('ear'), wrShow('?')]).toEqual(['lower', 'upper', 'mixed', 'alpha', 'ear', 'see']);
  });

  it('makes a round: every letter once in a case, both cases by turns', () => {
    expect(makeTasks('upper', 'alpha').map((t) => t.letter)).toEqual(ABC);
    const both = makeTasks('both', 'alpha');
    expect(both).toHaveLength(66);
    expect(both.slice(0, 2)).toEqual([A, { letter: 'А', caseKey: 'lower' }]);
    let seed = 3;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const mixed = makeTasks('lower', 'mixed', rnd).map((t) => t.letter);
    expect([...mixed].sort()).toEqual([...ABC].sort());
    expect(mixed).not.toEqual(ABC);
  });

  it('says the task: the letter on the screen, its name aloud; by ear the screen does not tell it', () => {
    expect(shown(b)).toBe('б');
    expect(wrQuestion(A)).toEqual({ text: 'Напиши «А»', speech: 'Напиши велику букву А.' });
    expect(wrQuestion(b, { hidden: true }).text).toBe('Послухай і напиши маленьку літеру');
    expect(wrQuestion(b, { hidden: true }).speech).toBe(wrQuestion(b).speech);
    expect(wrQuestion({ letter: 'Ь', caseKey: 'lower' }, { hidden: true }).text).toBe('Послухай і напиши літеру');
    expect(wrRight(A).text).toBe('Так! Це «А» ⭐');
  });

  it('tells what is wrong, never how the letter goes; by ear never which letter it was', () => {
    for (const reason of REASONS) {
      const f = wrFeedback(reason, b, 1, { hidden: true });
      expect(f.text, reason).not.toMatch(/«б»|«Б»|бе/i);
      expect(f.model).toBe(false);
    }
    expect(wrFeedback('other', b).text).toBe('Не схоже на «б». Спробуй ще раз.');
    expect(wrFeedback('mirror', b).text).toBe('Літера дивиться в інший бік. Спробуй ще раз.');
    expect(wrFeedback('small', b).text).toBe('Напиши більшою — від лінії до лінії.');
  });

  it(`shows the model after ${WR_MODEL_AFTER} wrong tries, not for an empty sheet`, () => {
    expect(wrFeedback('other', A, WR_MODEL_AFTER - 1).model).toBe(false);
    expect(wrFeedback('other', A, WR_MODEL_AFTER)).toMatchObject({ model: true, text: 'Не схоже на «А». Спробуй ще раз. Подивись, як її пишуть.' });
    expect(wrFeedback('empty', A, 5).model).toBe(false);
  });

  it('ends a round', () => {
    expect(wrRoundDone(33, 33).text).toBe('Усі літери написано з першого разу! 🏆');
    expect(wrRoundDone(20, 33).text).toBe('Усі літери написано! З першого разу — 20 з 33 ⭐');
  });
});

describe('«Письмо» for the grown-up', () => {
  it('counts the letters written at the first try; lists the hard and the mirrored ones', () => {
    const s = parentStats({ write: { rounds: 1, letters: { А: { right: 3, wrong: 0, mirror: 0 }, Б: { right: 0, wrong: 3, mirror: 0 }, я: { right: 1, wrong: 2, mirror: 2 }, Q: { right: 9 } } } });
    expect(s.write).toMatchObject({ rounds: 1, written: 4, hard: ['Б', 'я'], mirrored: ['я'], tried: true });
    expect(s.empty).toBe(false);
    expect(s.tips.join(' ')).toContain('Літери я дитина пише дзеркально');
    expect(s.tips.join(' ')).toContain('важко написати: Б і я');
  });

  it('a try that went wrong is something done too', () => {
    expect(parentStats({ write: { letters: { А: { right: 0, wrong: 1 } } } }).empty).toBe(false);
    expect(parentStats({}).empty).toBe(true);
  });
});
