import { test, expect } from '@fixtures/testFixtures';
import { Tags } from '@utils/tags';
import { DataLayer } from '@utils/dataLayer';
import { MctbPanelComponent } from '@components/MctbPanelComponent';

/**
 * MCTB retailer selection panel. Specs (Confluence, space WSFMIXA):
 *   Accessibility 994086036, Tagging 994086038. SEO 994086037 is marked not applicable, so no SEO test.
 * Run against INT (needs the saved Sitecore session):
 *   BASE_URL=https://int-cm-mst-mixa04-eu-ce.wsf-e-loreal.com npx playwright test mctb-retailer-panel --project=chromium
 * Retailer sites are blocked in the browser; only the redirect is checked, never the external page.
 */
const PDP_PATH =
  '/en/all-products/cheeks/highlighter-and-shading/urea-cica-repair-renewing-cream?variant=200ml';

test.use({ storageState: '.auth/sitecore.json', locale: 'en-GB' });

test.describe('MCTB retailer selection panel', () => {
  let dl: DataLayer;
  let panel: MctbPanelComponent;

  test.beforeEach(async ({ page, pdpPage }) => {
    dl = new DataLayer(page);
    panel = new MctbPanelComponent(page.locator('.rfp-mctb-commerceConnector__layout-right[role=dialog]'));
    await page.context().route(/amazon\./, (route) => route.abort());
    await pdpPage.open(PDP_PATH);

    // The consent banner loads late; a banner already gone means open() accepted it.
    await pdpPage.cookieBanner.acceptButton.click({ timeout: 5_000 }).catch(() => undefined);
    await expect(page.locator('.onetrust-pc-dark-filter')).toBeHidden();
    const closeRedirect = page.locator('.redirect-options__close-btn');
    await closeRedirect.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined);
    if (await closeRedirect.isVisible()) await closeRedirect.click();
  });

  const buyNow = (page: import('@playwright/test').Page) =>
    page.locator('button.rfp-mctb-common-buynow').first();

  async function openPanel(page: import('@playwright/test').Page): Promise<void> {
    await buyNow(page).focus();
    await page.keyboard.press('Enter');
    await expect(panel.container).toBeVisible();
  }

  test.describe('Accessibility (994086036)', () => {
    test('is a modal dialog with an accessible name', { tag: [Tags.a11y] }, async ({ page }) => {
      await openPanel(page);
      await expect(panel.container).toHaveAttribute('role', 'dialog');
      await expect(panel.container).toHaveAttribute('aria-modal', 'true');
      await expect(panel.container, 'dialog needs aria-labelledby').toHaveAttribute('aria-labelledby', /.+/);
      await expect(panel.heading, 'aria-labelledby target must exist and have text').not.toBeEmpty();
    });

    test('moves focus into the panel and traps it', { tag: [Tags.a11y] }, async ({ page }) => {
      await openPanel(page);
      const inside = () => panel.container.evaluate((d) => d.contains(document.activeElement));
      expect(await inside(), 'focus moves into the panel on open').toBe(true);
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Tab');
        expect(await inside(), `Tab #${i + 1} stays inside`).toBe(true);
      }
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Shift+Tab');
        expect(await inside(), `Shift+Tab #${i + 1} stays inside`).toBe(true);
      }
    });

    test(
      'closes with Escape and returns focus to the Buy now button',
      { tag: [Tags.a11y] },
      async ({ page }) => {
        await openPanel(page);
        await page.keyboard.press('Escape');
        await expect(panel.container).toBeHidden();
        await expect(buyNow(page)).toBeFocused();
      },
    );

    test(
      'close button has an accessible name, works, and returns focus',
      { tag: [Tags.a11y] },
      async ({ page }) => {
        await openPanel(page);
        await expect(panel.closeButton).toHaveAccessibleName('Close');
        await panel.closeButton.click();
        await expect(panel.container).toBeHidden();
        await expect(buyNow(page)).toBeFocused();
      },
    );

    test('shows a visible keyboard focus indicator', { tag: [Tags.a11y] }, async ({ page }) => {
      await openPanel(page);
      await panel.closeButton.focus();
      await expect(panel.closeButton).toBeFocused();
      const outline = await panel.closeButton.evaluate((e) => {
        const s = getComputedStyle(e);
        return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
      });
      expect(outline.style).not.toBe('none');
      expect(outline.width).toBeGreaterThan(0);
    });

    test('hides background content from assistive technology', { tag: [Tags.a11y] }, async ({ page }) => {
      await openPanel(page);
      // Any ancestor-level sibling of the dialog branch must be aria-hidden or inert.
      const unhidden = await panel.container.evaluate((d) => {
        const out: string[] = [];
        for (let node: Element | null = d; node && node !== document.body; node = node.parentElement) {
          for (const sib of Array.from(node.parentElement?.children ?? [])) {
            if (sib === node || ['SCRIPT', 'STYLE'].includes(sib.tagName)) continue;
            if (sib.getAttribute('aria-hidden') !== 'true' && !sib.hasAttribute('inert')) {
              out.push(`${sib.tagName}.${sib.className}`.slice(0, 50));
            }
          }
        }
        return out;
      });
      const main = page.locator('main');
      const mainHidden =
        (await main.getAttribute('aria-hidden')) === 'true' || (await main.getAttribute('inert')) !== null;
      expect(
        mainHidden || unhidden.length === 0,
        `background not hidden: ${unhidden.slice(0, 5).join(', ')}`,
      ).toBe(true);
    });
  });

  test.describe('Tagging (994086038)', () => {
    test('buy_now fires when the panel opens', { tag: [Tags.regression] }, async ({ page }) => {
      const marker = await dl.mark();
      await openPanel(page);
      await expect.poll(async () => (await dl.named('buy_now', marker)).length).toBe(1);
      const [event] = await dl.named('buy_now', marker);
      const product = await dl.viewItemProduct();
      const label = `${product.name}::${product.id}`;
      expect(event).toMatchObject({
        event: 'uaevent',
        event_name: 'buy_now',
        ecommerce: 'undefined',
        eventCategory: 'Ecommerce',
        eventAction: 'click to buy',
        eventLabel: label,
        product_info: label,
      });
      expect(label, 'label must be lowercase').toBe(label.toLowerCase());
    });

    test(
      'add_to_cart fires on retailer click with the full product',
      { tag: [Tags.regression] },
      async ({ page }) => {
        await openPanel(page);
        const marker = await dl.mark();
        const popupPromise = page.waitForEvent('popup', { timeout: 5_000 }).catch(() => null);
        await panel.retailerLinks.first().click();
        await popupPromise;

        await expect.poll(async () => (await dl.named('add_to_cart', marker)).length).toBe(1);
        const entries = await dl.since(marker);
        const index = entries.findIndex((e) => e.event_name === 'add_to_cart');
        expect(
          entries.slice(0, index).some((e) => 'ecommerce' in e && e.ecommerce === null),
          'dataLayer.push({ ecommerce: null }) must come before add_to_cart',
        ).toBe(true);

        const event = entries[index] as Record<string, unknown>;
        const view = await dl.viewItemProduct();
        const label = `${view.name}::${view.id}`;
        expect(event).toMatchObject({
          event: 'addToCart',
          event_name: 'add_to_cart',
          eventCategory: 'Ecommerce',
          eventAction: 'redirection::amazon',
          eventLabel: label,
          product_info: label,
          step: 'redirection',
          store_name: 'amazon',
        });

        const products = (event.ecommerce as { add: { products: Record<string, unknown>[] } }).add.products;
        expect(products).toHaveLength(1);
        expect(products[0]).toMatchObject({
          name: view.name,
          id: view.id,
          brand: 'Mixa',
          category: view.category,
          quantity: 1,
          dimension36: 'none',
          dimension49: 'not present',
          dimension91: 'none',
        });
        expect(products[0].variant, 'variant matches dimension35').toBe(products[0].dimension35);
        expect(products[0].dimension38, 'rating present and not 0').toBeGreaterThan(0);
        expect(products[0].dimension59, 'review count present and not 0').toBeGreaterThan(0);
      },
    );

    test('closing the panel is not tracked', { tag: [Tags.regression] }, async ({ page }) => {
      await openPanel(page);
      const marker = await dl.mark();
      await page.keyboard.press('Escape');
      await expect(panel.container).toBeHidden();
      await openPanel(page);
      const afterReopen = await dl.mark();
      await panel.closeButton.click();
      await expect(panel.container).toBeHidden();
      const tracked = (await dl.since(marker)).filter(
        (e) => e.event === 'uaevent' || e.event === 'addToCart',
      );
      // Only the buy_now from re-opening is allowed; nothing may fire on the two closes.
      expect(tracked.map((e) => e.event_name)).toEqual(['buy_now']);
      expect((await dl.since(afterReopen)).filter((e) => e.event_name)).toHaveLength(0);
    });
  });
});
