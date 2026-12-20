const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');

const root = path.resolve(__dirname, '..');
const port = 4173;
const base = 'http://127.0.0.1:' + port;
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
  cwd: root,
  stdio: 'ignore'
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

(async () => {
  let browser;
  try {
    await sleep(1200);
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
    const failures = [];
    page.on('pageerror', (error) => failures.push({ url: page.url(), stack: error.stack || error.message }));

    await page.goto(base + '/auth.html', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.locator('body').waitFor();
    await page.locator('.auth-tab[data-tab="register"]').click();
    if (!(await page.locator('#register-form').evaluate((el) => el.classList.contains('active')))) {
      throw new Error('Register tab did not activate on auth.html');
    }
    await page.locator('.auth-tab[data-tab="login"]').click();
    if (!(await page.locator('#login-form').evaluate((el) => el.classList.contains('active')))) {
      throw new Error('Login tab did not activate on auth.html');
    }
    if (!(await page.locator('#loginGoogleBtn').count())) {
      throw new Error('Google sign-in control is missing from auth.html');
    }

    const pages = [
      'dashboard.html',
      'account.html',
      'funding.html',
      'platform.html',
      'trading-bots.html',
      'forgot-password.html'
    ];
    for (const route of pages) {
      await page.goto(base + '/' + route, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.locator('body').waitFor();
      if (route === 'platform.html') {
        await sleep(500);
        if (new URL(page.url()).pathname.endsWith('/auth.html')) {
          console.log('platform.html correctly redirects an unauthenticated visitor to auth.html');
          continue;
        }
      }
      const themeLoaded = await page.locator('link[href="css/vantage-theme.css"]').count();
      if (!themeLoaded) throw new Error(route + ' is missing the Vantage base stylesheet link');
    }

    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ['auth.html', ...pages]) {
      await page.goto(base + '/' + route, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.locator('body').waitFor();
      await sleep(250);
      const dimensions = await page.evaluate(() => ({
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth
      }));
      if (dimensions.document > dimensions.viewport + 3) {
        throw new Error(route + ' overflows horizontally on mobile: ' + JSON.stringify(dimensions));
      }
    }

    if (failures.length) {
      throw new Error('Browser page errors: ' + JSON.stringify(failures));
    }
    console.log('Browser smoke checks passed: auth tab interaction, protected-page redirect handling, five public page loads, and seven mobile viewport overflow checks.');
  } catch (error) {
    console.error(error.stack || error);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
})();
