import { Locator } from '@playwright/test';
import { BaseComponent } from './BaseComponent';

/** RefApp Ratings & Reviews widget (Mixa CSS only). Root: .reviews-container */
export class RatingsReviewsComponent extends BaseComponent {
  readonly writeReviewButton: Locator = this.root.getByRole('button', { name: 'Write Review' });
  readonly sortButton: Locator = this.root.locator('[aria-label^="Sort the results"]');
  /** Star filters ("1 Star" .. "5 Star"); the checkbox itself is hidden, so use its label. */
  readonly ratingFilters: Locator = this.root.locator('.rfp-ratings-promoted-checkbox label');
  readonly snapshotRows: Locator = this.root.locator('li.rfp-rr-rating-snapshot-153-or');
  readonly summary: Locator = this.root.locator('.rfp-avg-rating-or').first();

  sortOption(name: string): Locator {
    return this.root.locator('[class*="most-ratings-list"] li', { hasText: name }).first();
  }
}
