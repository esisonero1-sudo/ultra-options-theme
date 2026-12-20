# Secondary customer-page design pass

**Target:** `esisonero1-sudo/ultra-options-theme`  
**Reference:** VantageOptions dark operations/customer page language (dark canvas, charcoal panels, thin neutral borders, restrained red accent, compact header and form rhythm).

This pass applies a shared `css/vantage-secondary.css` layer to:

- `account.html` — account settings, bots and prop-account panels.
- `funding.html` — payment method selector, amount entry, payment forms and transaction section.
- `withdrawal.html` — balance summary, bank/crypto destination forms and request submission.
- `history.html` — execution and transaction history tabs and responsive tables.
- `profile.html` — profile navigation, account preferences, history and security forms.
- `kyc-portal.html` — verification status, progress, requirements, upload cards and modal.
- `wallet-portal.html` — connect/import tabs, wallet choices, Git integration and status panels.

All existing page scripts, form IDs, data IDs, action handlers and DOM structure are preserved. The stylesheet is loaded after the existing page and Vantage theme CSS to override legacy teal/light theme declarations without rewriting page logic.

### Mobile layout decisions

At 768px and below: the profile sidebar becomes a horizontally scrollable navigation strip; form rows reflow to one column; wallet tabs scroll horizontally; payment methods use two columns; history tables scroll inside their own container; page and card padding are reduced; KYC and wallet sections are compacted.

At 420px and below: headers and page padding tighten further, secondary text is hidden where redundant, and KYC benefit cards become a single column.

### Validation boundary

Source verification only: check that the shared stylesheet is linked after each page's existing theme, body scope classes are present, CSS braces balance, and the page scripts are unchanged. This is not a substitute for browser checks at 320px/360px/390px/430px or live tests of Firebase, payment providers, wallet connections, file uploads and Firestore actions.

### Security note for a separate review

The current wallet-portal markup includes fields for a wallet seed phrase/private key and a Git access token. This visual pass does not change how those fields are processed. They require a separate security audit of the JavaScript, storage and network behavior before the page should be treated as safe for real credentials.
