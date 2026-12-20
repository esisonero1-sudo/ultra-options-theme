const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const requiredPages = [
  'index.html', 'auth.html', 'dashboard.html', 'admin.html',
  'account.html', 'funding.html', 'withdrawal.html', 'history.html',
  'profile.html', 'kyc-portal.html', 'wallet-portal.html',
  'platform.html', 'trading-bots.html', 'prop-accounts.html',
  'crypto-purchase-portal.html', 'forgot-password.html', 'reset-password.html'
];
const requiredStyles = [
  'css/vantage-theme.css',
  'css/vantage-refinement.css',
  'css/vantage-secondary.css',
  'css/vantage-trading.css',\n  'css/admin-vantage-refinement.css'
];
const errors = [];
const check = (condition, message) => { if (!condition) errors.push(message); };

for (const file of requiredPages) {
  const fullPath = path.join(root, file);
  check(fs.existsSync(fullPath), 'Missing page: ' + file);
  if (!fs.existsSync(fullPath)) continue;
  const html = fs.readFileSync(fullPath, 'utf8');
  check(/<html[\s>]/i.test(html), file + ' has no HTML root');
  check(/name=["']viewport["']/i.test(html), file + ' is missing a viewport meta tag');
  for (const style of requiredStyles) {
    if (file === 'index.html' || file === 'auth.html') continue;
    if (style === 'css/vantage-refinement.css' && file !== 'dashboard.html') continue;\n    if (style === 'css/admin-vantage-refinement.css' && file !== 'admin.html') continue;
    if (style === 'css/vantage-secondary.css' && !['account.html','funding.html','withdrawal.html','history.html','profile.html','kyc-portal.html','wallet-portal.html'].includes(file)) continue;
    if (style === 'css/vantage-trading.css' && !['platform.html','trading-bots.html','prop-accounts.html','crypto-purchase-portal.html','forgot-password.html','reset-password.html'].includes(file)) continue;
    check(html.includes(style), file + ' does not load ' + style);
  }
}

for (const file of requiredStyles) {
  const fullPath = path.join(root, file);
  check(fs.existsSync(fullPath), 'Missing stylesheet: ' + file);
  if (!fs.existsSync(fullPath)) continue;
  const css = fs.readFileSync(fullPath, 'utf8');
  const opens = (css.match(/{/g) || []).length;
  const closes = (css.match(/}/g) || []).length;
  check(opens === closes, file + ' has unbalanced CSS braces (' + opens + ' open / ' + closes + ' close)');
  check(/@media\s*\(max-width:/i.test(css), file + ' has no mobile breakpoint');
}

const runtimePath = path.join(root, 'js/runtime-config.js');
check(fs.existsSync(runtimePath), 'Missing generated js/runtime-config.js');
if (fs.existsSync(runtimePath)) {
  const runtime = fs.readFileSync(runtimePath, 'utf8');
  for (const key of ['apiKey','authDomain','projectId','storageBucket','messagingSenderId','appId']) {
    const match = runtime.match(new RegExp('"' + key + '"\\s*:\\s*"([^"]*)"'));
    check(!!match && !!match[1].trim(), 'Generated Firebase runtime config is missing ' + key);
  }
}

if (errors.length) {
  console.error('Quality checks failed:');
  for (const error of errors) console.error(' - ' + error);
  process.exit(1);
}
console.log('Quality checks passed: ' + requiredPages.length + ' pages, ' + requiredStyles.length + ' stylesheets, and Firebase runtime config.');
