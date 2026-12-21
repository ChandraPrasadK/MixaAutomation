# Defect drafts - PLP Product Grid tagging

Plain ASCII, ready to paste into ServiceNow. Attach the screenshots listed under each bug.
Screenshot folder: test-docs/evidence/plp-product-grid/
Spec: Confluence WSFMIXA 961563377 "Tagging - PLP_Product Grid". Full report: test-docs/PLP-product-grid-tagging-test-report.md

======================================================================
BUG A
======================================================================

Short description:
[BUG] PLP Product Grid tagging - view_item_list payload does not match the tagging spec

Testing type: Testing

Description
The view_item_list (product impressions) event pushed on the PLP does not match the Confluence spec "Tagging - PLP_Product Grid" (page 961563377, status DONE).

Scope: the defects are the same for every product in the grid, because one implementation builds all impressions. "Urea Cica Repair" is used as the reference product, because it is the only product on the page with complete data (id 824628674, rating 4 stars, 13 reviews, variant 400ml). The other products on INT carry placeholder data (for example id "none"), so only this product is used to prove each defect. The placeholder ids are NOT part of this bug.

What is wrong (all seen on Urea Cica Repair, position 2):
1. product_info (mandatory GA4 product identifier) is missing.
2. No dataLayer.push({ ecommerce: null }) is pushed before the event, so the ecommerce buffer is never cleared.
3. price, dimension50 and ecommerce.currencyCode are sent, although the Mixa NON-DTC rule says to omit them. They hold the product name, and currencyCode is in upper case.
4. dimension35 (product size, P1 mandatory) is missing. The card markup has it (data-tag-product-dimension35 = "400ml"), so the value exists on the page but is not pushed.
5. dimension38 (rating) and dimension59 (review count) hold the product name as text instead of a number. A product with 0 reviews also sends both, where the spec says to omit them.
6. brand is "MIXA" but the spec says "Mixa". The select_item event for the same product sends "Mixa", so the two events disagree.
7. Products that enter the viewport together are sent as separate events (1 impression per event) instead of one batch per scroll step.

Impact (risk, not measured in GA4): ecommerce reports cannot link the impression to the product without product_info; stale ecommerce data can merge into the next event because the buffer is not cleared; the rating, review count and price fields contain text, so they cannot be used as numbers; and name text in price/currencyCode/dimension50 may pollute reports. GA4 DebugView was not checked; only the dataLayer push was verified.

Steps to reproduce
1. Open Chrome and go to https://int-cm-mst-mixa04-eu-ce.wsf-e-loreal.com/en/all-products (INT; sign in to Sitecore INT if asked).
2. Accept the cookie banner and close the country selector. Do not scroll yet.
3. Open DevTools > Console and run: window.dataLayer.filter(e => e.event_name === 'view_item_list').length
   Result: 0 (nothing fires at load).
4. Scroll down slowly with the mouse wheel until the page bottom, so that all product cards pass through the viewport.
5. Run: window.dataLayer.filter(e => e.event_name === 'view_item_list')
   Result: one event per product (11 events on page 1), not batches.
6. Run: window.dataLayer.filter(e => e.event_name === 'view_item_list').map(e => e.product_info)
   Result: every value is undefined (defect 1).
7. Run: window.dataLayer.filter(e => 'ecommerce' in e && e.ecommerce === null).length
   Result: 0, so no { ecommerce: null } was pushed (defect 2).
8. Run: window.dataLayer.find(e => e.event_name === 'view_item_list' && e.ecommerce.impressions[0].position === 2)
   Result: the Urea Cica Repair event. Check it:
   - impressions[0].price, impressions[0].dimension50 and ecommerce.currencyCode exist (defect 3)
   - impressions[0].dimension35 does not exist (defect 4)
   - impressions[0].dimension38 and dimension59 are the text "urea cica repair" (defect 5)
   - impressions[0].brand is "MIXA" (defect 6)
9. To compare with the page, run: document.querySelectorAll('.mixa-product-card__title--link')[1].dataset
   Result: tagProductDimension35 is "400ml" (the value exists on the card but is not pushed). tagProductPrice, tagProductDimension38, tagProductDimension50 and tagProductDimension59 are empty strings on the card, yet the pushed event contains the product name in those fields, so the push code fills them with the wrong source. The card itself shows 4 stars and 13 reviews.
