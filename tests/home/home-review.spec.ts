import { test } from '@fixtures/testFixtures';
import { Tags } from '@utils/tags';
import { Review } from '@utils/review/recorder';
import { a11yChecks } from '@utils/review/a11y';
import { seoChecks } from '@utils/review/seo';

/**
 * Review-report checks for the homepage. Each check is recorded in review-results/home-a11y and
 * review-results/home-seo. Build the reports with:
 *   npm run report:build -- home-a11y
 *   npm run report:build -- home-seo
 * (the narrative part lives in review-meta/<suite>.json).
 */
test.use({ storageState: '.auth/sitecore.json', viewport: { width: 1280, height: 800 } });

const a11y = new Review('home-a11y');
const seo = new Review('home-seo');

test.describe('Homepage review reports', () => {
  // eslint-disable-next-line playwright/expect-expect -- the review helpers record soft expects
  test('accessibility (axe, WCAG 2.2 AA)', { tag: [Tags.a11y] }, async ({ page, homePage }) => {
    await homePage.open();
    await a11yChecks(a11y, page);
  });

  // eslint-disable-next-line playwright/expect-expect -- the review helpers record soft expects
  test('SEO basics', { tag: [Tags.regression] }, async ({ page }) => {
    const response = await page.goto('/');
    await seoChecks(seo, page, { response, forbidden: /3CE/i });
  });
});
