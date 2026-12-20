# Ultra Options Theme

Ultra Options Theme is a black-and-red options/trading platform rebrand built from the supplied static multi-page application. Existing authentication, Firebase database/storage usage, wallet, KYC, trading, portfolio, funding, withdrawal, and admin workflows are retained.

## Netlify deployment

This project is configured for Netlify static hosting. Set these environment variables in **Site configuration → Environment variables** before deploying:

```text
FIREBASE_API_KEY
FIREBASE_AUTH_DOMAIN
FIREBASE_PROJECT_ID
FIREBASE_STORAGE_BUCKET
FIREBASE_MESSAGING_SENDER_ID
FIREBASE_APP_ID
```

`FIREBASE_MEASUREMENT_ID` is optional. Optional market/API integrations used by the existing code include `ALPHA_VANTAGE_API_KEY`, `FINNHUB_API_KEY`, `POLYGON_API_KEY`, `NEWS_API_KEY`, `METAAPI_TOKEN`, and `METAAPI_ACCOUNT_ID`.

Netlify runs `node scripts/build-config.js` during the build and writes `js/runtime-config.js` from those variables. The build now stops with a clear error if any required Firebase value is missing, rather than publishing a site whose sign-in and registration cannot initialize. The committed runtime file is intentionally blank; real Firebase values must be configured in Netlify and must not be committed. `.env.example` lists the same variable names for local setup.

## Local preview

Run a static server from the project root:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080/`. Firebase-backed flows require the runtime configuration values. Run `node scripts/build-config.js` first after setting the required Firebase environment variables.

## Automated checks

GitHub Actions runs on pushes and pull requests to `main`. It checks the 17 primary pages, confirms that the Vantage stylesheets are linked on the intended pages, checks stylesheet brace balance and mobile breakpoints, generates a test-only Firebase runtime configuration, and verifies the generated required config fields. These are static/build checks; they do not authenticate against the live Firebase project or prove Google sign-in, registration, or password reset end to end.

## Project notes

The front end is plain HTML5/CSS3/ES modules with no front-end package install required. `netlify.toml` publishes the repository root. The visual system is layered over the existing page markup so original DOM IDs and event handlers remain available.
