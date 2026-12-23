import { auth, db } from './firebase-config.js';
import {
  collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, query, where,
  serverTimestamp, runTransaction, increment
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { onAuthStateChanged, getIdTokenResult } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';

const $ = (id) => document.getElementById(id);
const esc = (value='') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let traders = [];
let codes = [];
let editingTraderId = null;

function notify(message, type='success') {
  if (window.adminDashboard?.showNotification) window.adminDashboard.showNotification(message, type);
  else alert(message);
}
function makeCode() {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
}
function ensureUI() {
  const tradingLink = document.querySelector('.nav-link[data-section="trading"]');
  const tradingSection = $('trading');
  if (!tradingLink || !tradingSection || $('copy-trading')) return;
  tradingLink.closest('.nav-item')?.insertAdjacentHTML('afterend', `
    <li class="nav-item"><a class="nav-link" href="#copy-trading" data-copy-trading-nav="true"><i class="fas fa-users-cog"></i><span>Copy Trading</span></a></li>`);
  tradingSection.insertAdjacentHTML('afterend', `
    <section id="copy-trading" class="admin-section">
      <div class="section-header mb-4"><h1 class="h3 mb-1"><i class="fas fa-users-cog me-2"></i>Copy Trading Management</h1>
      <p class="text-muted">Create multiple trader profiles, issue registration codes and assign users to more than one trader.</p></div>
      <div class="row g-4">
        <div class="col-xl-5"><div class="card bg-dark text-white"><div class="card-header"><h5 class="mb-0" id="traderFormTitle">Add trader</h5></div>
          <div class="card-body"><form id="copyTraderForm">
            <label class="form-label" for="ctName">Trader name *</label><input class="form-control mb-3" id="ctName" required maxlength="80">
            <label class="form-label" for="ctPhoto">Profile image URL</label><input class="form-control mb-3" id="ctPhoto" type="url" placeholder="https://...">
            <label class="form-label" for="ctStrategy">Trading strategy</label><input class="form-control mb-3" id="ctStrategy" maxlength="120">
            <label class="form-label" for="ctRisk">Risk level</label><select class="form-select mb-3" id="ctRisk"><option>Low</option><option selected>Medium</option><option>High</option></select>
            <label class="form-label" for="ctBio">Trader description</label><textarea class="form-control mb-3" id="ctBio" rows="3" maxlength="600"></textarea>
            <div class="form-check mb-3"><input class="form-check-input" type="checkbox" id="ctActive" checked><label class="form-check-label" for="ctActive">Trader is active and available</label></div>
            <button class="btn btn-primary" type="submit"><i class="fas fa-save me-1"></i>Save trader</button>
            <button class="btn btn-outline-light ms-2" type="button" id="ctReset">Clear</button>
          </form></div></div></div>
        <div class="col-xl-7"><div class="card bg-dark text-white"><div class="card-header d-flex justify-content-between"><h5 class="mb-0">Trader profiles</h5><button class="btn btn-sm btn-outline-light" id="ctRefresh">Refresh</button></div>
          <div class="table-responsive"><table class="table table-dark table-hover mb-0"><thead><tr><th>Trader</th><th>Strategy</th><th>Status</th><th>Actions</th></tr></thead><tbody id="ctTraderRows"><tr><td colspan="4">Loading traders…</td></tr></tbody></table></div></div></div>
        <div class="col-xl-5"><div class="card bg-dark text-white"><div class="card-header"><h5 class="mb-0">Issue trader code</h5></div><div class="card-body">
          <label class="form-label" for="ctCodeTrader">Trader</label><select class="form-select mb-3" id="ctCodeTrader"></select>
          <button class="btn btn-primary" id="ctGenerateCode" type="button">Generate unique code</button><div class="small text-muted mt-2">Codes are generated dynamically and can be revoked without editing website code.</div>
        </div></div></div>
        <div class="col-xl-7"><div class="card bg-dark text-white"><div class="card-header"><h5 class="mb-0">Trader codes</h5></div><div class="table-responsive"><table class="table table-dark table-hover mb-0"><thead><tr><th>Code</th><th>Trader</th><th>Status</th><th>Action</th></tr></thead><tbody id="ctCodeRows"><tr><td colspan="4">Loading codes…</td></tr></tbody></table></div></div></div>
        <div class="col-12"><div class="card bg-dark text-white"><div class="card-header"><h5 class="mb-0">Assign a user to multiple traders</h5></div><div class="card-body">
          <div class="row g-3 align-items-end"><div class="col-md-4"><label class="form-label" for="ctUserEmail">User email</label><input class="form-control" type="email" id="ctUserEmail" placeholder="user@example.com"></div>
          <div class="col-md-6"><label class="form-label" for="ctAssignTraders">Select one or more traders</label><select class="form-select" id="ctAssignTraders" multiple size="4"></select></div>
          <div class="col-md-2"><button class="btn btn-success w-100" id="ctAssign" type="button">Assign</button></div></div>
          <small class="text-muted d-block mt-2">Selecting several traders assigns the same account to each selected trader. Existing assignments are retained.</small>
        </div></div></div>
      </div>
    </section>`);
  document.querySelector('[data-copy-trading-nav]')?.addEventListener('click', e => {
    e.preventDefault();
    document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-link[data-section], [data-copy-trading-nav]').forEach(a => a.classList.remove('active'));
    $('copy-trading').classList.add('active');
    e.currentTarget.classList.add('active');
    loadAll().catch(err => notify(err.message, 'error'));
  });
  $('copyTraderForm').addEventListener('submit', saveTrader);
  $('ctReset').addEventListener('click', resetForm);
  $('ctRefresh').addEventListener('click', () => loadAll().catch(err => notify(err.message, 'error')));
  $('ctGenerateCode').addEventListener('click', issueCode);
  $('ctAssign').addEventListener('click', assignUser);
  $('ctTraderRows').addEventListener('click', handleTraderAction);
  $('ctCodeRows').addEventListener('click', handleCodeAction);
}
function resetForm() {
  editingTraderId = null;
  $('copyTraderForm').reset();
  $('ctActive').checked = true;
  $('traderFormTitle').textContent = 'Add trader';
}
async function loadAll() {
  const [traderSnap, codeSnap] = await Promise.all([
    getDocs(query(collection(db, 'traders'))),
    getDocs(query(collection(db, 'traderCodes')))
  ]);
  traders = traderSnap.docs.map(d => ({id:d.id,...d.data()})).sort((a,b)=>(a.name||'').localeCompare(b.name||''));
  codes = codeSnap.docs.map(d => ({id:d.id,...d.data()})).sort((a,b)=>(a.code||'').localeCompare(b.code||''));
  renderTraders(); renderCodes(); renderTraderOptions();
}
function renderTraders() {
  $('ctTraderRows').innerHTML = traders.length ? traders.map(t => `<tr><td><strong>${esc(t.name)}</strong><div class="small text-muted">${esc(t.riskLevel||'Medium')} risk · ${Number(t.followerCount||0)} followers</div></td><td>${esc(t.strategy||'—')}</td><td><span class="badge ${t.isActive===false?'bg-secondary':'bg-success'}">${t.isActive===false?'Inactive':'Active'}</span></td><td><button class="btn btn-sm btn-outline-info me-1" data-edit-trader="${esc(t.id)}">Edit</button><button class="btn btn-sm btn-outline-warning" data-toggle-trader="${esc(t.id)}">${t.isActive===false?'Activate':'Deactivate'}</button></td></tr>`).join('') : '<tr><td colspan="4" class="text-center">No trader profiles yet.</td></tr>';
}
function renderCodes() {
  $('ctCodeRows').innerHTML = codes.length ? codes.map(c => `<tr><td><code>${esc(c.code||c.id)}</code></td><td>${esc(c.traderName||traders.find(t=>t.id===c.traderId)?.name||'Unknown')}</td><td><span class="badge ${c.status==='active'?'bg-success':'bg-secondary'}">${esc(c.status||'active')}</span></td><td>${c.status==='active'?'<button class="btn btn-sm btn-outline-danger" data-revoke-code="'+esc(c.id)+'">Revoke</button>':'—'}</td></tr>`).join('') : '<tr><td colspan="4" class="text-center">No codes issued yet.</td></tr>';
}
function renderTraderOptions() {
  const options = traders.filter(t=>t.isActive!==false).map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
  $('ctCodeTrader').innerHTML = '<option value="">Choose trader…</option>'+options;
  $('ctAssignTraders').innerHTML = options;
}
async function saveTrader(event) {
  event.preventDefault();
  const name = $('ctName').value.trim();
  if (!name) return notify('Trader name is required.', 'error');
  const data = {name,photoUrl:$('ctPhoto').value.trim(),strategy:$('ctStrategy').value.trim(),riskLevel:$('ctRisk').value,bio:$('ctBio').value.trim(),isActive:$('ctActive').checked,updatedAt:serverTimestamp()};
  try {
    if (editingTraderId) await updateDoc(doc(db,'traders',editingTraderId),data);
    else await addDoc(collection(db,'traders'),{...data,followerCount:0,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid});
    resetForm(); await loadAll(); notify('Trader profile saved.');
  } catch(error) { console.error(error); notify('Could not save trader: '+error.message,'error'); }
}
function handleTraderAction(event) {
  const editId=event.target.closest('[data-edit-trader]')?.dataset.editTrader;
  const toggleId=event.target.closest('[data-toggle-trader]')?.dataset.toggleTrader;
  if(editId){const t=traders.find(x=>x.id===editId);if(!t)return;editingTraderId=t.id;$('ctName').value=t.name||'';$('ctPhoto').value=t.photoUrl||'';$('ctStrategy').value=t.strategy||'';$('ctRisk').value=t.riskLevel||'Medium';$('ctBio').value=t.bio||'';$('ctActive').checked=t.isActive!==false;$('traderFormTitle').textContent='Edit trader';window.scrollTo({top:0,behavior:'smooth'});}
  if(toggleId){const t=traders.find(x=>x.id===toggleId);if(t)updateDoc(doc(db,'traders',toggleId),{isActive:t.isActive===false,updatedAt:serverTimestamp()}).then(loadAll).then(()=>notify('Trader status updated.')).catch(e=>notify(e.message,'error'));}
}
async function issueCode() {
  const trader=traders.find(t=>t.id===$('ctCodeTrader').value);
  if(!trader)return notify('Choose an active trader first.','error');
  try {
    let code=makeCode(), ref=doc(db,'traderCodes',code);
    while((await getDoc(ref)).exists()){code=makeCode();ref=doc(db,'traderCodes',code);}
    await setDoc(ref,{code,traderId:trader.id,traderName:trader.name,status:'active',createdAt:serverTimestamp(),createdBy:auth.currentUser.uid});
    await loadAll(); notify('New trader code: '+code);
    if(navigator.clipboard?.writeText) navigator.clipboard.writeText(code).catch(()=>{});
  } catch(error){console.error(error);notify('Could not generate code: '+error.message,'error');}
}
async function handleCodeAction(event) {
  const id=event.target.closest('[data-revoke-code]')?.dataset.revokeCode;
  if(!id)return;
  if(!confirm('Revoke this code? New registrations will no longer be able to use it.'))return;
  try{await updateDoc(doc(db,'traderCodes',id),{status:'revoked',revokedAt:serverTimestamp(),revokedBy:auth.currentUser.uid});await loadAll();notify('Code revoked.');}
  catch(error){notify('Could not revoke code: '+error.message,'error');}
}
async function assignUser() {
  const email=$('ctUserEmail').value.trim().toLowerCase();
  const selected=Array.from($('ctAssignTraders').selectedOptions).map(o=>o.value);
  if(!email||!selected.length)return notify('Enter a user email and select at least one trader.','error');
  try{
    const userSnap=await getDocs(query(collection(db,'users'),where('email','==',email)));
    if(userSnap.empty)return notify('No user account was found for that email.','error');
    const userId=userSnap.docs[0].id;
    for(const traderId of selected){
      await runTransaction(db,async tx=>{
        const followRef=doc(db,'follows',userId+'_'+traderId), traderRef=doc(db,'traders',traderId);
        const [followSnap,traderSnap]=await Promise.all([tx.get(followRef),tx.get(traderRef)]);
        if(!traderSnap.exists()||traderSnap.data().isActive===false)throw new Error('One selected trader is unavailable.');
        if(!followSnap.exists()){
          tx.set(followRef,{followerId:userId,traderId,status:'active',source:'admin',createdAt:serverTimestamp(),createdBy:auth.currentUser.uid});
          tx.update(traderRef,{followerCount:increment(1),updatedAt:serverTimestamp()});
        } else if(followSnap.data().status!=='active') {
          tx.update(followRef,{status:'active',updatedAt:serverTimestamp()});
          tx.update(traderRef,{followerCount:increment(1),updatedAt:serverTimestamp()});
        }
      });
    }
    notify('User assigned to '+selected.length+' trader(s).');
  }catch(error){console.error(error);notify('Assignment failed: '+error.message,'error');}
}
onAuthStateChanged(auth,user=>{
  if(!user)return;
  Promise.all([getDoc(doc(db,'users',user.uid)), getIdTokenResult(user)]).then(([snap, token])=>{
    const data = snap.exists() ? snap.data() : {};
    if(!(data.role==='admin'||data.admin===true||token?.claims?.admin===true))return;
    ensureUI();
  }).catch(error=>console.error('Copy Trading admin initialization failed:',error));
});
