/**
 * E2E coverage (COVERAGE=1): the V8 coverage of each page goes into monocart-coverage-reports. Each worker adds its
 * pages to a cache; the global teardown turns the cache into reports in coverage/e2e/ (a summary in the console,
 * an HTML report, the raw data for merging the CI shards, and coverage-summary.json).
 */
import MCR from 'monocart-coverage-reports';

export const COVERAGE_ON = Boolean(process.env.COVERAGE);

export const coverageOptions = {
  name: 'Першачок — e2e coverage',
  outputDir: './coverage/e2e',
  reports: ['console-summary', 'v8', 'raw', 'json-summary'],
  // only the app's own modules, served by the test server (not the built copy the offline test serves)
  entryFilter: (entry) => /^http:\/\/localhost:4173\/js\/.+\.js$/.test(entry.url),
  sourcePath: (path) => path.replace(/^localhost-4173\//, ''),
  cleanCache: false,
};

export async function addCoverage(entries) {
  await MCR(coverageOptions).add(entries);
}
