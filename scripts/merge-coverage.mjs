/**
 * Merges the e2e coverage of the CI shards (each uploads its coverage/e2e/raw) into one report and checks it against
 * the minimum. Usage: node scripts/merge-coverage.mjs <raw dir>... — writes coverage/e2e-merged/ and, on GitHub,
 * the summary table to the job summary.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import MCR from 'monocart-coverage-reports';

/** The e2e coverage must not drop below these (in %); raise them when it grows. */
export const E2E_MINIMUM = { lines: 94, functions: 90, branches: 78 };

/** The metrics under the minimum, as messages: [] when all is well. summary — coverage-summary.json ({ total, … }). */
export function belowMinimum(summary, minimum = E2E_MINIMUM) {
  const total = summary?.total ?? {};
  return Object.entries(minimum)
    .filter(([metric, min]) => !(total[metric]?.pct >= min))
    .map(([metric, min]) => `${metric}: ${total[metric]?.pct ?? 'none'}% < ${min}%`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const inputDir = process.argv.slice(2);
  if (!inputDir.length) throw new Error('No coverage folders to merge');
  const outputDir = './coverage/e2e-merged';
  await MCR({
    name: 'Першачок — e2e coverage',
    inputDir,
    outputDir,
    reports: ['console-summary', 'v8', 'json-summary', 'markdown-summary'],
  }).generate();
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, readFileSync(`${outputDir}/coverage-summary.md`, 'utf8'));
  }
  const summary = JSON.parse(readFileSync(`${outputDir}/coverage-summary.json`, 'utf8'));
  const low = belowMinimum(summary);
  if (low.length) {
    console.error(`E2E coverage below the minimum:\n${low.join('\n')}`);
    process.exit(1);
  }
}
