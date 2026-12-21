# Mixa_Tagging - Ratings and Reviews

Status
Author
Validation

GreenDONE
  

falseInfoObjective of this page is to provide specifications related to the tagging required for this component
#666666GLOBAL GUIDELINES
WSF Tagging Guidelines#666666SNOW REFERENCE
NA
#666666DESIGN
NA
#666666SPECIFIC GUIDELINES

Context &amp; User Behavior
Strict RefApp Reuse: As defined in Mixa_Ratings and Reviews (994086085), this component is a direct reuse of the native RefApp Ratings &amp; Reviews component (Mixa CSS styling only, no functional change). Therefore, the tagging must be strictly identical to the official RefApp specification: 🔗 Tagging (Analytics) Guidelines: Ratings and Reviews (WFRA)
No custom Mixa tracking logic is required. All 4 native RefApp events apply as-is:read_review (P1 — Exposure to the first review on the PDP, fired after gtm.dom)
submit_review (P1 — Successful review submission only; never on validation error)
write_review (P2 — Click on &quot;Write a review&quot; / &quot;Review this product&quot;)
review_filter (P3 — Selecting a rating filter &quot;Show&quot; or &quot;Sort by&quot; option)

Mandatory CDMO Data Quality &amp; Privacy Rules:productName and productId must be lowercase and strictly coherent with view_item and all other events on the same product / variant.
Zero reviews / missing OneTrust consent: If no reviews are displayed, read_review must NOT fire, and dimension38 / dimension59 must be omitted from view_item (never send 0).
No PII: Never push raw email, pseudo, or image data from the review form into the dataLayer.

1: Exposure to First Review (read_review — P1)
dataLayer variablesFormatValuesFiring Rules &amp; Comments
eventstringuaeventGTM interaction trigger (sent after gtm.dom)
event_namelower_snake_caseread_reviewNative RefApp / CDMO P1 event (RR-035)
ecommercestring'undefined'CDMO buffer reset
eventCategorylowercase stringproduct detail pageMatches template pageCategory
eventActionlowercase stringread reviewFixed CDMO action
eventLabellowercase string[productName]::[productId]Full product identifier, coherent with view_item
product_infolowercase string[productName]::[productId]Mandatory GA4 product identifier
dataLayer.push({
  'event': 'uaevent',
  'event_name': 'read_review',
  'ecommerce': 'undefined',
  'eventCategory': 'product detail page',
  'eventAction': 'read review',
  'eventLabel': 'creme ceramide protect::3600551029382',
  'product_info': 'creme ceramide protect::3600551029382'
});
2: Successful Review Submission (submit_review — P1)
dataLayer variablesFormatValuesFiring Rules &amp; Comments
eventstringuaeventFired only on confirmed submission success (never on validation error)
event_namelower_snake_casesubmit_reviewNative RefApp / CDMO P1 event (RR-036)
ecommercestring'undefined'CDMO buffer reset
eventCategorylowercase stringproduct detail pageMatches template pageCategory
eventActionlowercase stringsubmit reviewFixed CDMO action
eventLabellowercase string[productName]::[productId]Full product identifier, coherent with view_item
product_infolowercase string[productName]::[productId]Mandatory GA4 product identifier
dataLayer.push({
  'event': 'uaevent',
  'event_name': 'submit_review',
  'ecommerce': 'undefined',
  'eventCategory': 'product detail page',
  'eventAction': 'submit review',
  'eventLabel': 'creme ceramide protect::3600551029382',
  'product_info': 'creme ceramide protect::3600551029382'
});
3: Click on &quot;Write a review&quot; (write_review — P2)
dataLayer variablesFormatValuesFiring Rules &amp; Comments
eventstringuaeventFired when clicking &quot;Write a review&quot; on the PDP
event_namelower_snake_casewrite_reviewNative RefApp / CDMO P2 event (RR-037)
ecommercestring'undefined'CDMO buffer reset
eventCategorylowercase stringproduct detail pageMatches template pageCategory
eventActionlowercase stringwrite reviewFixed CDMO action
eventLabellowercase string[productName]::[productId]Full product identifier, coherent with view_item
product_infolowercase string[productName]::[productId]Mandatory GA4 product identifier
dataLayer.push({
  'event': 'uaevent',
  'event_name': 'write_review',
  'ecommerce': 'undefined',
  'eventCategory': 'product detail page',
  'eventAction': 'write review',
  'eventLabel': 'creme ceramide protect::3600551029382',
  'product_info': 'creme ceramide protect::3600551029382'
});
4: Review Filter &amp; Sort Selection (review_filter — P3)
dataLayer variablesFormatValuesFiring Rules &amp; Comments
eventstringuaeventFired when user selects a &quot;Show&quot; filter or &quot;Sort by&quot; option
event_namelower_snake_casereview_filterNative RefApp P3 event (RR-038 / STRY0714878)
ecommercestring'undefined'CDMO buffer reset
eventCategorylowercase stringproduct detail pageMatches template pageCategory
eventActionlowercase stringreviews::[filter_type]::[filter_value]e.g. reviews::sort::lowest to highest rating, reviews::filter::5 star
eventLabellowercase string[productName]::[productId]Full product identifier
product_infolowercase string[productName]::[productId]Mandatory GA4 product identifier
event_detaillowercase stringreviews::[filter_type]::[filter_value]Same value as eventAction
dataLayer.push({
  'event': 'uaevent',
  'event_name': 'review_filter',
  'ecommerce': 'undefined',
  'eventCategory': 'product detail page',
  'eventAction': 'reviews::filter::5 star',
  'eventLabel': 'creme ceramide protect::3600551029382',
  'product_info': 'creme ceramide protect::3600551029382',
  'event_detail': 'reviews::filter::5 star'
});
