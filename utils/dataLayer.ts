import { Page } from '@playwright/test';

export type DataLayerEvent = Record<string, unknown>;

/** Read-only helpers for the GTM dataLayer. They never push or modify anything. */
export class DataLayer {
  constructor(private readonly page: Page) {}

  /** Number of entries now; use it as a marker before an action. */
  async mark(): Promise<number> {
    return this.page.evaluate('(window.dataLayer || []).length') as Promise<number>;
  }

  /** All entries pushed after the marker. */
  async since(marker: number): Promise<DataLayerEvent[]> {
    return this.page.evaluate(
      `JSON.parse(JSON.stringify((window.dataLayer || []).slice(${marker})))`,
    ) as Promise<DataLayerEvent[]>;
  }

  /** uaevent / nievent entries with the given event_name, pushed after the marker. */
  async named(eventName: string, marker = 0): Promise<DataLayerEvent[]> {
    const all = await this.since(marker);
    return all.filter((e) => e.event_name === eventName);
  }

  /** The first view_item product (ecommerce detail), used as the reference product. */
  async viewItemProduct(): Promise<Record<string, unknown>> {
    const [viewItem] = await this.named('view_item');
    const ecommerce = viewItem?.ecommerce as { detail?: { products?: Record<string, unknown>[] } };
    const product = ecommerce?.detail?.products?.[0];
    if (!product) throw new Error('view_item with ecommerce.detail.products[0] not found in dataLayer');
    return product;
  }
}