10. To see the batching (defect 7): reload the page, accept cookies, scroll once by about 700px, and list the view_item_list events again. Five separate events with one product each are pushed (positions 3, 1, 4, 5, 2).

Expected result
- product_info is present: [productName1]::[productId1]::[productName2]::[productId2], lowercase. For Urea Cica Repair: "urea cica repair renewing cream !::824628674" (single product) or joined with the other visible products.
- dataLayer.push({ ecommerce: null }) is pushed before each view_item_list.
- price, dimension50 and ecommerce.currencyCode are omitted (Mixa NON-DTC rule).
- dimension35 is present, for example "400ml".
- dimension38 is the star rating (number, for example 4) and dimension59 the review count (integer, for example 13); both omitted when the product has 0 reviews.
- brand is "Mixa".
- Products that enter the viewport together are sent in one view_item_list event (one batch per scroll step).

Actual result (Urea Cica Repair, position 2)
- product_info is missing on every view_item_list event.
- No { ecommerce: null } entry exists in the dataLayer (count = 0).
- price = "urea cica repair", dimension50 = "urea cica repair", ecommerce.currencyCode = "UREA CICA REPAIR".
- dimension35 is missing.
- dimension38 = "urea cica repair" and dimension59 = "urea cica repair".
- brand = "MIXA".
- One scroll step produced 5 separate view_item_list events with 1 impression each (positions 3, 1, 4, 5, 2).

Environment
URL: https://int-cm-mst-mixa04-eu-ce.wsf-e-loreal.com/en/all-products | Browser: Chromium (Playwright), desktop 1440x900 | Locale: en-GB | Build/date: INT, 2026-12-16

Screenshots (attach)
TAG-02-datalayer.png (product_info missing)
TAG-03-datalayer.png (no ecommerce reset)
TAG-04-datalayer.png (price, dimension50, currencyCode, no dimension35)
TAG-05-datalayer.png (dimension38 and dimension59 hold the name)
TAG-06-datalayer.png (brand)
TAG-07-datalayer.png (5 events, 1 product each)
TAG-04-ui.png (page)
Note: the -datalayer.png images are rendered from the real window.dataLayer content captured by the automated test (timestamp and URL are on each image). Red lines mark the values that break the spec.

======================================================================
BUG B
======================================================================

Short description:
[BUG] PLP Product Grid tagging - select_item payload does not match the tagging spec

Testing type: Testing

Description
The select_item (product click) event pushed when a product card is clicked on the PLP does not follow the Confluence spec "Tagging - PLP_Product Grid" (page 961563377, section 2 "Product Card Click"). It was tested with "Urea Cica Repair" (the only product with complete data) as the reference product.

What is wrong:
1. The event uses the keys action, category and label instead of eventAction, eventCategory and eventLabel, so the standard CDMO fields are not set.
2. list and products are pushed at the top level. The spec requires ecommerce.click.actionField.list and ecommerce.click.products.
3. list is "best-sellers" instead of "list-result-range", although the card was clicked on /en/all-products.
4. No dataLayer.push({ ecommerce: null }) before the event.
5. position, dimension38 and dimension59 are text ("2", "4.0", "13") instead of numbers.
6. The values are not coherent with the view_item_list impression of the same card: brand is "Mixa" in the click but "MIXA" in the impression; dimension35 is in the click but missing in the impression; dimension38 and dimension59 are the product name in the impression.

Impact (risk, not measured in GA4): the event does not have the structure the spec defines, so any GTM mapping that relies on eventAction, eventCategory, eventLabel or ecommerce.click may not receive the data. GA4 DebugView was not checked; only the dataLayer push was verified.

Steps to reproduce
1. Open Chrome and go to https://int-cm-mst-mixa04-eu-ce.wsf-e-loreal.com/en/all-products (INT; sign in to Sitecore INT if asked).
2. Accept the cookie banner and close the country selector.
3. Scroll down slowly so that the product cards load and the view_item_list events are pushed.
4. Open DevTools > Console. Because the click opens the product page and the dataLayer is lost on navigation, hold the navigation back once by running:
   document.addEventListener('click', e => e.preventDefault(), { capture: true, once: true })
   (Alternative: use GTM Preview / Tag Assistant, or enable "Preserve log" and read the push in the Network/Tag tool.)
