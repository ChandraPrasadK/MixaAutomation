import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { PlpHeroBannerComponent } from '@components/PlpHeroBannerComponent';
import { FiltersPanelComponent } from '@components/FiltersPanelComponent';
import { ProductCardComponent } from '@components/ProductCardComponent';

export class ProductListingPage extends BasePage {
  readonly hero: PlpHeroBannerComponent;
  readonly filters: FiltersPanelComponent;
  readonly cards: Locator;

  constructor(page: Page) {
    super(page);
    this.hero = new PlpHeroBannerComponent(page.locator('.mixa-plp__header .hero-banner'));
    this.filters = new FiltersPanelComponent(page.getByTestId('filters-panel'));
    this.cards = page.locator('.mixa-product-card');
  }

  productCard(index = 0): ProductCardComponent {
    return new ProductCardComponent(this.cards.nth(index));
  }

  readonly pagination = {
    next: this.page.locator('.mixa-grid-pagination__button--next'),
  };

  async open(path: string): Promise<void> {
    await this.goto(path);
  }
}
