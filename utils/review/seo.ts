import type { Page, Response } from '@playwright/test';
import type { Review } from './recorder';
import { assertSiteReached } from './guard';

export type SeoOptions = {
  idPrefix?: string;
  /** The navigation response, for the HTTP status check. */
  response?: Response | null;
  /** Text that must not appear in title or Open Graph tags, e.g. /3CE/i for left-over brand content. */
  forbidden?: RegExp;
  /** Expect noindex (true on test environments) or index (false). */
  expectNoindex?: boolean;
};

type Snapshot = {
  title: string;
  description: string | null;
  canonical: string | null;
  robots: string | null;
  viewport: string | null;
  lang: string | null;
  h1: number;
  og: Record<string, string>;
  hreflang: string[];
  imagesNoAlt: number;
  images: number;
  jsonLd: { ok: boolean; count: number };
};

/** Records one row per SEO requirement of a page. Read-only. */
export async function seoChecks(review: Review, page: Page, o: SeoOptions = {}): Promise<void> {
  await assertSiteReached(page);
  const p = o.idPrefix ?? 'S';
  const s = (await page.evaluate(`(() => {
    const m = (n) => document.querySelector('meta[name="' + n + '"]')?.getAttribute('content') ?? null;
    const og = {};
    document.querySelectorAll('meta[property^="og:"]').forEach((e) => { og[e.getAttribute('property')] = e.getAttribute('content') || ''; });
    let ok = true;
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')];
    ld.forEach((e) => { try { JSON.parse(e.textContent || ''); } catch { ok = false; } });
    const imgs = [...document.images];
    return {
      title: document.title,
      description: m('description'),
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
      robots: m('robots'),
      viewport: m('viewport'),
      lang: document.documentElement.getAttribute('lang'),
      h1: document.querySelectorAll('h1').length,
      og,
      hreflang: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((e) => e.getAttribute('hreflang')),
      imagesNoAlt: imgs.filter((i) => !i.hasAttribute('alt')).length,
      images: imgs.length,
      jsonLd: { ok, count: ld.length },
    };
  })()`)) as Snapshot;

  const r = (
    id: string,
    requirement: string,
    ok: boolean,
    expected: string,
    observed: unknown,
    cause: 'code' | 'content' = 'content',
  ) => review.verdict(ok, { id: `${p}.${id}`, requirement, expected, observed }, cause);

  if (o.response)
    r('1', 'HTTP status is 200', o.response.status() === 200, '200', o.response.status(), 'code');
  r(
    '2',
    'Title is 10 to 60 characters',
    s.title.length >= 10 && s.title.length <= 60,
    '10-60 characters',
    `${s.title.length}: ${s.title}`,
  );
  const desc = s.description ?? '';
  r(
    '3',
    'Meta description is 50 to 160 characters',
    desc.length >= 50 && desc.length <= 160,
    '50-160 characters',
    s.description === null ? 'missing' : `${desc.length}: ${desc}`,
  );
  r(
    '4',
    'Canonical URL is present and absolute',
    /^https?:\/\//.test(s.canonical ?? ''),
    'absolute URL',
    s.canonical ?? 'missing',
    'code',
  );
  r('5', 'Exactly one H1', s.h1 === 1, '1', s.h1, 'code');
  r('6', 'html has a lang attribute', !!s.lang, 'present', s.lang ?? 'missing', 'code');
  r('7', 'Viewport meta tag is present', !!s.viewport, 'present', s.viewport ?? 'missing', 'code');
  const ogMissing = ['og:title', 'og:description', 'og:image', 'og:url'].filter((k) => !s.og[k]);
  r(
    '8',
    'Open Graph title, description, image and url are present',
    ogMissing.length === 0,
    'all four present',
    ogMissing.length ? `missing ${ogMissing.join(', ')}` : 'all present',
  );
  r(
    '9',
    'hreflang alternates are present',
    s.hreflang.length > 0,
    'at least one',
    s.hreflang.join(', ') || 'none',
    'code',
  );
  r(
    '10',
    'Every image has an alt attribute',
    s.imagesNoAlt === 0,
    '0 without alt',
    `${s.imagesNoAlt} of ${s.images} without alt`,
  );
  r(
    '11',
    'JSON-LD blocks are valid JSON',
    s.jsonLd.ok && s.jsonLd.count > 0,
    'at least one, all valid',
    `${s.jsonLd.count} block(s), ${s.jsonLd.ok ? 'valid' : 'invalid'}`,
    'code',
  );
  if (o.expectNoindex !== undefined) {
    const noindex = /noindex/i.test(s.robots ?? '');
    r(
      '12',
      o.expectNoindex ? 'Page is noindex (test environment)' : 'Page is indexable',
      noindex === o.expectNoindex,
      o.expectNoindex ? 'noindex' : 'index',
      s.robots ?? 'no robots tag',
      'code',
    );
  }
  if (o.forbidden) {
    const hits = [s.title, ...Object.values(s.og)].filter((t) => o.forbidden!.test(t));
    r(
      '13',
      'No left-over text from another brand in title or Open Graph',
      hits.length === 0,
      `no match for ${o.forbidden}`,
      hits.length ? hits.join(' | ') : 'none',
    );
  }
}