5. Click the title link "Urea Cica Repair" (card 2).
6. Run: window.dataLayer.filter(e => e.event_name === 'select_item')
   Result: exactly one event is returned. Check its keys:
   - the keys action, category, label exist and eventAction, eventCategory, eventLabel do not (defect 1)
   - list ("best-sellers") and products are at the top level, and there is no ecommerce.click (defects 2 and 3)
   - products[0].position is "2", dimension38 is "4.0", dimension59 is "13" (text, defect 5)
7. Run: window.dataLayer.filter(e => 'ecommerce' in e && e.ecommerce === null).length
   Result: 0, so no reset was pushed before select_item (defect 4).
8. Compare with the impression of the same card. Run:
   window.dataLayer.find(e => e.event_name === 'view_item_list' && e.ecommerce.impressions[0].position === 2).ecommerce.impressions[0]
   Result: brand "MIXA", dimension38 and dimension59 = "urea cica repair", and no dimension35. The click shows brand "Mixa" and dimension35 "400ml" (defect 6).

Expected result
- Keys eventCategory = "Ecommerce", eventAction = "Product Click", eventLabel = [productName]::[productId], for example "urea cica repair renewing cream !::824628674".
- dataLayer.push({ ecommerce: null }) before the event.
- ecommerce.click.actionField.list = "list-result-range".
- ecommerce.click.products holds 1 product object.
- position is an integer; dimension38 is a number and dimension59 an integer.
- The product values are the same as in the view_item_list impression of the same card.

Actual result
- The keys are action, category and label.
- list and products are at the top level; there is no ecommerce.click object.
- list = "best-sellers".
- No { ecommerce: null } entry before the event.
- position = "2", dimension38 = "4.0", dimension59 = "13" (text).
- Values differ from the impression of the same card (brand, dimension35, dimension38, dimension59).

Environment
URL: https://int-cm-mst-mixa04-eu-ce.wsf-e-loreal.com/en/all-products | Browser: Chromium (Playwright), desktop 1440x900 | Locale: en-GB | Build/date: INT, 2026-12-16

Screenshots (attach)
TAG-09-datalayer.png (select_item payload)
TAG-10-datalayer.png (click vs impression)
TAG-09-ui.png (page)
Note: the -datalayer.png images are rendered from the real window.dataLayer content captured by the automated test (timestamp and URL are on each image). Red lines mark the values that break the spec.

======================================================================
PASSED CHECKS (attach to either bug as reference: what already works)
======================================================================
Same page, same session, same date (INT, 2026-12-16). Folder: test-docs/evidence/plp-product-grid/

TAG-01 PASS - No view_item_list at page load for cards below the fold (0 entries before any scroll).
  Attach: TAG-01-datalayer.png
TAG-08 PASS - Each of the 11 cards is impressed exactly once per view, also after scrolling down, up and down again (no duplicates).
  Attach: TAG-08-datalayer.png
TAG-11 PASS - Pagination: page 2 fires its own view_item_list for its own products (12 impressions, positions 12 to 23, none repeated from page 1).
  Attach: TAG-11-datalayer.png, TAG-11-ui.png

Also correct inside the failed checks (can be quoted as "working as per spec"):
- view_item_list: event = nievent, event_name = view_item_list, eventCategory = Ecommerce, eventAction = Product Impressions, eventLabel = product selector page (TAG-02).
- Impressions: dimension36 = none, dimension49 = not present, dimension91 = none; list = list-result-range; position is an integer; name, category and variant are lowercase (TAG-04, TAG-06).
- select_item fires exactly once per click, with event = productClick, event_name = select_item and product_info = name::id (TAG-09).

======================================================================
NOT FOR A BUG (raise with content / tagging owner instead)
======================================================================
- id = "none" for most products: dummy INT data. Urea Cica Repair has a real id.
- OQ-01 cards visible at load do not fire before the first scroll.
- OQ-02 11 and 12 cards per page, spec says up to 10.
- OQ-03 page 2 positions continue from page 1 (12 to 23), spec says 1-based.
