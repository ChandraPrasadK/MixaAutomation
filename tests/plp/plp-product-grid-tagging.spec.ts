import { test, expect } from '@fixtures/testFixtures';
import { Tags } from '@utils/tags';
import { DataLayer, DataLayerEvent } from '@utils/dataLayer';
import { saveEvidence } from '@utils/evidence';
import type { Page } from '@playwright/test';
import type { ProductListingPage } from '@pages/ProductListingPage';

/**
 * Tagging for the PLP product grid. Spec: Confluence WSFMIXA 961563377 (Tagging - PLP_Product Grid).
 * Local copy: requirements/tagging-plp-product-grid.md
 * Run against INT (needs the saved Sitecore session):
 *   BASE_URL=https://int-cm-mst-mixa04-eu-ce.wsf-e-loreal.com npx playwright test plp-product-grid-tagging --project=chromium
 * Evidence (screenshots of the page and of the real dataLayer payload) is written to
 * test-docs/evidence/plp-product-grid/ before each assertion, so it exists for passes and failures.
 */
const PLP_PATH = '/en/all-products';
const FOLDER = 'plp-product-grid';

test.use({ storageState: '.auth/sitecore.json', locale: 'en-GB', viewport: { width: 1440, height: 900 } });

type Product = Record<string, unknown>;

const impressionsOf = (events: DataLayerEvent[]): Product[] =>
  events.flatMap((e) => (e.ecommerce as { impressions?: Product[] } | null)?.impressions ?? []);

const isLower = (v: unknown): boolean => typeof v === 'string' && v === v.toLowerCase();

async function openPlp(plpPage: ProductListingPage, page: Page, path = PLP_PATH): Promise<void> {
  await plpPage.open(path);
  // The consent banner and the country selector load late; close both so they never cover the grid.
  await plpPage.cookieBanner.acceptButton.click({ timeout: 5_000 }).catch(() => undefined);
  await expect(page.locator('.onetrust-pc-dark-filter')).toBeHidden();
  const closeRedirect = page.locator('.redirect-options__close-btn');
  await closeRedirect.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined);
  if (await closeRedirect.isVisible()) await closeRedirect.click();
  await expect(plpPage.cards.first()).toBeVisible();
}

/** Scroll the page down in steps, the way a visitor would, until the bottom. */
async function scrollToBottom(page: Page): Promise<void> {
  const marker = (await page.evaluate('(window.dataLayer || []).length')) as number;
  for (let i = 0; i < 30; i++) {
    const atBottom = (await page.evaluate(
      'window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2',
    )) as boolean;
    if (atBottom) break;
    const before = (await page.evaluate('window.scrollY')) as number;
    await page.mouse.wheel(0, 500);
    await expect
      .poll(async () => (await page.evaluate('window.scrollY')) as number, { timeout: 5_000 })
      .not.toBe(before);
  }
  await expect
    .poll(
      async () =>
        (await page.evaluate(
          `(window.dataLayer || []).slice(${marker}).some((event) => event.event_name === 'view_item_list')`,
        )) as boolean,
      { timeout: 10_000 },
    )
    .toBe(true);
}

