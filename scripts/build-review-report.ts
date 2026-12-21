import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { chromium } from '@playwright/test';
import type { Cause, Check, ReviewMeta, Status } from '../utils/review/types';

/**
 * Builds the review report (HTML + PDF) of one suite from review-results/<suite>/*.json
 * and review-meta/<suite>.json.   Usage: npm run report:build -- pdp-tagging [--no-pdf]
 */
const suite = process.argv[2];
if (!suite) throw new Error('Usage: npm run report:build -- <suite> [--no-pdf]');
const metaPath = `review-meta/${suite}.json`;
const resDir = `review-results/${suite}`;
if (!existsSync(metaPath)) throw new Error(`Missing ${metaPath}`);
if (!existsSync(resDir)) throw new Error(`No results in ${resDir}; run the tests first`);

const meta = JSON.parse(readFileSync(metaPath, 'utf8')) as ReviewMeta;
if (meta.url.startsWith('/') && process.env.BASE_URL) meta.url = process.env.BASE_URL + meta.url;
const idKey = (id: string): number[] => id.split('.').map((x) => (/^\d+$/.test(x) ? Number(x) : 0));
const checks = readdirSync(resDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(`${resDir}/${f}`, 'utf8')) as Check)
  .sort((a, b) => {
    const [x, y] = [idKey(a.id), idKey(b.id)];
    for (let i = 0; i < Math.max(x.length, y.length); i++)
      if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
    return a.id.localeCompare(b.id);
  });

