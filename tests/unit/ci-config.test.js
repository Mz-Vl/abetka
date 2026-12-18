/**
 * Guards the CI setup: the Playwright Docker image must match the installed
 * @playwright/test version, otherwise the preinstalled browser does not fit the test runner.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '../..');
const ci = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

describe('CI workflow', () => {
  it('uses the Playwright image that matches @playwright/test', () => {
    const tag = ci.match(/mcr\.microsoft\.com\/playwright:v([\d.]+)-/)?.[1];
    const version = (pkg.devDependencies?.['@playwright/test'] ?? pkg.dependencies?.['@playwright/test'] ?? '').replace(/^[\^~]/, '');
    expect(tag).toBe(version);
  });

  it('does not download browsers or apt packages during the run', () => {
    expect(ci).not.toMatch(/playwright install/);
  });

  it('splits the e2e suite into shards that together cover every test', () => {
    const shards = ci.match(/shard:\s*\[([\d,\s]+)\]/)?.[1].split(',').map(Number);
    const total = Number(ci.match(/--shard=\$\{\{ matrix\.shard \}\}\/(\d+)/)?.[1]);
    expect(total).toBeGreaterThan(1);
    expect(shards).toEqual(Array.from({ length: total }, (_, i) => i + 1));
    expect(ci).toMatch(/fail-fast:\s*false/);
  });

  it('runs the unit tests once, apart from the e2e shards', () => {
    expect(ci.match(/npm run test:unit/g)).toHaveLength(1);
  });

  it('measures coverage: the unit job, every e2e shard, and a job that merges the shards', () => {
    expect(ci).toMatch(/npm run test:unit -- --coverage/);
    expect(ci).toMatch(/COVERAGE: '1'[\s\S]*--shard=/);
    expect(ci).toMatch(/name: coverage-raw-\$\{\{ matrix\.shard \}\}/);
    expect(ci).toMatch(/coverage:\s*\n(?:\s*#.*\n)*\s*needs: e2e/);
    expect(ci).toMatch(/pattern: coverage-raw-\*/);
    expect(ci).toMatch(/node scripts\/merge-coverage\.mjs shards\/\*/);
  });

  it('runs the visual regression in the same Playwright image, and the scripts that make the screenshots use it too', () => {
    const tag = ci.match(/mcr\.microsoft\.com\/playwright:v([\d.]+)-noble/)?.[1];
    expect(ci).toMatch(/visual:\s*\n(?:\s*#.*\n)*\s*runs-on/);
    expect(ci).toMatch(/npm run test:visual\b/);
    const update = readFileSync(join(root, '.github/workflows/visual-update.yml'), 'utf8');
    const images = [ci, update, pkg.scripts['test:visual:docker'], pkg.scripts['test:visual:update']]
      .map((text) => [...text.matchAll(/mcr\.microsoft\.com\/playwright:v([\d.]+)-noble/g)].map((m) => m[1]));
    for (const found of images) {
      expect(found.length).toBeGreaterThan(0);
      for (const t of found) expect(t).toBe(tag);
    }
    // the update never runs on main, and commits only the screenshots
    expect(update).toMatch(/if: github\.ref != 'refs\/heads\/main'/);
    expect(update).toMatch(/--update-snapshots/);
    expect(update).toMatch(/git add tests\/visual\/__screenshots__/);
  });

  it('runs Lighthouse on the built site with a pinned lhci, and keeps the scores and the reports', () => {
    expect(ci).toMatch(/lighthouse:\s*\n(?:\s*#.*\n)*\s*runs-on/);
    expect(ci).toMatch(/npm run lighthouse\b/);
    expect(ci).toMatch(/node scripts\/lighthouse-summary\.mjs/);
    expect(ci).toMatch(/name: lighthouse-report/);
    // an exact version: a new lhci (and the Lighthouse inside it) can change the scores by itself
    expect(pkg.scripts.lighthouse).toMatch(/node scripts\/build-site\.mjs .*&& npx --yes @lhci\/cli@\d+\.\d+\.\d+ autorun/);
    const rc = JSON.parse(readFileSync(join(root, 'lighthouserc.json'), 'utf8')).ci;
    expect(rc.collect.staticDistDir).toBe('_site');
    expect(rc.collect.numberOfRuns).toBeGreaterThanOrEqual(3);
    expect(rc.upload.target).toBe('filesystem'); // the reports stay with the run, not on a public server
    for (const category of ['performance', 'accessibility', 'best-practices', 'seo']) {
      expect(rc.assert.assertions[`categories:${category}`]?.[0]).toBe('error');
    }
  });

  it('has a job timeout so a hung step cannot run for hours', () => {
    expect(ci).toMatch(/timeout-minutes:\s*\d+/);
  });
});
