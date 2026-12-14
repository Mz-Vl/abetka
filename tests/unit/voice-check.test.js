import { describe, expect, it } from 'vitest';
import { SLOW_RATE, VOICE_CHECK_GROUPS } from '../../js/data/voice-check.js';

const variants = VOICE_CHECK_GROUPS.flatMap((g) => g.rows.flatMap((r) => r.variants));

describe('voice check page data', () => {
  it('an id names a way of saying (А3 = stretched), the same in every row of a group', () => {
    for (const g of VOICE_CHECK_GROUPS) {
      const idsPerRow = g.rows.map((r) => r.variants.map((v) => v.id).join());
      expect(new Set(idsPerRow).size).toBe(1);
      const ids = g.rows[0].variants.map((v) => v.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(new RegExp(`^${g.key}\\d$`));
    }
  });

  it('only Ukrainian letters and hyphens are spoken, slow variants are marked with a turtle', () => {
    for (const v of variants) {
      expect(v.text).toMatch(/^[а-яіїєґ-]+$/);
      expect(v.label.includes('🐢')).toBe(v.rate === SLOW_RATE);
    }
  });

  it('no two variants in a row sound the same (same text at the same rate)', () => {
    for (const g of VOICE_CHECK_GROUPS) {
      for (const r of g.rows) {
        const keys = r.variants.map((v) => `${v.text}@${v.rate ?? 'normal'}`);
        expect(new Set(keys).size, `${g.key}: ${r.name}`).toBe(keys.length);
      }
    }
  });

  it('checks the sounds the reading trainer starts with', () => {
    const names = VOICE_CHECK_GROUPS.flatMap((g) => g.rows.map((r) => r.name));
    for (const name of ['м', 'с', 'ш', 'ма', 'мама', 'а']) expect(names).toContain(name);
  });
});
