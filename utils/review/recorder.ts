import { mkdirSync, writeFileSync } from 'fs';
import { expect } from '@playwright/test';
import type { Cause, Check, Status } from './types';

export const RESULTS_ROOT = 'review-results';

type Input = Omit<Check, 'status' | 'observed'> & { observed?: unknown };

/** Records review checks of one suite as one JSON file per check (safe with parallel workers). */
export class Review {
  constructor(readonly suite: string) {}

  private write(c: Check): Check {
    const dir = `${RESULTS_ROOT}/${this.suite}`;
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/${c.id.replace(/[^\w.-]/g, '_')}.json`, JSON.stringify(c, null, 2));
    return c;
  }

  private record(status: Status, i: Input, cause?: Cause): Check {
    const observed = typeof i.observed === 'string' ? i.observed : (JSON.stringify(i.observed) ?? 'missing');
    const c = this.write({ ...i, status, cause, observed });
    // A fail is also a Playwright failure, but the run goes on so that every row is recorded.
    if (status === 'fail')
      expect.soft(false, `${c.id} ${c.requirement}: expected ${c.expected}, got ${c.observed}`).toBe(true);
    return c;
  }

  pass(i: Input): Check {
    return this.record('pass', i);
  }
  fail(i: Input, cause: Cause): Check {
    return this.record('fail', i, cause);
  }
  /** The check cannot be run (missing block, content or access). Does not fail the test. */
  blocked(i: Input, cause: Cause): Check {
    return this.record('blocked', i, cause);
  }
  /** The spec does not decide the expected value. Does not fail the test. */
  specQuestion(i: Input): Check {
    return this.record('spec-question', i, 'spec');
  }
  /** Pass when ok, otherwise fail with the given cause. */
  verdict(ok: boolean, i: Input, causeIfFail: Cause): Check {
    return ok ? this.pass(i) : this.fail(i, causeIfFail);
  }
}
