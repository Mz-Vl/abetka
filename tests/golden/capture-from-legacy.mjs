/**
 * One-off script: captures the geometry baseline from the OLD single-file version (main before the refactor).
 * Usage: node tests/golden/capture-from-legacy.mjs <path to the old index.html>
 */
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { snapshotAbetka } from './snapshot.js';
import { hashSnapshot } from './hash.js';

const legacy = resolve(process.argv[2] || 'index.html');
const browser = await chromium.launch();
const result = {};
for (const grid of ['normal', 'notebook']) {
  const page = await browser.newPage();
  await page.goto(`file://${legacy}#grid=${grid}`);
  const snap = await page.evaluate(`(${snapshotAbetka.toString()})({ ALPHABET_DATA, WORD_BANK, buildWordItems, mergeContinuousStrokes })`);
  result[grid] = hashSnapshot(snap);
  await page.close();
}
await browser.close();
const out = new URL('./golden-hashes.json', import.meta.url);
writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
console.log('Saved', out.pathname, Object.keys(result.normal.letters).length, 'letters,', Object.keys(result.normal.words).length, 'words');
