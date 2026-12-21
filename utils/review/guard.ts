import type { Page } from '@playwright/test';

/**
 * Stops the review when the browser is not on the site under test (login wall, access gate, error page),
 * so a report is never built from the wrong page.
 */
export async function assertSiteReached(page: Page): Promise<void> {
  const title = await page.title();
  const url = page.url().split('?')[0];
  if (
    /cloudflareaccess\.com|login\.microsoftonline\.com/i.test(url) ||
    /sign in|cloudflare access|access denied|just a moment/i.test(title)
  ) {
    throw new Error(
      `Not on the site under test (title "${title}", url ${url}). Open the environment with a saved session or the right BASE_URL first.`,
    );
  }
}
