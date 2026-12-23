// Local browser smoke test. Requires playwright-core, bootstrap and Chrome.
// Set PREVIEW_TOOLS to the directory containing node_modules and CHROME_PATH
// to the Chrome executable. Firebase is mocked and no live data is touched.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const tools = process.env.PREVIEW_TOOLS;
const playwright = require(tools ? path.join(tools, 'node_modules/playwright-core') : 'playwright-core');
const root = path.resolve(__dirname, '..');
const jsDir = path.join(root, 'js');
const names = new Set();
for (const file of fs.readdirSync(jsDir).filter(x => x.endsWith('.js'))) {
  const source = fs.readFileSync(path.join(jsDir, file), 'utf8');
  for (const match of source.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]https:\/\/www\.gstatic\.com\/firebasejs\//g)) {
    for (const item of match[1].split(',')) {
      const name = item.trim().split(/\s+as\s+/)[0];
      if (/^\w+$/.test(name)) names.add(name);
    }
  }
}
function mockSdk() {
  const scenario = window.__scenario;
  const candidate = {
    uid: 'test-uid', email: 'test@example.com', displayName: 'Test User',
    emailVerified: true, getIdToken: async () => 'test-token', reload: async () => {}
  };
  const user = scenario === 'signed-out' || (scenario === 'admin-login' && !sessionStorage.getItem('mock-signed-in'))
    ? null : candidate;
  const auth = window.__mockAuth ||= { currentUser: user };
  const app = window.__mockApp ||= { name: '[DEFAULT]', options: {} };
  const profile = { role: scenario === 'admin' || scenario === 'admin-login' ? 'admin' : 'user', status: 'active',
    email: candidate.email, displayName: 'Test User', accountBalance: 100, kycStatus: 'verified' };
  if (scenario === 'admin-flag') profile.admin = true;
  const records = window.__mockRecords ||= {};
  const key = ref => ref.collection + '/' + ref.id;
  const snap = ref => ({
    id: ref?.id || 'test-uid',
    exists: () => ref?.collection === 'users' || !!records[key(ref)],
    data: () => ref?.collection === 'users' ? { ...profile, ...records[key(ref)] } : (records[key(ref)] || profile)
  });
  const empty = { docs: [], size: 0, empty: true, forEach() {} };
  const api = {
    initializeApp: (config, name) => name ? { name, options: config } : app,
    getApps: () => [app], getApp: () => app, getAuth: () => auth,
    getFirestore: () => ({}), getStorage: () => ({}),
    onAuthStateChanged: (a, cb) => { const t = setTimeout(() => cb(a.currentUser), 0); return () => clearTimeout(t); },
    getIdTokenResult: async () => ({ claims: {} }),
    doc: (_, collection, id) => ({ collection, id }),
    collection: (_, name) => ({ collection: name }),
    getDoc: async ref => {
      if (scenario === 'offline' && ref.collection === 'users') throw Error('offline');
      return snap(ref);
    },
    getDocs: async () => empty,
    setDoc: async (ref, data) => { records[key(ref)] = data; },
    updateDoc: async (ref, data) => { records[key(ref)] = { ...records[key(ref)], ...data }; },
    onSnapshot: (ref, cb) => { const t = setTimeout(() => cb(ref.id ? snap(ref) : empty), 0); return () => clearTimeout(t); },
    query: ref => ref, where: () => ({}), orderBy: () => ({}), limit: () => ({}),
    serverTimestamp: () => new Date(), increment: n => n,
    signInWithEmailAndPassword: async a => {
      a.currentUser = candidate;
      sessionStorage.setItem('mock-signed-in', '1');
      return { user: candidate };
    },
    signOut: async a => { a.currentUser = null; },
    GoogleAuthProvider: class {}, EmailAuthProvider: class {}, RecaptchaVerifier: class {}
  };
  return api;
}
const exportsSource = 'const api = (' + mockSdk.toString() + ')();\n' +
  [...names].map(n => 'export const ' + n + ' = api.' + n + ' || (() => {});').join('\n');
