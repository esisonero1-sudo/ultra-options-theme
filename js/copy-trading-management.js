import { db } from './firebase-config.js';
import {
  collection, doc, getDocs, query, where, addDoc, updateDoc,
  runTransaction, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

const el = id => document.getElementById(id);
const traderForm = el('ctTraderForm');
const tradeForm = el('ctTradeForm');
const userForm = el('ctUserForm');
let traders = [];
let follows = [];
let editingTrader = null;
let editingTrade = null;
let selectedUser = null;
let busy = false;

function message(text, error = false) {
  el('ctMessage').textContent = text;
  el('ctMessage').className = 'alert ' + (error ? 'alert-danger' : 'alert-info');
}
function field(form, name) { return form.elements.namedItem(name); }
function value(form, name) { return String(field(form, name).value).trim(); }
function button(text, action) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn btn-sm btn-outline-info';
  b.textContent = text;
  b.addEventListener('click', action);
  return b;
}
function row(container, text, actions) {
  const r = document.createElement('div');
  r.className = 'd-flex align-items-center justify-content-between gap-2 border-bottom py-2';
  const label = document.createElement('span');
  label.textContent = text;
  r.append(label, ...actions);
  container.append(r);
}
function resetTrader() { editingTrader = null; traderForm.reset(); }
function resetTrade() { editingTrade = null; tradeForm.reset(); }
function renderTraders() {
  const list = el('ctTraderList');
  list.replaceChildren();
  if (!traders.length) list.textContent = 'No traders yet.';
  for (const t of traders) {
    row(list, t.name + (t.isActive === false ? ' · Inactive' : ' · Active'), [
      button('Edit', () => {
        editingTrader = t.id;
        for (const key of ['name','strategy','bio','riskLevel']) field(traderForm, key).value = t[key] || '';
        field(traderForm, 'isActive').checked = t.isActive !== false;
        traderForm.scrollIntoView({block:'center', behavior:'smooth'});
      }),
      button(t.isActive === false ? 'Activate' : 'Deactivate', () => perform(async () => {
        await updateDoc(doc(db, 'traders', t.id), {isActive:t.isActive === false, updatedAt:serverTimestamp()});
        await loadTraders();
        message('Trader status updated.');
      }))
    ]);
  }
  const tradeSelect = el('ctTradeTrader');
  const previous = tradeSelect.value;
  tradeSelect.replaceChildren(new Option('Choose trader', ''));
  const assign = el('ctAssignTraders');
  assign.replaceChildren();
  for (const t of traders) {
    tradeSelect.add(new Option(t.name, t.id));
    if (t.isActive !== false) assign.add(new Option(t.name, t.id));
  }
  if (traders.some(t => t.id === previous)) tradeSelect.value = previous;
  renderTrades();
}
function renderTrades() {
  const list = el('ctTradeList');
  list.replaceChildren();
  const trader = traders.find(t => t.id === el('ctTradeTrader').value);
  const trades = Array.isArray(trader?.copyTrades) ? trader.copyTrades : [];
  if (!trades.length) list.textContent = 'No trades for this trader.';
  for (const trade of trades) {
    row(list, [trade.symbol, trade.side, trade.entryPrice, trade.status].join(' · '), [
      button('Edit', () => {
        editingTrade = trade.id;
        for (const key of ['symbol','side','entryPrice','stopLoss','takeProfit','status','exitPrice']) {
          field(tradeForm, key).value = trade[key] ?? '';
        }
        tradeForm.scrollIntoView({block:'center', behavior:'smooth'});
      })
    ]);
  }
}
async function loadTraders() {
  const snap = await getDocs(collection(db, 'traders'));
  traders = snap.docs.map(d => ({...d.data(), id:d.id})).sort((a,b) => String(a.name).localeCompare(String(b.name)));
  renderTraders();
}
async function perform(action) {
  if (busy) return;
  busy = true;
  try { await action(); }
  catch (error) { message(error.message || 'Operation failed.', true); }
  finally { busy = false; }
}
traderForm.addEventListener('submit', event => {
  event.preventDefault();
  perform(async () => {
    const data = {name:value(traderForm,'name'), strategy:value(traderForm,'strategy'),
      bio:value(traderForm,'bio'), riskLevel:value(traderForm,'riskLevel'),
      isActive:field(traderForm,'isActive').checked, updatedAt:serverTimestamp()};
    if (!data.name) throw new Error('Enter a trader name.');
    if (editingTrader) await updateDoc(doc(db,'traders',editingTrader), data);
    else await addDoc(collection(db,'traders'), {...data, followerCount:0, createdAt:serverTimestamp()});
    resetTrader();
    await loadTraders();
    message('Trader saved.');
  });
});
function price(name, optional = false) {
  const raw = value(tradeForm, name);
  if (!raw && optional) return null;
  const n = Number(raw);
  if (!raw || !Number.isFinite(n) || n <= 0) throw new Error('Enter a positive ' + name + '.');
  return n;
}
tradeForm.addEventListener('submit', event => {
  event.preventDefault();
  perform(async () => {
    const traderId = el('ctTradeTrader').value;
    const tradeId = editingTrade || crypto.randomUUID();
    const symbol = value(tradeForm,'symbol').toUpperCase();
    if (!traderId || !symbol) throw new Error('Choose a trader and enter a symbol.');
    const trade = {id:tradeId, symbol, side:value(tradeForm,'side'), entryPrice:price('entryPrice'),
      stopLoss:price('stopLoss',true), takeProfit:price('takeProfit',true),
      status:value(tradeForm,'status'), exitPrice:price('exitPrice',true), updatedAt:Date.now()};
    if (trade.status === 'open' && trade.exitPrice !== null) throw new Error('Open trades cannot have an exit price.');
    await runTransaction(db, async tx => {
      const ref = doc(db,'traders',traderId);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Trader no longer exists.');
      const old = Array.isArray(snap.data().copyTrades) ? snap.data().copyTrades : [];
      if (editingTrade && !old.some(t => t.id === tradeId)) throw new Error('Trade no longer exists.');
      const next = editingTrade ? old.map(t => t.id === tradeId ? trade : t) : [...old, trade];
      tx.update(ref, {copyTrades:next, updatedAt:serverTimestamp()});
    });
    resetTrade();
    await loadTraders();
    message('Trade saved.');
  });
});
async function loadFollows() {
  const snap = await getDocs(query(collection(db,'follows'), where('followerId','==',selectedUser)));
  follows = snap.docs.map(d => ({...d.data(), id:d.id}));
  renderFollows();
}
function renderFollows() {
  const list = el('ctFollowList');
  list.replaceChildren();
  if (!follows.length) list.textContent = 'No subscriptions yet.';
  for (const follow of follows) {
    const select = document.createElement('select');
    select.className = 'form-select';
    for (const status of ['active','paused','cancelled']) select.add(new Option(status,status));
    select.value = follow.status || 'active';
    row(list, traders.find(t => t.id === follow.traderId)?.name || follow.traderId, [
      select, button('Save', () => perform(async () => {
        await runTransaction(db, async tx => {
          const ref = doc(db,'follows',follow.id);
          const snap = await tx.get(ref);
          if (!snap.exists()) throw new Error('Subscription no longer exists.');
          const data = snap.data();
          const traderRef = doc(db,'traders',data.traderId);
          const trader = await tx.get(traderRef);
          if (!trader.exists()) throw new Error('Trader no longer exists.');
          const delta = Number(select.value === 'active') - Number(data.status === 'active');
          tx.update(ref, {status:select.value, updatedAt:serverTimestamp()});
          if (delta) tx.update(traderRef, {followerCount:Math.max(0,Number(trader.data().followerCount || 0)+delta), updatedAt:serverTimestamp()});
        });
        await loadTraders();
        await loadFollows();
        message('Subscription updated.');
      }))
    ]);
  }
}
userForm.addEventListener('submit', event => {
  event.preventDefault();
  perform(async () => {
    selectedUser = null;
    el('ctUserPanel').hidden = true;
    const snap = await getDocs(query(collection(db,'users'), where('email','==',value(userForm,'email').toLowerCase())));
    if (snap.empty) throw new Error('User not found.');
    selectedUser = snap.docs[0].id;
    await loadFollows();
    el('ctUserPanel').hidden = false;
    message('User loaded.');
  });
});
el('ctAssign').addEventListener('click', () => perform(async () => {
  const ids = Array.from(el('ctAssignTraders').selectedOptions, o => o.value);
  if (!selectedUser || !ids.length) throw new Error('Find a user and select traders first.');
  await runTransaction(db, async tx => {
    const entries = await Promise.all(ids.map(async id => {
      const followRef = doc(db,'follows',selectedUser + '_' + id);
      const traderRef = doc(db,'traders',id);
      const [follow, trader] = await Promise.all([tx.get(followRef),tx.get(traderRef)]);
      return {id, followRef, traderRef, follow, trader};
    }));
    if (entries.some(e => !e.trader.exists() || e.trader.data().isActive === false)) throw new Error('A selected trader is inactive.');
    for (const e of entries) {
      if (e.follow.exists() && e.follow.data().status === 'active') continue;
      const data = {followerId:selectedUser, traderId:e.id, status:'active', updatedAt:serverTimestamp()};
      if (!e.follow.exists()) data.createdAt = serverTimestamp();
      tx.set(e.followRef, data, {merge:true});
      tx.update(e.traderRef, {followerCount:Number(e.trader.data().followerCount || 0)+1, updatedAt:serverTimestamp()});
    }
  });
  await loadTraders();
  await loadFollows();
  message('Trader assignments saved.');
}));
el('ctNewTrader').addEventListener('click', resetTrader);
el('ctNewTrade').addEventListener('click', resetTrade);
el('ctTradeTrader').addEventListener('change', () => { resetTrade(); renderTrades(); });
document.querySelector('[data-section="copy-trading"]').addEventListener('click', () => perform(loadTraders));
