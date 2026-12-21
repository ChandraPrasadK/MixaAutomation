import { test, expect } from '@fixtures/testFixtures';
import { Tags } from '@utils/tags';
import { expectNoSeriousA11yViolations } from '@utils/assertions';
import type { Page } from '@playwright/test';
import type { ProductListingPage } from '@pages/ProductListingPage';

/**
 * PLP hero banner. Spec: Confluence WSFMIXA 961560850 (Mixa_PLP_Hero Banner).
 * Design: Figma MIXA_WEBSITE_V7 node 2147:7642 (frames 390, 768, 1024, 1440).
 * Story id and qTest ids are not known, so no story or qtest annotations yet.
 * Run against UAT (needs the saved session in .auth/sitecore.json):
 *   BASE_URL=https://uat-cm-mst-mixa04-eu-ce.wsf-e-loreal.com npx playwright test plp-hero-banner --project=chromium
 */
const PLP_PATH = '/en/all-products';

test.use({ storageState: '.auth/sitecore.json', locale: 'en-GB' });

// Figma values per breakpoint. Colors are the same in every frame.
const BLUE = 'rgb(0, 85, 183)';
const GREY_TEXT = 'rgb(83, 86, 90)';
const GREY_BANNER = 'rgb(234, 234, 236)';

const breakpoints = [
  { name: 'mobile 390', width: 390, height: 844, title: ['28px', '32px'], text: ['20px', '24px'] },
  { name: 'tablet 768', width: 768, height: 1024, title: ['28px', '32px'], text: ['18px', '28px'] },
  { name: 'desktop 1024', width: 1024, height: 800, title: ['28px', '32px'], text: ['18px', '28px'] },
  { name: 'desktop 1440', width: 1440, height: 900, title: ['48px', '56px'], text: ['20px', '24px'] },
];

async function openPlp(plpPage: ProductListingPage, page: Page): Promise<void> {
  await plpPage.open(PLP_PATH);
  await plpPage.cookieBanner.acceptButton.click({ timeout: 5_000 }).catch(() => undefined);
  // Close the country selector so it never covers the banner.
  await page
    .getByRole('button', { name: /^continue$/i })
    .first()
    .click({ timeout: 5_000 })
    .catch(() => undefined);
  await expect(plpPage.hero.title).toBeVisible();
}

test.describe('PLP hero banner', () => {
  test.beforeEach(async ({ plpPage, page }) => {
    await openPlp(plpPage, page);
  });

  test(
    'shows image, title and text at the top of the page',
    { tag: [Tags.regression] },
    async ({ plpPage }) => {
      const { hero } = plpPage;
      await expect(hero.container).toBeVisible();
      await expect(hero.image, 'banner image is displayed').toBeVisible();
      await expect(hero.description).toBeVisible();
      const loaded = await hero.image.evaluate(
        (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
      );
      expect(loaded, 'banner image loaded').toBe(true);
    },
  );

  test('title is the page name in uppercase', { tag: [Tags.regression] }, async ({ plpPage, page }) => {
    const { hero } = plpPage;
    await expect(hero.title).toHaveText('All Products');
    await expect(hero.title).toHaveCSS('text-transform', 'uppercase');
    await expect(page).toHaveTitle(/All Products/);
  });

  test('has one h1 only', { tag: [Tags.regression] }, async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  });

  test('banner image has alt text for accessibility', { tag: [Tags.a11y] }, async ({ plpPage }) => {
    // Spec item 2: alt text comes from the Media Library for the selected image.
    await expect(plpPage.hero.image).toHaveAttribute('alt', /\S/);
  });

  test('has no serious accessibility violations', { tag: [Tags.a11y] }, async ({ page }) => {
    await expectNoSeriousA11yViolations(page);
  });

  for (const bp of breakpoints) {
    test.describe(`Figma values at ${bp.name}`, () => {
      test.use({ viewport: { width: bp.width, height: bp.height } });

      test('title and text styles', { tag: [Tags.regression] }, async ({ plpPage }) => {
        const { hero } = plpPage;
        await expect(hero.title).toHaveCSS('color', BLUE);
        await expect(hero.title).toHaveCSS('font-size', bp.title[0]);
        await expect(hero.title).toHaveCSS('line-height', bp.title[1]);
        await expect(hero.title).toHaveCSS('letter-spacing', '-0.28px');
        await expect(hero.description).toHaveCSS('color', GREY_TEXT);
        await expect(hero.description).toHaveCSS('font-size', bp.text[0]);
        await expect(hero.description).toHaveCSS('line-height', bp.text[1]);
      });

      test('banner background', { tag: [Tags.regression] }, async ({ plpPage }) => {
        await expect(plpPage.hero.container).toHaveCSS('background-color', GREY_BANNER);
      });
    });
  }

  test.describe('Figma shape at 1440', () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test('banner corner radius is 20px', { tag: [Tags.regression] }, async ({ plpPage }) => {
      await expect(plpPage.hero.container).toHaveCSS('border-radius', '20px');
    });
  });

  test.describe('Figma size at 390', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test(
      'image 300px high above a grey claim box with 24px padding',
      { tag: [Tags.regression] },
      async ({ plpPage }) => {
        const { hero } = plpPage;
        const box = await hero.image.boundingBox();
        expect(box, 'image has a box').not.toBeNull();
        expect(Math.abs(box!.height - 300), `image height was ${box!.height}`).toBeLessThanOrEqual(2);
        await expect(hero.content).toHaveCSS('padding', '24px');
      },
    );
  });
});
