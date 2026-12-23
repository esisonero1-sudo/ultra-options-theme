# Dashboard audit

## Changes

- Admin and sign-in now share the same role check. A failed lookup leaves the session signed in and shows a retry screen. Signed-out sessions still go to sign-in.
- Admin initialization stops until access is verified. The loading screen stays visible during verification.
- The financial section now loads its data. User listings include records without a creation timestamp.
- KYC data loads when the verified admin opens the section. The user dashboard reads the verification badge state correctly.
- Missing chart and leaderboard elements no longer trigger endless retries. The chart is labeled as illustrative because the code generates sample prices.

## Remaining findings

- Analytics, settings, security and logs contain placeholder sections. Navigation works, but those sections are not complete.
- The local dashboard and prototype rules recognize the admin custom claim, `users/{uid}.role == 'admin'` and `users/{uid}.admin == true`. The UI also supports existing admin records where deployed rules allow access.
- The deployed rules differ from the repository rules. Review and merge the deployed rules before publishing any changes. In particular, protect the user admin flag against self-service writes.
- The sign-in page links to missing education, terms and privacy pages.
- The repository runtime configuration is a placeholder. Netlify must generate it from the Firebase environment variables. External services and live account mutations were not tested.

## Verification

- Admin access unit tests cover signed-out users, claims, roles, admin records, denied reads and network failures.
- A local Chrome preview with mocked Firebase exercised admin sign-in, all 17 admin navigation links, signed-out and unavailable access, and user menu, balance, chart and order-side controls.
- The Firebase CLI confirmed the Ultraoptions web app and default Firestore database exist. This does not verify a real application login or production permissions.
- JavaScript syntax and inline scripts were checked locally. The existing quality check requires generated Firebase configuration.