const compat = `window.firebase ||= (() => {
  const apps = [];
  const auth = () => ({ onAuthStateChanged: cb => {
    const t = setTimeout(() => cb(window.__mockAuth?.currentUser || null), 0);
    return () => clearTimeout(t);
  }, signOut: async () => {} });
  const firestore = () => ({ collection: () => ({ doc: () => ({
    onSnapshot: () => () => {}, get: async () => ({ exists: false })
  }) }) });
  return { apps, initializeApp: cfg => apps.push(cfg), auth, firestore };
})();`;
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(root, '.' + pathname);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404).end(); return;
  }
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await playwright.chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
    for (const scenario of ['admin-login', 'admin', 'admin-flag', 'user', 'offline', 'signed-out']) {
      const context = await browser.newContext();
      await context.addInitScript(s => { window.__scenario = s; }, scenario);
      await context.route('**/*', async route => {
        const url = route.request().url();
        if (url.startsWith(base)) {
          if (url.endsWith('/js/runtime-config.js')) return route.fulfill({
            contentType: 'text/javascript',
            body: "window.__ULTRA_FIREBASE_CONFIG__ = {apiKey:'test',authDomain:'test.invalid',projectId:'test',appId:'test'};"
          });
          return route.continue();
        }
        if (/gstatic\.com\/firebasejs\/10\.7\.1\/firebase-/.test(url)) {
          return route.fulfill({ contentType: 'text/javascript', body: exportsSource });
        }
        if (/gstatic\.com\/firebasejs\/.*(?:compat|firebase-app|firebase-auth|firebase-firestore).*\.js/.test(url)) {
          return route.fulfill({ contentType: 'text/javascript', body: compat });
        }
        if (tools && /cdn\.jsdelivr\.net.*bootstrap.*bundle.*\.js/.test(url)) {
          return route.fulfill({ contentType: 'text/javascript', path: path.join(tools, 'node_modules/bootstrap/dist/js/bootstrap.bundle.min.js') });
        }
        if (/cdn\.jsdelivr\.net.*chart\.js/.test(url)) {
          return route.fulfill({ contentType: 'text/javascript', body: 'window.Chart = class { constructor(ctx, config) { this.data = config.data; this.canvas = ctx.canvas || ctx; } static getChart() { return null; } destroy() {} resize() {} update() {} };' });
        }
        return route.abort();
      });
      const page = await context.newPage();
      const runtimeErrors = [];
      page.on('pageerror', error => runtimeErrors.push(error.message));
      page.setDefaultTimeout(10000);
      const adminReady = ['admin', 'admin-login', 'admin-flag'].includes(scenario)
        ? page.waitForEvent('console', { predicate: message => message.text().includes('Enhanced Admin Dashboard initialized successfully'), timeout: 10000 })
        : null;
      if (scenario === 'admin-login') {
        await page.goto(base + '/auth.html', { waitUntil: 'domcontentloaded' });
        await page.locator('#loginEmail').fill('test@example.com');
        await page.locator('#loginPassword').fill('test-password');
        await page.locator('#loginForm button[type="submit"]').click();
        await page.waitForURL('**/admin.html');
      } else {
        await page.goto(base + '/admin.html', { waitUntil: 'domcontentloaded' });
      }
      if (['admin', 'admin-login', 'admin-flag'].includes(scenario)) {
        await adminReady;
        const sections = await page.locator('.nav-link[data-section]').evaluateAll(links => links.map(link => link.dataset.section));
        for (const section of sections) {
          await page.locator('.nav-link[data-section="' + section + '"]').first().dispatchEvent('click');
          assert.equal(await page.evaluate(() => window.adminDashboard.currentPage), section, 'Navigation failed: ' + section);
          await page.waitForTimeout(50);
        }
        assert.equal(await page.locator('#admin-access-gate').count(), 0);
        console.log('Checked ' + sections.length + ' admin navigation controls');
      } else if (scenario === 'signed-out') {
        await page.waitForURL('**/auth.html');
      } else {
        await page.locator('#admin-access-gate').waitFor();
        assert.match(await page.locator('#admin-access-gate').innerText(), scenario === 'offline' ? /could not verify/ : /does not have/);
        assert.equal(await page.evaluate(() => !!window.__mockAuth?.currentUser), true);
      }
      console.log(scenario + ' admin gate passed');
      if (scenario === 'admin' || scenario === 'user') {
        await page.goto(base + '/dashboard.html', { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => !!window.dashboardManager?.currentUser, null, { polling: 100, timeout: 10000 });
        await page.locator('#market-chart').waitFor();
        await page.setViewportSize({ width: 390, height: 844 });
        await page.locator('#menuToggle').click();
        await page.waitForFunction(() => document.querySelector('#sidebarMenu')?.classList.contains('active'),
          null, { polling: 100, timeout: 5000 });
        await page.locator('#menuToggle').click();
        await page.locator('[data-vo-toggle="profile-menu"]').click();
        assert.equal(await page.locator('#profile-menu').isVisible(), true);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#profile-menu').isVisible(), false);
        await page.locator('.vo-balance-toggle').click();
        assert.equal(await page.locator('.vo-balance-toggle').getAttribute('aria-label'), 'Show balances');
        await page.locator('.tab-btn[data-category="forex"]').click();
        assert.match(await page.locator('.tab-btn[data-category="forex"]').getAttribute('class'), /active/);
        await page.locator('.timeframe-btn[data-timeframe="1W"]').click();
        assert.match(await page.locator('.timeframe-btn[data-timeframe="1W"]').getAttribute('class'), /active/);
        await page.locator('[data-vo-side="sell"]').click();
        assert.equal(await page.locator('#voTradeSide').inputValue(), 'sell');
        console.log(scenario + ' user dashboard session and menu controls passed');
      }
      assert.deepEqual(runtimeErrors, [], 'Uncaught browser errors in ' + scenario);
      await context.close();
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
