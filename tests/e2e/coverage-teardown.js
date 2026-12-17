import MCR from 'monocart-coverage-reports';
import { coverageOptions } from './coverage.js';

/** Turns the pages' coverage of all workers into the reports. */
export default async function globalTeardown() {
  await MCR(coverageOptions).generate();
}
