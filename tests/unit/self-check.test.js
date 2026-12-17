import { describe, expect, it } from 'vitest';
import { SELF_CHECK_EXERCISES, cleanSelfCheck, rateSelfCheck } from '../../js/data/self-check.js';
import { MIN_PRACTICE_FOR_TIP, parentStats } from '../../js/data/parent-stats.js';

describe('self-check: the child’s own answer after a reading round', () => {
  it('each answer counts once for its exercise', () => {
    let c = {};
    c = rateSelfCheck(c, 'ladder', 'easy');
    c = rateSelfCheck(c, 'ladder', 'easy');
    c = rateSelfCheck(c, 'dict', 'practice');
    expect(c).toEqual({ ladder: { easy: 2, practice: 0 }, dict: { easy: 0, practice: 1 } });
  });

  it('a changed answer in the same round moves the count; the same answer again changes nothing', () => {
    let c = rateSelfCheck({}, 'sw', 'easy');
    c = rateSelfCheck(c, 'sw', 'practice', 'easy');
    expect(c).toEqual({ sw: { easy: 0, practice: 1 } });
    expect(rateSelfCheck(c, 'sw', 'practice', 'practice')).toBe(c);
  });

  it('an unknown exercise or answer is ignored, and the counts are not changed in place', () => {
    const c = { blend: { easy: 1, practice: 0 } };
    expect(rateSelfCheck(c, 'nope', 'easy')).toBe(c);
    expect(rateSelfCheck(c, 'blend', 'meh')).toBe(c);
    rateSelfCheck(c, 'blend', 'easy');
    expect(c.blend.easy).toBe(1);
  });

  it('what was saved is cleaned: unknown keys, broken counts and empty entries go', () => {
    expect(cleanSelfCheck(null)).toEqual({});
    expect(cleanSelfCheck('x')).toEqual({});
    expect(cleanSelfCheck({ ladder: { easy: 2, practice: -1 }, pic: { easy: 1.5 }, nope: { easy: 3 }, sent: null }))
      .toEqual({ ladder: { easy: 2, practice: 0 } });
  });

  it('every reading exercise with a round end asks', () => {
    expect(SELF_CHECK_EXERCISES.map((e) => e.key)).toEqual(['blend', 'ladder', 'sw', 'pic', 'sent', 'dict']);
  });
});

describe('parent stats: the child’s own answers', () => {
  it('only the exercises answered, in their order; answers alone make the stats not empty', () => {
    const s = parentStats({ selfCheck: { dict: { easy: 1, practice: 0 }, ladder: { easy: 0, practice: 2 } } });
    expect(s.empty).toBe(false);
    expect(s.selfCheck).toEqual([
      { key: 'ladder', name: 'Драбинка', easy: 0, practice: 2 },
      { key: 'dict', name: 'Диктант', easy: 1, practice: 0 },
    ]);
  });

  it('a tip when the child says «Ще тренуюся» often and more than «Легко»', () => {
    const tip = (selfCheck) => parentStats({ selfCheck }).tips.find((t) => t.startsWith('Дитина каже'));
    const n = MIN_PRACTICE_FOR_TIP;
    expect(tip({ ladder: { easy: 0, practice: n } })).toBe('Дитина каже, що «Драбинка» поки дається важко («💪 Ще тренуюся»). Почитайте разом, не поспішаючи.');
    expect(tip({ ladder: { easy: 0, practice: n }, sent: { easy: 1, practice: n + 1 } }))
      .toBe('Дитина каже, що «Драбинка» і «Речення» поки даються важко («💪 Ще тренуюся»). Почитайте разом, не поспішаючи.');
    expect(tip({ ladder: { easy: 0, practice: n - 1 } })).toBeUndefined();
    expect(tip({ ladder: { easy: n, practice: n } })).toBeUndefined();
  });
});
