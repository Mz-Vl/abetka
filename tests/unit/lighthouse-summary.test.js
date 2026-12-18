import { describe, expect, it } from 'vitest';
import { formatSummary, pageOf } from '../../scripts/lighthouse-summary.mjs';

const run = (url, rep, summary) => ({ url, isRepresentativeRun: rep, summary, htmlPath: 'x.html', jsonPath: 'x.json' });

describe('Lighthouse summary for the CI job', () => {
  it('names a page by its decoded hash route, or by its path without one', () => {
    expect(pageOf('http://localhost:4000/index.html#/letter/%D0%9C/upper')).toBe('#/letter/М/upper');
    expect(pageOf('http://localhost:4000/index.html')).toBe('/index.html');
  });

  it('one row per page from its representative run only, the scores out of 100', () => {
    const table = formatSummary([
      run('http://localhost/index.html#/', false, { performance: 0.5, accessibility: 0.5, 'best-practices': 0.5, seo: 0.5 }),
      run('http://localhost/index.html#/', true, { performance: 0.834, accessibility: 1, 'best-practices': 1, seo: 0.9 }),
      run('http://localhost/index.html#/math/shapes', true, { performance: 0.88, accessibility: 1, 'best-practices': 0.96, seo: 1 }),
    ]);
    const lines = table.split('\n');
    expect(lines).toContain('| Page | Performance | Accessibility | Best practices | SEO |');
    expect(lines).toContain('| `#/` | 83 | 100 | 100 | 90 |');
    expect(lines).toContain('| `#/math/shapes` | 88 | 100 | 96 | 100 |');
    expect(lines.filter((l) => l.startsWith('| `'))).toHaveLength(2);
  });

  it('a category the run has no score for is a dash, not 0 or NaN', () => {
    const table = formatSummary([run('http://localhost/#/stats', true, { performance: 0.7 })]);
    expect(table).toContain('| `#/stats` | 70 | — | — | — |');
  });
});
