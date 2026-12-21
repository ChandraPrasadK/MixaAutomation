import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type { Review } from './recorder';
import { assertSiteReached } from './guard';
import type { Cause } from './types';

/** axe rules that normally point to authored content; every other violation is treated as code. */
const CONTENT_RULES = new Set([
  'image-alt',
  'link-name',
  'button-name',
  'document-title',
  'input-image-alt',
  'frame-title',
]);

export type A11yOptions = {
  /** Prefix of the check ids, default "A". */
  idPrefix?: string;
  tags?: string[];
  /** CSS selectors to leave out, e.g. third-party widgets. */
  exclude?: string[];
};

/**
 * Runs axe on the current page and records one row per violated rule, one row per rule that needs
 * a manual look (axe "incomplete" = blocked) and one summary row for the rules that passed.
 */
export async function a11yChecks(review: Review, page: Page, o: A11yOptions = {}): Promise<void> {
  await assertSiteReached(page);
  const prefix = o.idPrefix ?? 'A';
  let axe = new AxeBuilder({ page }).withTags(
    o.tags ?? ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
  );
  for (const sel of o.exclude ?? []) axe = axe.exclude(sel);
  const r = await axe.analyze();

  const where = (nodes: { target: unknown[] }[]): string =>
    `${nodes.length} element(s), e.g. ${nodes
      .slice(0, 2)
      .map((n) => String(n.target.join(' ')))
      .join(' | ')}`;
  const wcag = (tags: string[]): string => tags.filter((t) => /^wcag\d/.test(t)).join(' ');

  let n = 0;
  for (const v of r.violations) {
    n += 1;
    const cause: Cause = CONTENT_RULES.has(v.id) ? 'content' : 'code';
    review.fail(
      {
        id: `${prefix}.${n}`,
        requirement: `${v.help} (${v.id}, ${v.impact ?? 'n/a'})`,
        specRef: wcag(v.tags),
        expected: 'no violation',
        observed: where(v.nodes),
      },
      cause,
    );
  }
  for (const v of r.incomplete) {
    n += 1;
    review.blocked(
      {
        id: `${prefix}.${n}`,
        requirement: `${v.help} (${v.id}): needs a manual check`,
        specRef: wcag(v.tags),
        expected: 'checked by a person',
        observed: where(v.nodes),
      },
      'not-established',
    );
  }
  review.pass({
    id: `${prefix}.0`,
    requirement: 'Rules checked by axe without a violation',
    expected: 'no violation',
    observed: `${r.passes.length} rules passed, ${r.violations.length} violated, ${r.incomplete.length} need a manual check`,
  });
}
