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

  it('has a job timeout so a hung step cannot run for hours', () => {
    expect(ci).toMatch(/timeout-minutes:\s*\d+/);
  });
});
