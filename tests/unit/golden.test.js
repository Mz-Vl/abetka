/**
 * Characterization test: the geometry of all 33 letters (66 forms) and of the joins in 49 words
 * must match the baseline captured from the old single-file version (tests/golden/golden-hashes.json).
 * If a letter shape is changed on purpose, verify the change and re-capture the baseline.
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

describe.each(['normal', 'notebook'])('geometry baseline — "%s" grid', (grid) => {
  it.each(Object.keys(golden[grid].letters))('letter %s is unchanged', async (ch) => {
    const snap = await loadSnapshot(grid);
    expect(snap.letters[ch]).toBe(golden[grid].letters[ch]);
  });

  it('all bank words are joined the same way', async () => {
    const snap = await loadSnapshot(grid);
    const changed = Object.keys(golden[grid].words).filter((w) => snap.words[w] !== golden[grid].words[w]);
    expect(changed).toEqual([]);
  });
});
