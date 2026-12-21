import { test, expect } from '@fixtures/testFixtures';
import { Tags } from '@utils/tags';
import { DataLayer, DataLayerEvent } from '@utils/dataLayer';

/**
 * Tagging for Ratings and Reviews. Spec: Confluence "Mixa_Tagging - Ratings and Reviews" (page 994086088).
 * Run against INT (needs the saved Sitecore session):
 *   BASE_URL=https://int-cm-mst-mixa04-eu-ce.wsf-e-loreal.com npx playwright test ratings-reviews-tagging --project=chromium
 * submit_review (successful submission) is NOT automated: it would create a real review on INT.
 */
const PDP_PATH =
  '/en/all-products/cheeks/highlighter-and-shading/urea-cica-repair-renewing-cream?variant=200ml';

test.use({ storageState: '.auth/sitecore.json', locale: 'en-GB' });

const COMMON = {
  event: 'uaevent',
  ecommerce: 'undefined',
  eventCategory: 'product detail page',
} as const;

function expectCommon(e: DataLayerEvent, eventName: string, productLabel: string): void {
  expect(e).toMatchObject({
    ...COMMON,
    event_name: eventName,
    eventLabel: productLabel,
    product_info: productLabel,
  });
  // CDMO: every string value is lowercase.
  for (const [key, value] of Object.entries(e)) {
    if (typeof value === 'string' && !key.startsWith('gtm.')) {
      expect(value, `${key} must be lowercase`).toBe(value.toLowerCase());
    }
  }
}

test.describe('Ratings and Reviews tagging', () => {
  let dl: DataLayer;
  let productLabel: string;

  test.beforeEach(async ({ page, pdpPage }) => {
    dl = new DataLayer(page);
    await pdpPage.open(PDP_PATH);

    // The consent banner loads late, so open() can miss it. Accept it, then close the location modal.
    // A banner that is already gone means open() accepted it, so a failed click here is fine.
    await pdpPage.cookieBanner.acceptButton.click({ timeout: 5_000 }).catch(() => undefined);
    await expect(page.locator('.onetrust-pc-dark-filter')).toBeHidden();
    const closeRedirect = page.locator('.redirect-options__close-btn');
    await closeRedirect.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined);
    if (await closeRedirect.isVisible()) await closeRedirect.click();

    const product = await dl.viewItemProduct();
    productLabel = `${product.name}::${product.id}`;
  });

  test(
    'read_review fires once when reviews are exposed, coherent with view_item',
    { tag: [Tags.regression] },
    async ({ pdpPage }) => {
      await pdpPage.reviews.container.scrollIntoViewIfNeeded();
      await expect.poll(async () => (await dl.named('read_review')).length).toBeGreaterThan(0);

      const events = await dl.named('read_review');
      expect(events, 'read_review must fire exactly once').toHaveLength(1);
      expect(events[0]).toMatchObject({ eventAction: 'read review' });
      expectCommon(events[0], 'read_review', productLabel);

      // Reviews exist, so dimension38 (average) and dimension59 (count) must be present on view_item.
      const product = await dl.viewItemProduct();
      expect(product.dimension38).toBeGreaterThan(0);
      expect(product.dimension59).toBeGreaterThan(0);
    },
  );

  test('write_review fires on click of Write Review', { tag: [Tags.regression] }, async ({ pdpPage }) => {
    await pdpPage.reviews.container.scrollIntoViewIfNeeded();
    const marker = await dl.mark();
    await pdpPage.reviews.writeReviewButton.click();

    await expect.poll(async () => (await dl.named('write_review', marker)).length).toBe(1);
    const [event] = await dl.named('write_review', marker);
    expect(event).toMatchObject({ eventAction: 'write review' });
    expectCommon(event, 'write_review', productLabel);
  });

  test('review_filter fires for a sort option', { tag: [Tags.regression] }, async ({ pdpPage }) => {
    await pdpPage.reviews.container.scrollIntoViewIfNeeded();
    const marker = await dl.mark();
    await pdpPage.reviews.sortButton.click();
    await pdpPage.reviews.sortOption('Lowest to Highest Rating').click();

    await expect.poll(async () => (await dl.named('review_filter', marker)).length).toBe(1);
    const [event] = await dl.named('review_filter', marker);
    const detail = 'reviews::sort::lowest to highest rating';
    expect(event).toMatchObject({ eventAction: detail, event_detail: detail });
    expectCommon(event, 'review_filter', productLabel);
  });

  test('review_filter fires for a star filter checkbox', { tag: [Tags.regression] }, async ({ pdpPage }) => {
    await pdpPage.reviews.container.scrollIntoViewIfNeeded();
    const marker = await dl.mark();
    await pdpPage.reviews.ratingFilters.nth(4).click();

    await expect.poll(async () => (await dl.named('review_filter', marker)).length).toBe(1);
    const [event] = await dl.named('review_filter', marker);
    expect(event).toMatchObject({
      eventAction: 'reviews::filter::5 star',
      event_detail: 'reviews::filter::5 star',
    });
    expectCommon(event, 'review_filter', productLabel);
  });

  test('review_filter fires for a rating snapshot row', { tag: [Tags.regression] }, async ({ pdpPage }) => {
    await pdpPage.reviews.container.scrollIntoViewIfNeeded();
    const marker = await dl.mark();
    await pdpPage.reviews.snapshotRows.nth(1).click();

    await expect.poll(async () => (await dl.named('review_filter', marker)).length).toBe(1);
    const [event] = await dl.named('review_filter', marker);
    expect(event).toMatchObject({
      eventAction: 'reviews::filter::4 star',
      event_detail: 'reviews::filter::4 star',
    });
    expectCommon(event, 'review_filter', productLabel);
  });

  test(
    'submit_review does not fire when the form fails validation, and no PII is pushed',
    { tag: [Tags.regression] },
    async ({ page, pdpPage }) => {
      await pdpPage.reviews.container.scrollIntoViewIfNeeded();
      await pdpPage.reviews.writeReviewButton.click();
      const form = page.locator('[role=dialog]', { hasText: 'Overall Rating' });
      await expect(form).toBeVisible();

      const marker = await dl.mark();
      await form.getByRole('button', { name: 'Post Your Review' }).click();
      await expect(form).toContainText(/required|mandatory|please/i);

      expect(await dl.named('submit_review', marker), 'no submit_review on validation error').toHaveLength(0);
      const pushed = JSON.stringify(await dl.since(marker));
      expect(pushed).not.toMatch(/@[a-z0-9-]+\./i); // no email address
    },
  );
});
