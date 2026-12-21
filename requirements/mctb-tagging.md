# Tagging - MCTB retailer selection panel

Status
Author
Validation

GreenDone
  

falseInfoObjective of this page is to provide specifications related to the tagging required for this component
#666666GLOBAL GUIDELINES
WSF Tagging Guidelines#666666SNOW REFERENCE
NA
#666666DESIGN
NA
#666666SPECIFIC GUIDELINES

Context &amp; User Behavior Logic
The RefApp Multiple Click To Buy (MCTB) component connects product discovery to third-party purchase destinations across a 2-step funnel:
Step 1 — Initiation (buy_now):The visitor clicks the primary &quot;Shop now&quot; / &quot;Buy Online&quot; CTA button on a Product Detail Page (PDP) summary, Product Listing Page (PLP) card, or Homepage slider.Outcome: The MCTB slide-in panel opens from the right side, presenting the available retailers for the visitor's market.

Step 2 — Retailer Redirection (add_to_cart):The visitor reviews the list of retailers (Amazon, Carrefour, Sephora, etc.) inside the side panel and clicks on a specific retailer's logo, name, or link.Outcome: The user is redirected to the external e-retailer website in a new tab.
(Direct Redirection Exception): If only one retailer exists for that market, clicking &quot;Shop now&quot; skips the panel and immediately fires this add_to_cart redirection event.

Closing the Panel:Clicking the close button (X), pressing the Escape key, or tapping outside the backdrop closes the panel without redirecting. This is purely a local UI state and is not tracked (MNA).
Table 1: Step 1 — Open Retailer Selection Panel (buy_now)
dataLayer variablesFormatValuesFiring Rules &amp; Comments
eventstringuaeventGTM interaction trigger
event_namelower_snake_casebuy_nowGA4 standard DTE Click-to-Buy initiation event
ecommercestring'undefined'CDMO buffer reset
eventCategorystringEcommerceFixed CDMO category
eventActionlowercase stringclick to buyFixed CDMO action for Step 1
eventLabellowercase string[productName]::[productId]Full product identifier (e.g. lait cica repair::3600550947397)
product_infolowercase string[productName]::[productId]Mandatory GA4 product identifier
JavaScript Payload — Step 1
dataLayer.push({
  'event': 'uaevent',
  'event_name': 'buy_now',
  'ecommerce': 'undefined',
  'eventCategory': 'Ecommerce',
  'eventAction': 'click to buy',
  'eventLabel': 'lait cica repair::3600550947397',
  'product_info': 'lait cica repair::3600550947397'
});
Table 2: Step 2 — Retailer Redirection (add_to_cart)
dataLayer variablesFormatValuesFiring Rules &amp; Comments
eventstringaddToCartGTM interaction trigger for retailer redirection
event_namelower_snake_caseadd_to_cartGA4 standard DTE retailer redirection event
eventCategorystringEcommerceFixed CDMO category
eventActionlowercase stringredirection::[storeName]Outbound retailer action (e.g. redirection::amazon, redirection::carrefour)
eventLabellowercase string[productName]::[productId]Product identifier (e.g. lait cica repair::3600550947397)
product_infolowercase string[productName]::[productId]Mandatory GA4 product identifier
steplowercase stringredirectionFixed CDMO DTE funnel step parameter
store_namelowercase string[storeName]Selected e-retailer name in lowercase (e.g. amazon, carrefour, sephora)
ecommerce.add.productsarray of 1 object[{...}]Product item details pushed to retailer
products[0].namelowercase string[productName]Product title in English
products[0].idstring[productId]Master SKU / EAN
products[0].brandstringMixaFixed brand name
products[0].categorylowercase string[category]Product category path separated by /
products[0].variantlowercase string[variant]Product volume/size (e.g. 400ml)
products[0].quantityinteger1Fixed value: 1 on WSF DTE websites
products[0].dimension35lowercase string[dimension35]Product size / volume (Mandatory Skincare, e.g. 400ml)
products[0].dimension36lowercase stringnoneSkincare fallback (MNA)
products[0].dimension38number[rating]Rating score (omit entirely if no reviews, never send 0)
products[0].dimension48string / number[variationId]Product Variation ID
products[0].dimension49lowercase stringnot presentVTO fallback (MNA)
products[0].dimension91lowercase stringnoneProduct Finder fallback (MNA)
products[0].dimension59integer[reviewCount]Total review count (omit entirely if no reviews, never send 0)
JavaScript Payload — Step 2
// 1. Clear previous ecommerce buffer
dataLayer.push({ 'ecommerce': null });

// 2. Push retailer redirection add_to_cart
dataLayer.push({
  'event': 'addToCart',
  'event_name': 'add_to_cart',
  'eventCategory': 'Ecommerce',
  'eventAction': 'redirection::carrefour',
  'eventLabel': 'lait cica repair::3600550947397',
  'product_info': 'lait cica repair::3600550947397',
  'step': 'redirection',
  'store_name': 'carrefour',
  'ecommerce': {
    'add': {
      'products': [{
        'name': 'lait cica repair',
        'id': '3600550947397',
        'brand': 'Mixa',
        'category': 'skincare/body/cream',
        'variant': '400ml',
        'quantity': 1,
        'dimension35': '400ml',
        'dimension36': 'none',
        'dimension38': 4.5,
        'dimension48': '3600550947397',
        'dimension49': 'not present',
        'dimension91': 'none',
        'dimension59': 142
      }]
    }
  }
});
