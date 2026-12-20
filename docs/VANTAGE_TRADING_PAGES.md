# Trading, catalogue and password-flow Vantage redesign

**Repository:** `esisonero1-sudo/ultra-options-theme`  
**Reference source:** `esisonero1-sudo/VantageOptions`  
**Scope:** customer trading terminal, bots, prop accounts, crypto purchase, forgot-password and reset-password pages.

## Vantage reference comparison

- **Trading terminal:** compared Ultra's `platform.html` with Vantage's `dashboard/trade.html`. Both provide a live market / instrument workspace, account context, trading actions and chart. The new styling retains Ultra's own market-data services, order fields, chart widgets and account summaries, but tightens the top navigation, panel rhythm and mobile chart sizing.
- **Trading bots:** compared Ultra's catalogue and ownership table with Vantage's `dashboard/bot-trading.html`. Ultra's current bot purchase/activation model and owned-bots table are preserved; the screen now uses a compact card catalogue with the existing sidebar.
- **Prop accounts:** Vantage does not expose a directly equivalent page in this source set. Ultra's plan selection, current plan status, phase descriptions and rule details remain. They are restyled as a compact operations panel rather than inventing a new plan flow.
- **Crypto purchase:** Vantage's wallet and funds pages use dark panels and short forms. Ultra's cryptocurrency selection, quote preview, payment choices and confirmation/success modal remain unchanged.
- **Password reset:** forgot-password and reset-password are the public account recovery flow; these receive a compact Vantage-style card. The separate `password-manager.html` is a privileged "Access Controls / Control Room" tool, not the same customer recovery flow. It is not included in this pass pending a separate permission and security review.

## Files changed in this pass

- `css/vantage-trading.css` — shared Vantage-inspired visual layer for the pages above.
- `platform.html`, `trading-bots.html`, `prop-accounts.html`, `crypto-purchase-portal.html`, `forgot-password.html`, `reset-password.html` — add scoped body classes and load the shared CSS after the existing theme.

## Mobile behavior

The terminal no longer relies on a fixed-height, hidden-overflow content stack on phones. The page scrolls naturally; the chart has a controlled responsive height; market and portfolio rails remain available as compact drawers through their existing buttons. Bot and prop catalogues keep their collapse control and use tighter cards. Crypto selection switches to a two-column phone grid and the quote/payment form stacks. Password recovery uses one centered card on phones.

## Preserved behavior

No application JavaScript, Firebase configuration, form identifiers, trading action IDs, data attributes or event handlers were edited. Existing inline and external scripts remain in place.

## Validation boundary

Source checks should confirm stylesheet links and scoped body classes and balanced CSS braces. Live browser rendering at 320 / 360 / 390 / 430 / tablet / desktop and end-to-end checks of Firebase authentication, orders, bots, prop plan actions, crypto-purchase confirmation and email reset are still required. This report does not claim those interactions passed runtime testing.
