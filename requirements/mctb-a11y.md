# Accessibility - MCTB retailer selection panel

Status
Author
Validation

Greendone
  

falseInfoObjective of this page is to provide guidelines of accessibility and best practices.
When you set accessibility as an objective, you're placing a priority on publishing content that can be consumed by the widest audience, regardless of their physical or cognitive limitations, the device they are using, or their connection speed.
#666666GLOBAL GUIDELINES
WSF Accessibility Guidelines
#666666SNOW REFERENCE
NA
#666666DESIGN
NA
#666666SPECIFIC GUIDELINES
Provide a visible keyboard focus indicator that is clearly distinguishable from hover styles.

Use descriptive accessible names, &quot;Shop Now&quot; buttons

Implement as a modal dialog (role=&quot;dialog&quot; and aria-modal=&quot;true&quot;). 

Move keyboard focus to the panel when opened. Trap focus within the panel until it is closed.

Support closing via the Close button and Escape key.

Return focus to the originating Shop Now button when closed. 

Ensure the close button has an accessible label. 

Prevent keyboard and screen reader access to background content while the panel is open.
