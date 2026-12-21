# Test report - MCTB retailer selection panel (Accessibility, SEO, Tagging)

- Date: 2026-12-14
- Environment: Sitecore INT (int-cm-mst-mixa04-eu-ce), Chromium (Playwright), desktop 1440x900, locale en
- Test page: /en/all-products/cheeks/highlighter-and-shading/urea-cica-repair-renewing-cream?variant=200ml
- Component: RefApp Multiple Click To Buy (MCTB). Trigger "Buy now" opens a right-side panel with retailer "Amazon".
- Automated spec: tests/pdp/mctb-retailer-panel.spec.ts (10 checks: 7 pass, 2 fail, SEO not tested)
- Requirement sources (Confluence, space WSFMIXA): Accessibility 994086036, SEO 994086037, Tagging 994086038. Local copies: requirements/mctb-*.md

## Summary

| Spec | Checks | Pass | Fail | Result |
|---|---|---|---|---|
| Accessibility | 6 | 5 | 1 | Fail: background not hidden from assistive technology |
| SEO | 0 | - | - | Not applicable (Confluence status "not applicable") |
| Tagging | 3 | 2 | 1 | Fail: no ecommerce reset before add_to_cart |

## 1. Accessibility (994086036)

| ID | Requirement | Steps | Expected | Result |
|---|---|---|---|---|
| A11Y-01 | Modal dialog | Open panel via keyboard (Enter on Buy now) | role="dialog", aria-modal="true", accessible name | PASS (aria-labelledby="modal-heading", heading has text) |
| A11Y-02 | Focus moves to panel, trapped | Open panel, press Tab x6 and Shift+Tab x6 | Focus always inside the panel | PASS (cycles close > tab > retailer link) |
| A11Y-03 | Escape closes, focus returns | Open panel, press Escape | Panel closes, focus on the Buy now button | PASS |
| A11Y-04 | Close button labelled, works, returns focus | Open panel, click Close | Name "Close", panel closes, focus on Buy now | PASS (close control is a span with role=button, tabindex=0, aria-label="Close") |
| A11Y-05 | Visible keyboard focus indicator | Focus the Close control | Visible outline | PASS (solid 2px blue outline). Not checked: that it differs from the hover style |
| A11Y-06 | Background hidden from keyboard and screen readers | Open panel, inspect the page outside the dialog | Background aria-hidden or inert | FAIL (see DEF-01) |

Also checked (no automated test): descriptive accessible names. The trigger reads "Buy now" and the retailer link reads "Amazon" with an empty image alt. The spec text says "Shop Now" buttons, so confirm the expected wording (OQ-01).

## 2. SEO (994086037)

Not applicable per the Confluence page. No test written. No SEO behaviour was checked.

## 3. Tagging (994086038)

| ID | Event | Steps | Expected | Result |
|---|---|---|---|---|
| TAG-01 | buy_now (step 1) | Click Buy now | One uaevent: event_name buy_now, ecommerce 'undefined', eventCategory Ecommerce, eventAction click to buy, eventLabel and product_info = name::id | PASS (label: urea cica repair renewing cream !::824628674) |
| TAG-02 | add_to_cart (step 2) | Click the Amazon link | Push { ecommerce: null } first, then add_to_cart with step redirection, store_name amazon, eventAction redirection::amazon, 1 product with name, id, brand, category, variant, quantity 1, dimension35/36/38/48/49/59/91 | FAIL on the reset (DEF-02). All other fields matched when checked by hand (dimension38 = 4, dimension59 = 13, quantity 1, brand Mixa) |
| TAG-03 | Close not tracked | Close with Escape and with the X button | No uaevent or addToCart | PASS |

The retailer redirect opened in a new tab to amazon.com. The test blocks retailer hosts, so the external page was not loaded or checked.

## Defects and open questions

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| DEF-01 | Medium | Background is not hidden while the panel is open. No aria-hidden or inert on main, header, footer, or on siblings of the dialog branch. Keyboard focus is trapped, but screen readers can still reach the page behind. aria-modal="true" is set, which helps in modern browsers but does not meet the spec wording. | A11Y-06 |
| DEF-02 | Medium | add_to_cart is not preceded by dataLayer.push({ ecommerce: null }) as the spec requires (Step 2, "Clear previous ecommerce buffer"). Risk: stale ecommerce data merging in GA4. | TAG-02 |
| OQ-01 | Low | Spec says "Shop Now" buttons; the page shows "Buy now". Confirm the expected label and what "descriptive accessible name" means here. | A11Y notes |
| OQ-02 | Medium | Variant mismatch on the same page (variant=200ml): view_item reports variant 400ml / dimension48 8809664984365, while add_to_cart reports 200ml / dimension48 8809664984372. The Amazon link itself points to a 400ml product. Could be INT test data; needs a check. | Manual observation |
| OQ-03 | Low | add_to_cart carries an extra dimension39 ("in stock") that is not in the spec. | Manual observation |
| OQ-04 | Low | Category sent is "cheeks"; the spec example shows a path like skincare/body/cream. It matches view_item, so likely fine. | Manual observation |

## Not tested

- Click on the backdrop to close (tagging spec says it closes untracked; not exercised).
- Direct redirection when a market has only one retailer (INT page has only Amazon but still opens the panel).
- Multiple retailers, mobile viewports, other browsers, real screen readers (NVDA/JAWS/VoiceOver).
- Buy now on PLP cards and the Homepage slider (only the PDP was tested).
- The external retailer page after redirect.

## How to run

```
BASE_URL=https://int-cm-mst-mixa04-eu-ce.wsf-e-loreal.com npx playwright test mctb-retailer-panel --project=chromium
```

Needs a current Sitecore session (npm run sitecore:login).