const e = (t: unknown): string =>
  String(t ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
const count = (s: Status): number => checks.filter((c) => c.status === s).length;
const n = { pass: count('pass'), fail: count('fail'), blocked: count('blocked'), q: count('spec-question') };
const label: Record<Status, string> = {
  pass: 'Pass',
  fail: 'Fail',
  blocked: 'Blocked',
  'spec-question': 'Spec question',
};
const causeLabel: Record<Cause, string> = {
  code: 'Code',
  content: 'Content or configuration',
  'not-established': 'Not established',
  spec: 'Spec',
};
const kindName = { tagging: 'tagging', a11y: 'accessibility', seo: 'SEO' }[meta.kind];

const failsByCode = checks.filter((c) => c.status === 'fail' && c.cause === 'code').length;
const title =
  meta.title ??
  (n.fail === 0
    ? `Mixa ${kindName} meets its checks`
    : `Mixa ${kindName}: ${n.fail} of ${checks.length} checks fail`);
const lede =
  meta.lede ??
  `${checks.length} checks against ${meta.specName}: ${n.pass} pass, ${n.fail} fail, ${n.blocked} blocked and ${n.q} need a decision on the spec. ${failsByCode} of the ${n.fail} fails point to code.`;

const chip = (s: Status): string => `<span class="pill ${s}">${label[s]}</span>`;
const grid = checks.map((c) => `<span class="cell ${c.status}">${e(c.id)}</span>`).join('');

const causes: Cause[] = ['code', 'content', 'not-established', 'spec'];
const causeRows = causes
  .map((cause) => {
    const rows = checks.filter((c) => c.status !== 'pass' && c.cause === cause);
    if (!rows.length) return '';
    const parts = (['fail', 'blocked', 'spec-question'] as Status[])
      .map((s) => [rows.filter((r) => r.status === s).length, s] as const)
      .filter(([k]) => k > 0)
      .map(([k, s]) => `${k} ${s === 'spec-question' ? 'spec question' : s}`)
      .join(', ');
    const note = meta.causeNotes?.[cause] ?? `Rows ${rows.map((r) => r.id).join(', ')}`;
    return `<tr><td><span class="pill ${cause}">${causeLabel[cause]}</span></td><td>${parts}</td><td>${e(note)}</td></tr>`;
  })
  .join('');

const matrix = checks
  .map(
    (c) =>
      `<tr><td>${e(c.id)}</td><td>${e(c.requirement)}${c.specRef ? ` <span class="ref">(${e(c.specRef)})</span>` : ''}</td><td>${chip(c.status)}</td><td>${c.cause ? e(causeLabel[c.cause]) : ''}</td><td>${e(c.observed)}${c.status === 'fail' && c.expected ? `<div class="exp">expected: ${e(c.expected)}</div>` : ''}</td></tr>`,
  )
  .join('');

const table = (head: string[], rows: string[][]): string =>
  `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${e(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;
const list = (items: string[] | undefined, ordered = false): string =>
  items?.length
    ? `<${ordered ? 'ol' : 'ul'}>${items.map((i) => `<li>${e(i)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`
    : '';

const section = (h: string, body: string): string => (body ? `<h2>${h}</h2>${body}` : '');
const today = new Date().toISOString().slice(0, 10);

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${e(title)}</title><style>
@page{size:A4;margin:14mm 12mm}
body{font:13px/1.5 "Segoe UI",Arial,sans-serif;color:#141a33;margin:0}
.chip{display:inline-block;border:1px solid #cfd4e6;border-radius:14px;padding:4px 14px;color:#5a6280;font-size:12px}
h1{font-size:30px;line-height:1.15;margin:18px 0 10px}
h2{font-size:19px;margin:26px 0 8px;break-after:avoid}
.lede{font-size:14px;margin:0 0 16px}
.tiles{display:flex;gap:46px;margin:14px 0}.tile b{display:block;font-size:42px;line-height:1}.tile span{color:#5a6280}
.tile.pass b{color:#2aa9b0}.tile.fail b{color:#e8452c}.tile.blocked b{color:#8a7a00}.tile.spec-question b{color:#3b43d6}
.grid{margin:10px 0}.cell{display:inline-block;min-width:34px;text-align:center;margin:2px;padding:7px 8px;border-radius:5px;color:#fff;font-weight:600;font-size:12px}
.cell.pass,.pill.pass{background:#4fbfc3}.cell.fail,.pill.fail,.pill.code{background:#e8452c}
.cell.blocked,.pill.blocked,.pill.content{background:#f2dc5d;color:#141a33}.cell.spec-question,.pill.spec-question,.pill.spec{background:#3b43d6}
.pill.not-established{background:#5a6280}
.pill{display:inline-block;padding:2px 10px;border-radius:12px;color:#fff;font-weight:700;font-size:12px;white-space:nowrap}
.pill.blocked,.pill.content{color:#141a33}
.legend span{margin-right:14px;font-size:12px}
table{width:100%;border-collapse:collapse;margin:8px 0;font-size:12px}
th,td{border:1px solid #d9ddec;padding:6px 9px;text-align:left;vertical-align:top}th{background:#f5f6fb;color:#4a5170}
tr{break-inside:avoid}.ref{color:#7a819c}.exp{color:#7a819c;font-size:11px;margin-top:2px}
ul,ol{margin:6px 0 6px 20px}
</style></head><body>
<span class="chip">Draft for team review | checked ${today} | ${e(meta.environment)}, ${e(meta.viewport)}, language ${e(meta.language)}</span>
<h1>${e(title)}</h1><p class="lede">${e(lede)}</p>
<div class="tiles">${[
  ['pass', n.pass, 'pass'],
  ['fail', n.fail, 'fail'],
  ['blocked', n.blocked, 'blocked'],
  ['spec-question', n.q, 'spec questions'],
]
  .map(([k, v, t]) => `<div class="tile ${k}"><b>${v}</b><span>${t}</span></div>`)
  .join('')}</div>
<div class="grid">${grid}</div>
<div class="legend">${(['pass', 'fail', 'blocked', 'spec-question'] as Status[]).map((s) => `<span><span class="pill ${s}">&nbsp;</span> ${label[s]}</span>`).join('')}</div>
${section('Likely causes', causeRows ? `<table><thead><tr><th>Likely cause</th><th>Checks</th><th>What</th></tr></thead><tbody>${causeRows}</tbody></table>` : '')}
<h2>Requirement matrix</h2>
<p>One row per testable requirement. Likely cause is given only where the result is not a pass.${meta.subject ? ' ' + e(meta.subject) : ''}</p>
<table><thead><tr><th>ID</th><th>Requirement</th><th>Status</th><th>Likely cause</th><th>Observed</th></tr></thead><tbody>${matrix}</tbody></table>
${section(
  'Content or configuration first, before filing bugs',
  meta.contentFindings?.length
    ? table(
        ['Finding', 'Rows', 'Why it is probably not a code bug', 'How to confirm'],
        meta.contentFindings.map((f) => [f.finding, f.rows, f.why, f.confirm]),
      )
    : '',
)}
${section(
  `The spec has ${meta.specGaps?.length ?? 0} open points`,
  meta.specGaps?.length
    ? table(
        ['Section', 'Issue', 'To clarify'],
        meta.specGaps.map((g) => [g.section, g.issue, g.clarify]),
      )
    : '',
)}
${section('Questions', list(meta.questions, true))}
${section('Next steps', list(meta.nextSteps))}
<h2>Scope and limits</h2><ul>
<li>Page: ${e(meta.url)} (${e(meta.environment)}, language ${e(meta.language)}, ${e(meta.viewport)}).</li>
<li>Spec: ${e(meta.specName)}${meta.specStatus ? `, status ${e(meta.specStatus)}` : ''}.</li>
<li>Method: automated read-only checks with Playwright${meta.kind === 'a11y' ? ' and axe-core (automated rules cover only part of WCAG; manual review is still needed)' : ''}.</li>
${(meta.limits ?? []).map((l) => `<li>${e(l)}</li>`).join('')}
</ul></body></html>`;

(async () => {
  mkdirSync('review-reports', { recursive: true });
  const base = `review-reports/${suite}-${today}`;
  writeFileSync(`${base}.html`, html);
  console.log(`Wrote ${base}.html`);
  if (process.argv.includes('--no-pdf')) return;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html);
    await page.pdf({ path: `${base}.pdf`, format: 'A4', printBackground: true });
    console.log(`Wrote ${base}.pdf`);
  } finally {
    await browser.close();
  }
})();
