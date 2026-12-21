import { describe, it, expect, vi, beforeEach } from 'vitest';
import { recognize, setOwnTemplates, untraced } from '../../js/recognize/printed.js';
import { RAW_LETTERS_SHAPES } from '../../js/data/letters.js';
import { handwrite, seeded } from './support/handwriting.js';

const print = (ch, caseKey) => untraced(RAW_LETTERS_SHAPES[ch][caseKey].print);

async function fresh(saved) {
  const store = new Map();
  vi.stubGlobal('localStorage', { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) });
  if (saved) store.set('abetka-write-samples-v1', JSON.stringify(saved));
  vi.resetModules();
  const mod = await import('../../js/state/write-samples.js');
  return { ...mod, store };
}

describe('write samples', () => {
  beforeEach(() => setOwnTemplates({}));

  it('keeps every check with the grown-up verdict and gives it back as a file', async () => {
    const { WriteSamples, store } = await fresh();
    const cells = [{ letter: 'М', caseKey: 'upper' }];
    const a = WriteSamples.add({ kind: 'letters', text: 'М', cells, strokes: [[[1.234, 2.345], [3, 4]]], results: ['unsure'] });
    const b = WriteSamples.add({ kind: 'letters', text: 'М', cells, strokes: [[[5, 6], [7, 8]]], results: ['ok'] });
    expect(a).not.toBe(b);
    WriteSamples.verdict(a, 'right');
    WriteSamples.verdict(b, 'wrong');
    const file = JSON.parse(WriteSamples.file());
    expect(file).toMatchObject({ app: 'abetka', kind: 'write-samples', version: 1 });
    expect(file.samples.map((s) => s.verdict)).toEqual(['right', 'wrong']);
    expect(file.samples[0].strokes).toEqual([[[1.2, 2.3], [3, 4]]]);
    expect(JSON.parse(store.get('abetka-write-samples-v1')).samples).toHaveLength(2);
    expect(WriteSamples.count()).toBe(2);
    WriteSamples.reset();
    expect(WriteSamples.count()).toBe(0);
  });

  it('keeps at most the newest samples and own letters', async () => {
    const { WriteSamples, SAMPLES_MAX, OWN_PER_LETTER } = await fresh();
    for (let i = 0; i < SAMPLES_MAX + 5; i++) WriteSamples.add({ kind: 'letters', text: 'А', cells: [], strokes: [[[i, 0]]], results: [] });
    expect(WriteSamples.count()).toBe(SAMPLES_MAX);
    for (let i = 0; i < OWN_PER_LETTER + 2; i++) WriteSamples.addOwn('м', [[[i, 0], [i, 9]]]);
    expect(WriteSamples.own().м).toHaveLength(OWN_PER_LETTER);
    expect(WriteSamples.own().м[0]).toEqual([[[2, 0], [2, 9]]]);
  });

  it('survives a broken store', async () => {
    const { WriteSamples } = await fresh({ samples: 'x', own: { М: 'y' } });
    expect(WriteSamples.count()).toBe(0);
    expect(WriteSamples.own()).toEqual({});
  });
});

describe('the child’s own letters', () => {
  beforeEach(() => setOwnTemplates({}));

  /** A sloppy «Б» the ordinary check does not take. */
  function oddLetter() {
    for (let seed = 1; seed < 400; seed++) {
      const strokes = handwrite(print('Б', 'upper'), seeded(seed), 2.2);
      if (!recognize(strokes, { target: 'Б', caseKey: 'upper' }).ok) return strokes;
    }
    throw new Error('no odd letter');
  }
  const jitter = (strokes, rnd) => strokes.map((s) => s.map(([x, y]) => [x + (rnd() - 0.5) * 4, y + (rnd() - 0.5) * 4]));

  it('takes the child’s way of writing a letter once the grown-up called it right', () => {
    const odd = oddLetter();
    const again = jitter(odd, seeded(7));
    expect(recognize(again, { target: 'Б', caseKey: 'upper' }).ok).toBe(false);
    setOwnTemplates({ Б: [odd] });
    expect(recognize(again, { target: 'Б', caseKey: 'upper' })).toMatchObject({ ok: true, best: 'Б' });
    // for its own case only, and not as another letter
    const near = recognize(again, { target: 'Б', caseKey: 'upper' }).ranking[1].letter;
    expect(recognize(again, { target: near, caseKey: 'upper' }).ok).toBe(false);
    setOwnTemplates({});
    expect(recognize(again, { target: 'Б', caseKey: 'upper' }).ok).toBe(false);
  });

  it('ignores keys that are not letters and empty writings', () => {
    setOwnTemplates({ Q: [[[[0, 0], [50, 50]]]], Б: [[], [[[1, 1]]]] });
    expect(recognize(print('Б', 'upper'), { target: 'Б', caseKey: 'upper' }).ok).toBe(true);
    expect(recognize(print('В', 'upper'), { target: 'Б', caseKey: 'upper' }).ok).toBe(false);
  });
});
