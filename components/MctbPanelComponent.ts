import { Locator } from '@playwright/test';
import { BaseComponent } from './BaseComponent';

/** RefApp Multiple Click To Buy (MCTB) retailer selection panel. Root: the dialog element. */
export class MctbPanelComponent extends BaseComponent {
  readonly closeButton: Locator = this.root.getByRole('button', { name: 'Close' });
  readonly retailerLinks: Locator = this.root.getByRole('link');
  readonly heading: Locator = this.root.locator('#modal-heading');
}
