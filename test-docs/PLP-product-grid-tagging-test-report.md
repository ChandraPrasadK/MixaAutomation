# Test report - PLP Product Grid tagging (view_item_list, select_item)

- Date: 2026-12-16
- Environment: Sitecore INT (int-cm-mst-mixa04-eu-ce), Chromium (Playwright), desktop 1440x900, locale en-GB
- Test page: /en/all-products (page 1 and ?page=2)
- Requirement: Confluence WSFMIXA page 961563377, "Tagging - PLP_Product Grid" (status DONE). Local copy: requirements/tagging-plp-product-grid.md
- Automated spec: tests/plp/plp-product-grid-tagging.spec.ts (11 checks: 3 pass, 8 fail)
- How the evidence was made: each check reads window.dataLayer (read-only), then saves two screenshots in test-docs/evidence/plp-product-grid/:
  - `TAG-nn-ui.png`: the page at that moment.
  - `TAG-nn-datalayer.png`: the real dataLayer payload read from the page, with a timestamp and URL. Red lines are values that break the spec.
  The payload image is rendered in a separate blank tab from the captured data, so the site itself is not changed. It is not a DevTools screenshot.

## Summary

| ID | Check | Result |
|---|---|---|
| TAG-01 | No view_item_list at load for below-the-fold cards | PASS |
| TAG-02 | view_item_list envelope (event, category, action, label, product_info) | FAIL (DEF-01) |
| TAG-03 | `{ ecommerce: null }` pushed before view_item_list | FAIL (DEF-02) |
| TAG-04 | Mixa NON-DTC rules (omit price, currencyCode, dimension50; dimension35 present) | FAIL (DEF-03, DEF-04) |
| TAG-05 | dimension38 / dimension59 are numbers or omitted | FAIL (DEF-05) |
| TAG-06 | Identity fields (brand, id, lowercase, list, position) | FAIL (DEF-06, DEF-07) |
| TAG-07 | Products entering the viewport together are batched | FAIL (DEF-08) |
| TAG-08 | Every card impressed once per view, also after scrolling back | PASS |
| TAG-09 | select_item envelope and ecommerce.click structure | FAIL (DEF-09) |
| TAG-10 | select_item product coherent with the impression of the same card | FAIL (DEF-10) |
| TAG-11 | Pagination: page 2 fires its own view_item_list | PASS |

## Checks, expected and actual

### TAG-01 view_item_list not fired at load for below-the-fold cards - PASS
- Steps: open /en/all-products, accept cookies, close the country selector, do not scroll.
- Expected: no impression for a card below the fold (spec: "strictly on scroll / viewport visibility, never on pageload").
- Actual: 0 view_item_list entries at load. See OQ-01.
- Evidence: ![](evidence/plp-product-grid/TAG-01-datalayer.png)

### TAG-02 view_item_list envelope - FAIL
- Steps: scroll the page to the bottom in steps of 500px.
- Expected: event `nievent`, event_name `view_item_list`, eventCategory `Ecommerce`, eventAction `Product Impressions`, eventLabel `product selector page`, product_info = `name1::id1::name2::id2` (lowercase).
- Actual: event, event_name, eventCategory, eventAction and eventLabel are correct. `product_info` is missing on every view_item_list event.
- Evidence: ![](evidence/plp-product-grid/TAG-02-datalayer.png)
- Page: ![](evidence/plp-product-grid/TAG-02-ui.png)

### TAG-03 ecommerce reset before view_item_list - FAIL
- Steps: scroll to the bottom, read the entry before each view_item_list.
- Expected: `dataLayer.push({ ecommerce: null })` immediately before each view_item_list (spec: "Clear buffer then push").
- Actual: no `{ ecommerce: null }` entry exists in the dataLayer. The entry before the first view_item_list is OptanonLoaded / OneTrustGroupsUpdated.
- Evidence: ![](evidence/plp-product-grid/TAG-03-datalayer.png)

