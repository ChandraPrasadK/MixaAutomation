# Tagging - PLP_Product Grid

Status
Author
Validation

GreenDONE
 
 

falseInfoObjective of this page is to provide  specifications related to the tagging required for this component
#666666GLOBAL GUIDELINES
WSF Tagging Guidelines#666666SNOW REFERENCE
SNOWTitleSummary

#666666DESIGN
#666666SPECIFIC GUIDELINES

Context &amp; User Behavior
User Journey: On a Product Listing Page (PLP), the visitor views a grid of up to 10 products per page (with pagination / &quot;Load more&quot; or page numbers):Product Impressions on Scroll (view_item_list — P1): As product cards enter the viewport on scroll (initial load, pagination, or after applying a filter), visible cards are batched and pushed to the dataLayer.
Product Click (select_item — P1): Clicking a product card navigates to its Product Detail Page (PDP) and triggers select_item.

Mixa WSF / NON-DTC Rules:Omit currencyCode, price, and dimension50 (Original Price).
dimension35 (Product Size/Volume, e.g. 400ml) is mandatory (P1).
dimension36 = 'none', dimension49 = 'not present', dimension91 = 'none'.
dimension38 (Rating) and dimension59 (Review Count) must be omitted entirely when a product has 0 reviews (never send 0).

Firing Rules for view_item_list:Must fire strictly on scroll / viewport visibility (IntersectionObserver / Element Visibility), never on pageload for below-the-fold cards.
Batch only the products currently becoming visible, and fire only once per product per view (reset when pagination or filters reload the grid).

1: Product Impressions on Scroll (view_item_list — P1)
dataLayer variablesFormatValuesFiring Rules &amp; Comments
eventstringnieventGTM non-interaction trigger for impressions
event_namelower_snake_caseview_item_listGA4 standard event for product list impressions
eventCategorystringEcommerceFixed CDMO category
eventActionstringProduct ImpressionsFixed CDMO action
eventLabellowercase stringproduct selector pageMatches PLP pageCategory
product_infolowercase string[productName1]::[productId1]::[productName2]::[productId2]Concatenated visible product details
ecommerce.impressionsarray of objects[{...}]Fired when cards enter the viewport via scroll, once per item per view
impressions[].namelowercase string[productName]Product title in English
impressions[].idstring[productId]Master SKU / EAN
impressions[].brandstringMixaFixed brand name
impressions[].categorylowercase string[category]Product category path separated by /
impressions[].variantlowercase string[variant]Product volume/size (e.g. 400ml)
impressions[].listlowercase stringlist-result-rangeStandard CDMO list value for PLP range grid
impressions[].positioninteger[position]1-based position in the grid
impressions[].dimension35lowercase string[dimension35]Product size / volume (Mandatory Skincare P1, e.g. 400ml)
impressions[].dimension36lowercase stringnoneSkincare fallback (MNA)
impressions[].dimension38number[rating]Star rating (omit entirely if no reviews, never send 0)
impressions[].dimension48string / number[variationId]Product Variation ID
impressions[].dimension49lowercase stringnot presentVTO fallback (MNA)
impressions[].dimension91lowercase stringnoneProduct Finder fallback (MNA)
impressions[].dimension59integer[reviewCount]Total review count (omit entirely if no reviews, never send 0)
// Clear buffer then push visible grid impressions
dataLayer.push({ 'ecommerce': null });
dataLayer.push({
  'event': 'nievent',
  'event_name': 'view_item_list',
  'eventCategory': 'Ecommerce',
  'eventAction': 'Product Impressions',
  'eventLabel': 'product selector page',
  'product_info': 'creme ceramide protect::3600551029382::lait cica repair::3600550947397',
  'ecommerce': {
    'impressions': [
      {
        'name': 'creme ceramide protect',
        'id': '3600551029382',
        'brand': 'Mixa',
        'category': 'skincare/body/cream',
        'variant': '400ml',
        'list': 'list-result-range',
        'position': 1,
        'dimension35': '400ml',
        'dimension36': 'none',
        'dimension38': 4.6,
        'dimension48': '3600551029382',
        'dimension49': 'not present',
        'dimension91': 'none',
        'dimension59': 89
      }
    ]
  }
});
2: Product Card Click (select_item — P1)
dataLayer variablesFormatValuesFiring Rules &amp; Comments
eventstringproductClickGTM interaction trigger for product clicks
event_namelower_snake_caseselect_itemGA4 standard event for product selection
eventCategorystringEcommerceFixed CDMO category
eventActionstringProduct ClickFixed CDMO action
eventLabellowercase string[productName]::[productId]Full product identifier
product_infolowercase string[productName]::[productId]Mandatory GA4 product identifier
ecommerce.click.actionField.listlowercase stringlist-result-rangeMatches impression list
ecommerce.click.productsarray of 1 object[{...}]Clicked product item object
products[0].namelowercase string[productName]Product title in English
products[0].idstring[productId]Master SKU / EAN
products[0].brandstringMixaFixed brand name
products[0].categorylowercase string[category]Product category path separated by /
products[0].variantlowercase string[variant]Product volume/size (e.g. 400ml)
products[0].positioninteger[position]1-based position in the grid
products[0].dimension35lowercase string[dimension35]Product size / volume (Mandatory Skincare P1, e.g. 400ml)
products[0].dimension36lowercase stringnoneSkincare fallback (MNA)
products[0].dimension38number[rating]Star rating (omit entirely if no reviews, never send 0)
products[0].dimension48string / number[variationId]Product Variation ID
products[0].dimension49lowercase stringnot presentVTO fallback (MNA)
products[0].dimension91lowercase stringnoneProduct Finder fallback (MNA)
products[0].dimension59integer[reviewCount]Total review count (omit entirely if no reviews, never send 0)
// Clear buffer then push product click
dataLayer.push({ 'ecommerce': null });
dataLayer.push({
  'event': 'productClick',
  'event_name': 'select_item',
  'eventCategory': 'Ecommerce',
  'eventAction': 'Product Click',
  'eventLabel': 'creme ceramide protect::3600551029382',
  'product_info': 'creme ceramide protect::3600551029382',
  'ecommerce': {
    'click': {
      'actionField': {
        'list': 'list-result-range'
      },
      'products': [
        {
          'name': 'creme ceramide protect',
          'id': '3600551029382',
          'brand': 'Mixa',
          'category': 'skincare/body/cream',
          'variant': '400ml',
          'position': 1,
          'dimension35': '400ml',
          'dimension36': 'none',
          'dimension38': 4.6,
          'dimension48': '3600551029382',
          'dimension49': 'not present',
          'dimension91': 'none',
          'dimension59': 89
        }
      ]
    }
  }
});
