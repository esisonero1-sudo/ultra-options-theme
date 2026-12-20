(() => {
  const $ = (selector, root=document) => root.querySelector(selector);
  const $$ = (selector, root=document) => Array.from(root.querySelectorAll(selector));
  const closeMenus = (except) => {
    $$('[data-vo-toggle]').forEach(button => {
      const target = document.getElementById(button.dataset.voToggle);
      if (target && target !== except) target.hidden = true;
      if (target !== except) button.setAttribute('aria-expanded','false');
    });
  };
  document.addEventListener('DOMContentLoaded', () => {
    const year=$('#voYear'); if(year) year.textContent=String(new Date().getFullYear());
    const welcome=$('#voWelcomeName'), name=$('#dashboard-user-name');
    if(welcome && name){
      const sync=()=>{const value=(name.textContent||'').trim();if(value&&!/loading/i.test(value))welcome.textContent=value.split(' ')[0];};
      sync();new MutationObserver(sync).observe(name,{childList:true,subtree:true,characterData:true});
    }
    // dashboard.js owns the menu click and toggles .sidebar.active; observe it here
    // rather than binding a second click handler that would cancel the first toggle.
    const menuToggle=$('#menuToggle'), sidebar=$('#sidebarMenu'), backdrop=$('#voSidebarBackdrop');
    const syncDrawer=()=>{
      if(!sidebar||!menuToggle)return;
      const open=sidebar.classList.contains('active');
      menuToggle.setAttribute('aria-expanded',String(open));
      menuToggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
      if(backdrop)backdrop.classList.toggle('is-open',open);
      document.body.classList.toggle('vo-drawer-open',open);
    };
    if(menuToggle&&sidebar){
      new MutationObserver(syncDrawer).observe(sidebar,{attributes:true,attributeFilter:['class']});
      syncDrawer();
      if(backdrop)backdrop.addEventListener('click',()=>sidebar.classList.remove('active'));
      $$('.vo-nav-link',sidebar).forEach(link=>link.addEventListener('click',()=>{if(window.innerWidth<=820)sidebar.classList.remove('active');}));
      window.addEventListener('resize',()=>{if(window.innerWidth>820)sidebar.classList.remove('active');});
    }
    $$('[data-vo-toggle]').forEach(button=>button.addEventListener('click',event=>{
      event.stopPropagation();
      const panel=document.getElementById(button.dataset.voToggle);if(!panel)return;
      const opening=panel.hidden;closeMenus(panel);panel.hidden=!opening;
      button.setAttribute('aria-expanded',String(opening));
    }));
    document.addEventListener('click',event=>{if(!event.target.closest('.vo-menu-wrap'))closeMenus(null);});
    document.addEventListener('keydown',event=>{if(event.key==='Escape'){closeMenus(null);if(window.innerWidth<=820&&sidebar)sidebar.classList.remove('active');}});
    let hidden=false;const balanceToggle=$('[data-vo-balance-toggle]');
    if(balanceToggle)balanceToggle.addEventListener('click',()=>{
      hidden=!hidden;$$('.vo-private-balance').forEach(el=>el.classList.toggle('is-hidden',hidden));
      balanceToggle.innerHTML=hidden?'<i class="far fa-eye-slash"></i>':'<i class="far fa-eye"></i>';
      balanceToggle.setAttribute('aria-label',hidden?'Show balances':'Hide balances');
    });
    const mirror=()=>{
      const source=$('#walletBalance'),target=$('[data-balance-display="main"]'),finance=$('#voFinanceBalance');
      if(source){if(target)target.textContent=source.textContent;if(finance)finance.textContent=source.textContent;}
      const profits=$('#receivedProfits'),deposits=$('#totalDeposits');
      if(profits&&$('#voFinanceProfits'))$('#voFinanceProfits').textContent=profits.textContent;
      if(deposits&&$('#voFinanceDeposits'))$('#voFinanceDeposits').textContent=deposits.textContent;
    };
    ['walletBalance','receivedProfits','totalDeposits'].forEach(id=>{
      const el=document.getElementById(id);if(el)new MutationObserver(mirror).observe(el,{childList:true,subtree:true,characterData:true});
    });
    mirror();
    const firstAvatar=$('.avatar-initial');
    if(firstAvatar){
      const syncAvatars=()=>{$$('.avatar-initial').forEach(el=>{if(el!==firstAvatar)el.textContent=firstAvatar.textContent;});};
      syncAvatars();new MutationObserver(syncAvatars).observe(firstAvatar,{childList:true,subtree:true,characterData:true});
    }
    const kyc=$('#kycBadge'),summary=$('#voKycSummary');
    if(kyc&&summary){
      const update=()=>{const value=(kyc.textContent||'KYC').trim().toLowerCase();summary.textContent=value.includes('verified')?'Verified':value.includes('pending')?'Pending':'Action required';};
      update();new MutationObserver(update).observe(kyc,{childList:true,subtree:true,characterData:true,attributes:true});
    }
    const asset=$('#assetSelector'),instrument=$('#voChartInstrument');
    if(asset&&instrument){
      const update=()=>{instrument.textContent=asset.options[asset.selectedIndex]?.textContent||'Selected market';};
      update();asset.addEventListener('change',update);$$('.tab-btn').forEach(btn=>btn.addEventListener('click',()=>setTimeout(update,100)));
    }
    const tradeSide=$('#voTradeSide');
    $$('[data-vo-side]').forEach(button=>button.addEventListener('click',()=>{
      const side=button.dataset.voSide==='sell'?'sell':'buy';
      if(tradeSide)tradeSide.value=side;
      $$('[data-vo-side]').forEach(item=>{
        const active=item.dataset.voSide===side;
        item.classList.toggle('is-buy',active&&side==='buy');
        item.classList.toggle('is-sell',active&&side==='sell');
        item.setAttribute('aria-pressed',String(active));
      });
    }));
    const tradeForm=$('#voQuickTradeForm');
    if(tradeForm)tradeForm.addEventListener('submit',event=>{
      event.preventDefault();
      const asset=$('#voTradeAsset')?.value||'EUR/USD';
      const volume=Number($('#voTradeVolume')?.value);
      const side=tradeSide?.value==='sell'?'sell':'buy';
      const stopLoss=$('#voTradeStopLoss')?.value||'';
      const takeProfit=$('#voTradeTakeProfit')?.value||'';
      if(!Number.isFinite(volume)||volume<0.01){window.alert('Enter a valid volume of at least 0.01 lots.');return;}
      const draft={symbol:asset,volume,side,stopLoss:stopLoss?Number(stopLoss):null,takeProfit:takeProfit?Number(takeProfit):null,createdAt:new Date().toISOString()};
      try{sessionStorage.setItem('ultraOptions.dashboardOrderDraft',JSON.stringify(draft));}
      catch(error){window.alert('Your browser could not save the draft. Open the trading terminal and enter the order there.');window.location.href='platform.html';return;}
      window.location.href='platform.html';
    });
    const modal=$('#tradingModal');
    if(modal)modal.addEventListener('click',event=>{if(event.target===modal)modal.style.display='none';});
    $$('.vo-nav-link').forEach(link=>{if(new URL(link.href,location.href).pathname===location.pathname)link.classList.add('is-active');});
  });
})();