### TAG-04 Mixa NON-DTC rules - FAIL
- Steps: scroll to the bottom, inspect every impression.
- Expected: no `currencyCode`, `price`, `dimension50`. `dimension35` present (P1). `dimension36` = none, `dimension49` = not present, `dimension91` = none.
- Actual: `price`, `dimension50` and `ecommerce.currencyCode` are sent on every impression, and each holds the product name (currencyCode in upper case, for example "UREA CICA REPAIR"). `dimension35` is missing on every impression. The fixed dimensions 36, 49 and 91 are correct.
- Evidence: ![](evidence/plp-product-grid/TAG-04-datalayer.png)
- Note: the card markup does carry `data-tag-product-dimension35` (for example "400ml"), but it does not reach the dataLayer.

### TAG-05 dimension38 and dimension59 - FAIL
- Steps: scroll to the bottom, inspect every impression.
- Expected: dimension38 is a number and dimension59 an integer, both omitted when the product has 0 reviews (never 0, never text).
- Actual: both are sent on every impression and both hold the product name as text, for example `"dimension38": "urea cica repair"`. Position 1 has 0 reviews on the card and still sends both.
- Evidence: ![](evidence/plp-product-grid/TAG-05-datalayer.png)

### TAG-06 identity fields - FAIL
- Steps: scroll to the bottom, inspect every impression.
- Expected: brand `Mixa`, id = master SKU / EAN (digits), lowercase name / category / variant, list `list-result-range`, integer position.
- Actual: brand is `MIXA` (spec: `Mixa`). id is the text `none` for most products (only 2 of 11 on page 1 have a number). name, category, variant, list and position are correct.
- Evidence: ![](evidence/plp-product-grid/TAG-06-datalayer.png)

### TAG-07 batching - FAIL
- Steps: scroll once (700px) from the top.
- Expected: the products that become visible together are pushed in one view_item_list (spec: "Batch only the products currently becoming visible").
- Actual: 5 separate view_item_list events with 1 impression each (positions 3, 1, 4, 5, 2).
- Evidence: ![](evidence/plp-product-grid/TAG-07-datalayer.png)

### TAG-08 once per product per view - PASS
- Steps: scroll to the bottom, back to the top, and to the bottom again.
- Expected: each product is impressed once; all cards are covered.
- Actual: positions 1 to 11 each impressed once, no duplicates.
- Evidence: ![](evidence/plp-product-grid/TAG-08-datalayer.png)

### TAG-09 select_item structure - FAIL
- Steps: click the title link of card 2 (navigation is held back once so the dataLayer can be read; the link href is checked separately).
- Expected: `event: productClick`, event_name `select_item`, eventCategory `Ecommerce`, eventAction `Product Click`, eventLabel and product_info = `name::id`, `ecommerce.click.actionField.list` = `list-result-range`, `ecommerce.click.products` with 1 product, and `{ ecommerce: null }` before it.
- Actual: event, event_name, product_info and the product fields are present, and select_item fires once. But:
  - the keys are `action`, `category`, `label` instead of `eventAction`, `eventCategory`, `eventLabel`;
  - `list` and `products` sit at the top level, there is no `ecommerce.click` object;
  - list is `best-sellers`, not `list-result-range`;
  - there is no `{ ecommerce: null }` before it.
- Evidence: ![](evidence/plp-product-grid/TAG-09-datalayer.png)
- Page: ![](evidence/plp-product-grid/TAG-09-ui.png)

### TAG-10 select_item coherent with the impression - FAIL
- Steps: read the impression of card 2, click it, compare.
- Expected: same name, id, brand, category, variant, dimension35, dimension48; position, dimension38, dimension59 are numbers.
- Actual: name, id, category, variant and dimension48 match. brand differs (`MIXA` in the impression, `Mixa` in the click). dimension35 is in the click but not in the impression. position, dimension38 and dimension59 are text in the click ("2", "4.0", "13") and wrong text in the impression.
- Evidence: ![](evidence/plp-product-grid/TAG-10-datalayer.png)

