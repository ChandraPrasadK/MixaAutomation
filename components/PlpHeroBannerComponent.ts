import { Locator } from '@playwright/test';
import { BaseComponent } from './BaseComponent';

// PLP hero banner (spec 961560850). Locators verified on UAT /en/all-products.
export class PlpHeroBannerComponent extends BaseComponent {
  readonly image: Locator = this.root.locator('.hero-banner__image-container img');
  readonly content: Locator = this.root.locator('.hero-banner__content');
  readonly title: Locator = this.root.getByRole('heading', { level: 1 });
  readonly description: Locator = this.root.locator('.hero-banner__description');
}
