import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.js'],
    environment: 'node',
    // npm run test:coverage — the pure layers the unit tests are for; the screens (js/features, app.js) are covered
    // by the e2e tests (COVERAGE=1, see tests/e2e/coverage.js)
    coverage: {
      provider: 'v8',
      include: ['js/data/**', 'js/geometry/**', 'js/utils/**', 'js/config/**', 'scripts/build-site.mjs'],
      reporter: ['text-summary', 'html', 'json-summary'],
      reportsDirectory: './coverage/unit',
      // the build must not let them drop; raise them when the coverage grows
      thresholds: { lines: 97, branches: 93, functions: 97, statements: 96 },
    },
  },
});
