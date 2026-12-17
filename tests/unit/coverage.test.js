import { describe, expect, it } from 'vitest';
import { E2E_MINIMUM, belowMinimum } from '../../scripts/merge-coverage.mjs';
import config from '../../vitest.config.js';

const summary = (pct) => ({ total: { lines: { pct: pct.lines }, functions: { pct: pct.functions }, branches: { pct: pct.branches } } });

describe('the e2e coverage minimum', () => {
  it('passes at or above it', () => {
    expect(belowMinimum(summary(E2E_MINIMUM))).toEqual([]);
    expect(belowMinimum(summary({ lines: 100, functions: 100, branches: 100 }))).toEqual([]);
  });

  it('names each metric below it', () => {
    expect(belowMinimum(summary({ lines: 93.9, functions: 95, branches: 70 }), { lines: 94, functions: 90, branches: 78 }))
      .toEqual(['lines: 93.9% < 94%', 'branches: 70% < 78%']);
  });

  it('a missing summary fails, never passes', () => {
    expect(belowMinimum({}, { lines: 1 })).toEqual(['lines: none% < 1%']);
    expect(belowMinimum(undefined, { lines: 1 })).toEqual(['lines: none% < 1%']);
  });

  it('is not switched off', () => {
    for (const metric of ['lines', 'functions', 'branches']) expect(E2E_MINIMUM[metric]).toBeGreaterThan(50);
  });
});

describe('the unit coverage', () => {
  const { coverage } = config.test;
  it('covers the pure layers and has thresholds', () => {
    expect(coverage.include).toEqual(expect.arrayContaining(['js/data/**', 'js/geometry/**']));
    for (const metric of ['lines', 'branches', 'functions', 'statements']) expect(coverage.thresholds[metric]).toBeGreaterThan(90);
  });
});
