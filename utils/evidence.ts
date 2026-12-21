import { mkdirSync, writeFileSync } from 'fs';
import { Page } from '@playwright/test';

const ROOT = 'test-docs/evidence';

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export type EvidenceOptions = {
  /** Folder under test-docs/evidence, e.g. plp-product-grid. */
  folder: string;
  /** File prefix, e.g. TAG-02. */
  id: string;
  /** Heading shown on the payload image. */
  title: string;
  /** Data read from window.dataLayer. */
  payload: unknown;
  /** Lines of the pretty JSON that match are shown in red (the values that break the spec). */
  highlight?: RegExp;
  /** Also save a viewport screenshot of the page as <id>-ui.png. */
  ui?: boolean;
};

/**
 * Saves test evidence: <id>-ui.png (the page) and <id>-datalayer.png (the real dataLayer payload,
 * rendered from window.dataLayer in a separate blank tab so the site under test is not changed).
 * Read-only for the site.
 */
export async function saveEvidence(page: Page, o: EvidenceOptions): Promise<void> {
  const dir = `${ROOT}/${o.folder}`;
  mkdirSync(dir, { recursive: true });
  if (o.ui !== false) await page.screenshot({ path: `${dir}/${o.id}-ui.png` });

  const json = JSON.stringify(o.payload, null, 2);
  writeFileSync(`${dir}/${o.id}-datalayer.json`, json);
  const lines = json
    .split('\n')
    .map((line) => {
      const bad = o.highlight?.test(line) ?? false;
      return `<div class="${bad ? 'bad' : ''}">${escapeHtml(line) || ' '}</div>`;
    })
    .join('');
  const stamp = `${new Date().toISOString()} | ${page.url()}`;
  const html = `<html><body style="margin:0;background:#1e1e1e;color:#d4d4d4;font:13px/1.45 Consolas,monospace">
<style>.bad{color:#ff6b6b;background:#3a1d1d}</style>
<div style="background:#0055b7;color:#fff;padding:10px 16px;font:600 15px Segoe UI,sans-serif">${escapeHtml(o.title)}</div>
<div style="padding:4px 16px;color:#9cdcfe;font-size:12px">window.dataLayer (read-only capture) | ${escapeHtml(stamp)}</div>
<div style="padding:8px 16px;white-space:pre">${lines}</div></body></html>`;

  const tab = await page.context().newPage();
  try {
    await tab.setViewportSize({ width: 1100, height: 600 });
    await tab.setContent(html);
    await tab.screenshot({ path: `${dir}/${o.id}-datalayer.png`, fullPage: true });
  } finally {
    await tab.close();
  }
}
