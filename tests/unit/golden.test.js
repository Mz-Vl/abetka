/**
 * Характеризаційний тест: геометрія всіх 33 літер (66 форм) і з'єднань у 49 словах
 * мусить збігатися з еталоном, знятим зі старої однофайлової версії (tests/golden/golden-hashes.json).
 * Якщо форму літери змінено свідомо — переконайтеся, що зміни правильні, і оновіть еталон.
 */
import { describe, expect, it, vi, afterEach } from 'vitest';
import golden from '../golden/golden-hashes.json' with { type: 'json' };
import { snapshotAbetka } from '../golden/snapshot.js';
import { hashSnapshot } from '../golden/hash.js';

const cache = {};
async function loadSnapshot(grid) {
  if (cache[grid]) return cache[grid];
  vi.resetModules();
  vi.stubGlobal('location', { hash: `#grid=${grid}` });
  const { ALPHABET_DATA } = await import('../../js/data/letters.js');
  const { WORD_BANK } = await import('../../js/data/words.js');
  const { buildWordItems, mergeContinuousStrokes } = await import('../../js/geometry/joins.js');
  cache[grid] = hashSnapshot(snapshotAbetka({ ALPHABET_DATA, WORD_BANK, buildWordItems, mergeContinuousStrokes }));
  return cache[grid];
}

afterEach(() => vi.unstubAllGlobals());

describe.each(['normal', 'notebook'])('еталон геометрії — сітка «%s»', (grid) => {
  it.each(Object.keys(golden[grid].letters))('літера %s не змінилася', async (ch) => {
    const snap = await loadSnapshot(grid);
    expect(snap.letters[ch]).toBe(golden[grid].letters[ch]);
  });

  it('усі слова з банку з’єднуються так само', async () => {
    const snap = await loadSnapshot(grid);
    const changed = Object.keys(golden[grid].words).filter((w) => snap.words[w] !== golden[grid].words[w]);
    expect(changed).toEqual([]);
  });
});
