import MCR from 'monocart-coverage-reports';
import { coverageOptions } from './coverage.js';

/** A fresh cache for this run. */
export default async function globalSetup() {
  MCR(coverageOptions).cleanCache();
}
