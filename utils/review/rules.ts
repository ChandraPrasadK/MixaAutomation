import type { Cause } from './types';
import type { Review } from './recorder';

/** A rule says what a value must look like. It never touches the page. */
export type Rule = { describe: string; test: (v: unknown) => boolean };

export const rule = {
  equals: (e: unknown): Rule => ({ describe: JSON.stringify(e), test: (v) => v === e }),
  number: (e?: number): Rule => ({
    describe: e === undefined ? 'a number' : `the number ${e}`,
    test: (v) => typeof v === 'number' && (e === undefined || v === e),
  }),
  string: (): Rule => ({ describe: 'a string', test: (v) => typeof v === 'string' }),
  oneOf: (list: string[]): Rule => ({
    describe: `one of ${list.join(', ')}`,
    test: (v) => list.includes(v as string),
  }),
  matches: (re: RegExp, what: string): Rule => ({
    describe: what,
    test: (v) => typeof v === 'string' && re.test(v),
  }),
  lowerCase: (): Rule => ({
    describe: 'lower case text',
    test: (v) => typeof v === 'string' && v !== '' && v === v.toLowerCase(),
  }),
  present: (): Rule => ({ describe: 'present', test: (v) => v !== undefined && v !== null && v !== '' }),
  absent: (): Rule => ({ describe: 'not present', test: (v) => v === undefined }),
  isNull: (): Rule => ({ describe: 'null', test: (v) => v === null }),
  /** ISO 3166-1 alpha-2, upper case. */
  country: (): Rule => ({
    describe: 'ISO 3166-1 alpha-2, upper case',
    test: (v) => typeof v === 'string' && /^[A-Z]{2}$/.test(v),
  }),
  /** ISO 639-1, lower case. */
  language: (): Rule => ({
    describe: 'ISO 639-1, lower case',
    test: (v) => typeof v === 'string' && /^[a-z]{2}$/.test(v),
  }),
};

export type FieldRow = {
  id: string;
  requirement: string;
  specRef?: string;
  /** Dot path inside the payload, e.g. ecommerce.detail.products.0.brand. */
  path: string;
  rule: Rule;
  /** Cause to record when the rule fails. */
  cause: Cause;
  /** Record a spec question instead of a fail when the rule fails. */
  specQuestion?: boolean;
  evidence?: string[];
};

export function valueAt(payload: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (o, k) => (o === null || o === undefined ? undefined : (o as Record<string, unknown>)[k]),
      payload,
    );
}

/** Checks each row against one dataLayer payload and records the result in the review. */
export function validatePayload(review: Review, payload: unknown, rows: FieldRow[]): void {
  for (const r of rows) {
    const v = valueAt(payload, r.path);
    const ok = r.rule.test(v);
    const base = {
      id: r.id,
      requirement: r.requirement,
      specRef: r.specRef,
      expected: r.rule.describe,
      observed: v === undefined ? 'key missing' : v,
      evidence: r.evidence,
    };
    if (ok) review.pass(base);
    else if (r.specQuestion) review.specQuestion(base);
    else review.fail(base, r.cause);
  }
}
