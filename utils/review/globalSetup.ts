import { rmSync } from 'fs';
import { RESULTS_ROOT } from './recorder';

/** Start every test run with an empty review-results folder, so a report never mixes two runs. */
export default function globalSetup(): void {
  rmSync(RESULTS_ROOT, { recursive: true, force: true });
}