test.describe('PLP product grid tagging', () => {
  let dl: DataLayer;

  test.beforeEach(async ({ page, plpPage }) => {
    dl = new DataLayer(page);
    await openPlp(plpPage, page);
  });

  test(
    'TAG-01 view_item_list is not fired at load for cards below the fold',
    { tag: [Tags.regression] },
    async ({ page, plpPage }) => {
      const events = await dl.named('view_item_list');
      await saveEvidence(page, {
        folder: FOLDER,
        id: 'TAG-01',
        title: `TAG-01 view_item_list entries at page load (before any scroll): ${events.length}`,
        payload: events,
      });

      for (const p of impressionsOf(events)) {
        const box = await plpPage.cards.nth(Number(p.position) - 1).boundingBox();
        expect.soft(box?.y ?? Infinity, `position ${String(p.position)} is below the fold`).toBeLessThan(900);
      }
    },
  );

  test('TAG-02 view_item_list envelope matches the spec', { tag: [Tags.regression] }, async ({ page }) => {
    await scrollToBottom(page);
    const events = await dl.named('view_item_list');
    expect(events.length, 'view_item_list must fire after scrolling').toBeGreaterThan(0);
    await saveEvidence(page, {
      folder: FOLDER,
      id: 'TAG-02',
      title: 'TAG-02 first view_item_list after scroll (envelope fields)',
      payload: { first_of: events.length, ...events[0] },
      highlight: /"(eventLabel|product_info)"/,
    });

    for (const e of events) {
      expect.soft(e).toMatchObject({
        event: 'nievent',
        event_name: 'view_item_list',
        eventCategory: 'Ecommerce',
        eventAction: 'Product Impressions',
        eventLabel: 'product selector page',
      });
      // product_info = lowercase name::id pairs of the visible products, joined by ::
      expect.soft(e.product_info, 'product_info is missing').toBeTruthy();
      if (typeof e.product_info === 'string') {
        expect.soft(isLower(e.product_info), 'product_info must be lowercase').toBe(true);
        const pairs = impressionsOf([e]).map((p) => `${String(p.name)}::${String(p.id)}`);
        expect.soft(e.product_info).toBe(pairs.join('::'));
      }
    }
  });

  test(
    'TAG-03 ecommerce buffer is cleared before view_item_list',
    { tag: [Tags.regression] },
    async ({ page }) => {
      await scrollToBottom(page);
      const all = await dl.since(0);
      const idx = all.flatMap((e, i) => (e.event_name === 'view_item_list' ? [i] : []));
      expect(idx.length).toBeGreaterThan(0);
      const first = idx[0];
      await saveEvidence(page, {
        folder: FOLDER,
        id: 'TAG-03',
        title: `TAG-03 dataLayer entries around the first view_item_list (index ${first}); expected { ecommerce: null } right before it`,
        payload: all.slice(Math.max(0, first - 2), first + 1),
        highlight: /"event_name": "view_item_list"/,
      });

      for (const i of idx) {
        const previous = all[i - 1];
        expect
          .soft(previous && 'ecommerce' in previous && previous.ecommerce === null, `entry before #${i}`)
          .toBe(true);
      }
    },
  );

  test(
    'TAG-04 Mixa NON-DTC rules: no price, currencyCode or dimension50; dimension35 and fixed dimensions present',
    { tag: [Tags.regression] },
    async ({ page }) => {
      await scrollToBottom(page);
      const events = await dl.named('view_item_list');
      const products = impressionsOf(events);
      expect(products.length).toBeGreaterThan(0);
      await saveEvidence(page, {
        folder: FOLDER,
        id: 'TAG-04',
        title: 'TAG-04 view_item_list: Mixa NON-DTC rules (price, currencyCode, dimension50 must be omitted)',
        payload: events[0],
        highlight: /"(price|currencyCode|dimension50)"/,
      });

      for (const e of events) {
        expect
          .soft(Object.keys((e.ecommerce as object) ?? {}), 'ecommerce.currencyCode')
          .not.toContain('currencyCode');
      }
      for (const p of products) {
        const at = `position ${String(p.position)}`;
        expect.soft('price' in p, `${at}: price must be omitted`).toBe(false);
        expect.soft('dimension50' in p, `${at}: dimension50 must be omitted`).toBe(false);
        expect.soft(p.dimension35, `${at}: dimension35 is mandatory`).toBeTruthy();
        expect.soft(p.dimension36, at).toBe('none');
        expect.soft(p.dimension49, at).toBe('not present');
        expect.soft(p.dimension91, at).toBe('none');
      }
    },
  );

  test(
    'TAG-05 dimension38 and dimension59 are numbers, or omitted (never 0 or text)',
    { tag: [Tags.regression] },
    async ({ page }) => {
      await scrollToBottom(page);
      const events = await dl.named('view_item_list');
      const products = impressionsOf(events);
      expect(products.length).toBeGreaterThan(0);
      await saveEvidence(page, {
        folder: FOLDER,
        id: 'TAG-05',
        title: 'TAG-05 view_item_list: rating (dimension38) and review count (dimension59)',
        payload: events.slice(0, 2),
        highlight: /"dimension(38|59)"/,
      });

      for (const p of products) {
        const at = `position ${String(p.position)}`;
        if ('dimension38' in p) {
          expect.soft(typeof p.dimension38, `${at}: dimension38 must be a number`).toBe('number');
          expect.soft(p.dimension38, `${at}: never 0`).not.toBe(0);
        }
        if ('dimension59' in p) {
          expect.soft(Number.isInteger(p.dimension59), `${at}: dimension59 must be an integer`).toBe(true);
          expect.soft(p.dimension59, `${at}: never 0`).not.toBe(0);
        }
      }
    },
  );

  test(
    'TAG-06 impression identity fields: name, id, brand, category, variant, list, position',
    { tag: [Tags.regression] },
    async ({ page }) => {
      await scrollToBottom(page);
      const events = await dl.named('view_item_list');
      const products = impressionsOf(events);
      expect(products.length).toBeGreaterThan(0);
      await saveEvidence(page, {
        folder: FOLDER,
        id: 'TAG-06',
        title: 'TAG-06 view_item_list: identity fields of the first impressions',
        payload: products.slice(0, 4),
        highlight: /"(id|brand)"/,
      });

      for (const p of products) {
        const at = `position ${String(p.position)}`;
        expect.soft(p.brand, `${at}: brand`).toBe('Mixa');
        expect.soft(String(p.id), `${at}: id must be the master SKU / EAN`).toMatch(/^\d+$/);
        expect.soft(isLower(p.name), `${at}: name lowercase`).toBe(true);
        expect.soft(isLower(p.category), `${at}: category lowercase`).toBe(true);
        expect.soft(isLower(p.variant), `${at}: variant lowercase`).toBe(true);
        expect.soft(p.list, at).toBe('list-result-range');
        expect.soft(Number.isInteger(p.position), `${at}: position is an integer`).toBe(true);
      }
    },
  );

  test(
    'TAG-07 products entering the viewport together are batched in one view_item_list',
    { tag: [Tags.regression] },
    async ({ page }) => {
      const marker = await dl.mark();
      await page.mouse.wheel(0, 700);
      await expect
        .poll(async () => (await dl.named('view_item_list', marker)).length, { timeout: 10_000 })
        .toBeGreaterThan(0);
      const events = await dl.named('view_item_list', marker);
      expect(events.length, 'view_item_list must fire after the first scroll').toBeGreaterThan(0);
      const sizes = events.map((e) => impressionsOf([e]).length);
      await saveEvidence(page, {
        folder: FOLDER,
        id: 'TAG-07',
        title: `TAG-07 one scroll step: ${events.length} view_item_list events, impressions per event = [${sizes.join(', ')}]`,
        payload: events.map((e) => ({
          event_name: e.event_name,
          product_info: e.product_info,
          impressions: impressionsOf([e]).map((p) => ({ position: p.position, name: p.name })),
        })),
        highlight: /"position"/,
      });

      expect(Math.max(...sizes), 'at least one event must carry several products').toBeGreaterThan(1);
    },
  );

  test(
    'TAG-08 every card is impressed once per view, also after scrolling back up',
    { tag: [Tags.regression] },
    async ({ page, plpPage }) => {
      await scrollToBottom(page);
      await page.evaluate('window.scrollTo(0, 0)');
      await expect.poll(async () => (await page.evaluate('window.scrollY')) as number).toBe(0);
      await scrollToBottom(page);

      const events = await dl.named('view_item_list');
      const positions = impressionsOf(events).map((p) => Number(p.position));
      const total = await plpPage.cards.count();
      const duplicates = positions.filter((p, i) => positions.indexOf(p) !== i);
      await saveEvidence(page, {
        folder: FOLDER,
        id: 'TAG-08',
        title: `TAG-08 positions impressed after scroll down, up and down: [${positions.join(', ')}] (cards on page: ${total})`,
        payload: { cardsOnPage: total, impressedPositions: positions, duplicates },
        highlight: duplicates.length ? /"duplicates"/ : undefined,
      });

      expect.soft(duplicates, 'a product must not be impressed twice in the same view').toEqual([]);
      expect
        .soft([...new Set(positions)].sort((a, b) => a - b))
        .toEqual(Array.from({ length: total }, (_, i) => i + 1));
    },
  );

  test(
    'TAG-09 select_item envelope and ecommerce.click structure match the spec',
    { tag: [Tags.regression] },
    async ({ page, plpPage }) => {
      await scrollToBottom(page);
      const card = plpPage.cards.nth(1);
      await card.scrollIntoViewIfNeeded();
      const link = card.locator('a').first();
      const href = await link.getAttribute('href');
      const marker = await dl.mark();
      // Stop the navigation once, so the dataLayer of this page can still be read. The href is checked below.
      await page.evaluate(
        "document.addEventListener('click', (e) => e.preventDefault(), { capture: true, once: true })",
      );
      await link.click();
      await expect.poll(async () => (await dl.named('select_item', marker)).length).toBeGreaterThan(0);

      const since = await dl.since(marker);
      const events = since.filter((e) => e.event_name === 'select_item');
      await saveEvidence(page, {
        folder: FOLDER,
        id: 'TAG-09',
        title: 'TAG-09 select_item after clicking card 2 (entries pushed by the click)',
        payload: since.filter((e) => e.event_name === 'select_item' || 'ecommerce' in e),
        highlight: /"(action|category|label|list|products)"|"event": "productClick"/,
      });

      expect(href, 'card link leads to a PDP').toMatch(/\/en\/all-products\/.+/);
      expect(events, 'select_item must fire exactly once').toHaveLength(1);
      const [e] = events;
      expect.soft(e).toMatchObject({
        event: 'productClick',
        event_name: 'select_item',
        eventCategory: 'Ecommerce',
        eventAction: 'Product Click',
      });
      const click = (
        e.ecommerce as { click?: { actionField?: { list?: string }; products?: Product[] } } | null
      )?.click;
      expect.soft(click?.actionField?.list, 'ecommerce.click.actionField.list').toBe('list-result-range');
      expect.soft(click?.products?.length, 'ecommerce.click.products must hold 1 product').toBe(1);
      const previous = since[since.indexOf(e) - 1];
      expect
        .soft(
          previous && 'ecommerce' in previous && previous.ecommerce === null,
          'ecommerce reset before select_item',
        )
        .toBe(true);
    },
  );

  test(
    'TAG-10 select_item product is coherent with the impression of the same card',
    { tag: [Tags.regression] },
    async ({ page, plpPage }) => {
      await scrollToBottom(page);
      const impression = impressionsOf(await dl.named('view_item_list')).find((p) => p.position === 2);
      const card = plpPage.cards.nth(1);
      await card.scrollIntoViewIfNeeded();
      const marker = await dl.mark();
      await page.evaluate(
        "document.addEventListener('click', (e) => e.preventDefault(), { capture: true, once: true })",
      );
      await card.locator('a').first().click();
      await expect.poll(async () => (await dl.named('select_item', marker)).length).toBeGreaterThan(0);

      const [e] = await dl.named('select_item', marker);
      const clicked = ((e.ecommerce as { click?: { products?: Product[] } } | null)?.click?.products?.[0] ??
        (e.products as Product[] | undefined)?.[0]) as Product | undefined;
      await saveEvidence(page, {
        folder: FOLDER,
        id: 'TAG-10',
        title: 'TAG-10 select_item product (clicked) vs view_item_list impression (same card, position 2)',
        payload: { impression, clicked, eventLabel: e.eventLabel ?? e.label, product_info: e.product_info },
        highlight: /"(position|dimension38|dimension59)"/,
      });

      expect(impression, 'card 2 must have been impressed').toBeTruthy();
      expect(clicked, 'select_item must carry the clicked product').toBeTruthy();
      for (const key of ['name', 'id', 'brand', 'category', 'variant', 'dimension35', 'dimension48']) {
        expect.soft(clicked?.[key], key).toBe(impression?.[key]);
      }
      expect.soft(Number(clicked?.position), 'position is an integer').toBe(2);
      expect.soft(typeof clicked?.position, 'position type').toBe('number');
      expect.soft(typeof clicked?.dimension38, 'dimension38 type').toBe('number');
      expect.soft(typeof clicked?.dimension59, 'dimension59 type').toBe('number');
      expect.soft(e.eventLabel, 'eventLabel').toBe(`${String(clicked?.name)}::${String(clicked?.id)}`);
    },
  );

  test(
    'TAG-11 pagination: page 2 fires its own view_item_list for page 2 products',
    { tag: [Tags.regression] },
    async ({ page, plpPage }) => {
      await scrollToBottom(page);
      const page1Names = impressionsOf(await dl.named('view_item_list')).map((p) => p.name);
      await page.evaluate('window.__page1 = true');
      const marker = await dl.mark();
      await plpPage.pagination.next.click();
      await expect(page).toHaveURL(/page=2/);
      await expect(plpPage.cards.first()).toBeVisible();
      await scrollToBottom(page);
      // A full page load starts a new dataLayer, so then everything in it belongs to page 2.
      const reloaded = !(await page.evaluate('window.__page1 === true'));
      const from = reloaded ? 0 : marker;

      const events = await dl.named('view_item_list', from);
      const products = impressionsOf(events);
      await saveEvidence(page, {
        folder: FOLDER,
        id: 'TAG-11',
        title: `TAG-11 page 2: ${products.length} impressions, positions [${products.map((p) => String(p.position)).join(', ')}]`,
        payload: products.map((p) => ({ position: p.position, name: p.name, id: p.id })),
      });

      expect(products.length, 'page 2 must fire view_item_list').toBeGreaterThan(0);
      for (const p of products) {
        expect
          .soft(page1Names, `page 1 product ${String(p.name)} re-reported on page 2`)
          .not.toContain(p.name);
      }
    },
  );
});