### TAG-11 pagination - PASS
- Steps: scroll page 1, click Next, scroll page 2.
- Expected: page 2 fires its own view_item_list for page 2 products, without repeating page 1.
- Actual: 12 impressions for page 2 (positions 12 to 23), none repeated from page 1. The payload still has the defects above. See OQ-02 and OQ-03.
- Evidence: ![](evidence/plp-product-grid/TAG-11-datalayer.png)
- Page: ![](evidence/plp-product-grid/TAG-11-ui.png)

## Defects

| ID | Severity | Finding | Check |
|---|---|---|---|
| DEF-01 | High | view_item_list has no `product_info` (mandatory GA4 identifier). | TAG-02 |
| DEF-02 | Medium | No `{ ecommerce: null }` before view_item_list or select_item. Risk: stale ecommerce data merging in GA4. | TAG-03, TAG-09 |
| DEF-03 | High | `price`, `dimension50` and `ecommerce.currencyCode` are sent although Mixa NON-DTC must omit them. They hold the product name. | TAG-04 |
| DEF-04 | High | `dimension35` (P1, mandatory) is missing from every impression, although the card markup has it. | TAG-04 |
| DEF-05 | High | dimension38 and dimension59 hold the product name instead of rating and review count. They are also sent for a product with 0 reviews. | TAG-05 |
| DEF-06 | Medium | brand is `MIXA`, spec says `Mixa` (select_item sends `Mixa`, so the two events disagree). | TAG-06, TAG-10 |
| DEF-07 | Medium | id is `none` for most products. May be INT test data (no EAN authored); confirm. | TAG-06 |
| DEF-08 | Medium | One event per product instead of one batch per scroll step. | TAG-07 |
| DEF-09 | High | select_item payload shape differs from the spec: flat `action/category/label/list/products` instead of `eventAction/eventCategory/eventLabel` and `ecommerce.click.{actionField,products}`; list is `best-sellers`. Whether GTM still maps it to GA4 was not checked. | TAG-09 |
| DEF-10 | Medium | select_item sends position, dimension38 and dimension59 as text, and its values differ from the impression of the same card. | TAG-10 |

## Open questions

| ID | Finding |
|---|---|
| OQ-01 | The cards visible at load (first row) are not impressed until the first scroll. Spec says "fire on viewport visibility". Confirm whether cards already visible at load must fire without a scroll. |
| OQ-02 | Spec says "up to 10 products per page". INT shows 11 cards on page 1 and 12 on page 2. Likely test data; confirm. |
| OQ-03 | Page 2 positions continue from page 1 (12 to 23). Spec says "1-based position in the grid". Confirm whether position is per page or global. |
| OQ-04 | select_item list is `best-sellers` on /all-products. Confirm whether the list should depend on the PLP, or always be `list-result-range` as the spec says. |

## Not tested

- Filters and sort: no filter or sort control was found on /en/all-products (spec says impressions must reset after a filter).
- Zero-review omission: only one product with reviews (urea cica repair, 13) and one with 0 reviews (bouncy blur balm) were compared on the card; the other cards were not checked for their review count.
- Mobile and tablet viewports, other browsers, other markets and languages.
- The PDP after the click (navigation is held back so the PLP dataLayer can be read). The link href was checked.
- GTM / GA4 side: only the dataLayer push was checked, not what arrives in GA4 DebugView.

## How to run

```
BASE_URL=https://int-cm-mst-mixa04-eu-ce.wsf-e-loreal.com npx playwright test plp-product-grid-tagging --project=chromium
```

Needs a current Sitecore session (npm run sitecore:login). Running it again rewrites the screenshots in test-docs/evidence/plp-product-grid/.
