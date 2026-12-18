/**
 * The Lighthouse scores as a Markdown table, for the CI job summary. Reads the manifest that `lhci upload` with the
 * filesystem target writes (one entry per run; the representative run of each URL is the median one).
 * Usage: node scripts/lighthouse-summary.mjs [.lighthouseci/reports/manifest.json] — prints the table and, on GitHub,
 * adds it to the job summary.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const CATEGORIES = [
  ['performance', 'Performance'],
  ['accessibility', 'Accessibility'],
  ['best-practices', 'Best practices'],
  ['seo', 'SEO'],
];

/** The page part of a URL: the hash route, decoded («#/letter/М/upper»), or the path. */
export function pageOf(url) {
  const u = new URL(url);
  return decodeURIComponent(u.hash || u.pathname);
}

/** The table of the representative runs: one row per URL, the scores 0–100. */
export function formatSummary(manifest) {
  const rows = manifest
    .filter((run) => run.isRepresentativeRun)
    .map((run) => `| \`${pageOf(run.url)}\` | ${CATEGORIES.map(([key]) => {
      const score = run.summary?.[key];
      return typeof score === 'number' ? String(Math.round(score * 100)) : '—';
    }).join(' | ')} |`);
  return [
    '### Lighthouse (mobile, median of the runs)',
    '',
    `| Page | ${CATEGORIES.map(([, title]) => title).join(' | ')} |`,
    `| --- | ${CATEGORIES.map(() => '---:').join(' | ')} |`,
    ...rows,
    '',
  ].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = process.argv[2] || '.lighthouseci/reports/manifest.json';
  const table = formatSummary(JSON.parse(readFileSync(path, 'utf8')));
  console.log(table);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${table}\n`);
}
