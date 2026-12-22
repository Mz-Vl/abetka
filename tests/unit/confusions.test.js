import { afterEach, describe, expect, it, vi } from 'vitest';
import { allPairs, SIMILAR_NOTICED_MAX, SIMILAR_PAIRS } from '../../js/data/similar.js';

async function fresh(saved) {
  const store = new Map();
  vi.stubGlobal('localStorage', { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) });
  if (saved) store.set('abetka-confusions-v1', JSON.stringify(saved));
  vi.resetModules();
  return { ...(await import('../../js/state/confusions.js')), store };
}

afterEach(() => vi.unstubAllGlobals());

describe('Letters mixed up in other exercises', () => {
  it('a pair is one whichever letter was asked: small, in the order of the alphabet; not two letters — none', async () => {
    const { confusionId } = await fresh();
    expect(confusionId('Н', 'И')).toBe('ин');
    expect(confusionId('и', 'н')).toBe('ин');
    expect(confusionId('Щ', 'ш')).toBe('шщ');
    expect(confusionId('М', 'м')).toBeNull();
    expect(confusionId('Н', 'N')).toBeNull();
    expect(confusionId('Н', undefined)).toBeNull();
  });

  it('counts by exercise; offered from MIN_CONFUSIONS, most first; kept; reset', async () => {
    let { Confusions, MIN_CONFUSIONS, store } = await fresh();
    Confusions.add('И', 'Н', 'script');
    expect(Confusions.often()).toEqual([]);
    Confusions.add('Н', 'И', 'write');
    Confusions.add('Б', 'Д', 'script');
    Confusions.add('Д', 'Б', 'script');
    Confusions.add('Б', 'Д', 'write');
    Confusions.add('Б', 'Б', 'write');      // not a pair
    Confusions.add('Б', 'Д', 'reading');    // not a source
    expect(MIN_CONFUSIONS).toBe(2);
    expect(Confusions.often()).toEqual([
      { id: 'бд', count: 3, script: 2, write: 1 },
      { id: 'ин', count: 2, script: 1, write: 1 },
    ]);
    ({ Confusions } = await fresh(JSON.parse(store.get('abetka-confusions-v1'))));
    expect(Confusions.often(3).map((e) => e.id)).toEqual(['бд']);
    Confusions.reset();
    expect(Confusions.stats()).toEqual({});
  });

  it('what was saved by hand or broken is skipped', async () => {
    const { Confusions } = await fresh({ pairs: { ни: { script: 5 }, ин: { script: 2, write: -1 }, абв: { script: 9 }, шщ: 'x' } });
    expect(Confusions.stats()).toEqual({ ин: { script: 2, write: 0 } });
  });
});

describe('«Схожі літери»: the pairs noticed elsewhere', () => {
  it('a built-in pair is marked; another one is added after the grown-up\'s, at most SIMILAR_NOTICED_MAX', () => {
    const list = allPairs(['вд'], ['ин', 'тш', 'вд', 'ам', 'ко', 'пр', 'св']);
    expect(list.find((p) => p.id === 'ин').noticed).toBe(true);
    expect(list.find((p) => p.id === 'бд').noticed).toBeUndefined();
    const extra = list.slice(SIMILAR_PAIRS.length);
    expect(extra.map((p) => p.id)).toEqual(['вд', 'тш', 'ам', 'ко', 'пр']);
    expect(extra.filter((p) => p.noticed && !p.own)).toHaveLength(SIMILAR_NOTICED_MAX);
    expect(list.find((p) => p.id === 'вд')).toMatchObject({ own: true, noticed: true });
    expect(list.find((p) => p.id === 'тш').letters).toEqual(['Т', 'Ш']);
  });

  it('a pair noticed in the other order is the same pair', () => {
    expect(allPairs([], ['ни']).filter((p) => p.noticed).map((p) => p.id)).toEqual(['ин']);
  });
});
