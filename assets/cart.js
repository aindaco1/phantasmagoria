'use strict';
// Local adapter for Store's product buttons and Platform's header.
// Accept only known IDs. Derive all display amounts from this build's catalog.
(()=>{
  const storageKey='ph.preview.v1';
  const catalog=new Map();
  for(const item of JSON.parse(document.getElementById('catalog').textContent)){
    if(item.variants?.length){
      for(const v of item.variants)catalog.set(item.sku+'__'+v.id,{label:item.label+' · '+v.name,price:v.price,inventory:item.inventory==null?null:v.inventory});
    }else catalog.set(item.sku,item);
  }
  const cart=document.getElementById('cart'),lines=cart.querySelector('#lines');
  let basket=new Map(),notify=()=>{};
  const limit=id=>Math.min(999,catalog.get(id)?.inventory??999);
  function persist(){
    if(window!==window.top)return; // Editor previews cannot rewrite the storefront cart.
    try{localStorage.setItem(storageKey,JSON.stringify([...basket]))}catch{}
  }
  function read(){
    try{
      const saved=JSON.parse(localStorage.getItem(storageKey)||'[]');
      basket=new Map();
      for(const [id,n] of saved){
        if(catalog.has(id)&&Number.isSafeInteger(n)&&n>0&&n<=999&&limit(id))basket.set(id,Math.min(n,limit(id)));
      }
      if(JSON.stringify(saved)!==JSON.stringify([...basket]))persist();
    }catch{}
  }
  const cents=value=>Math.round(value*100);
  const money=value=>'$'+(value%100?(value/100).toFixed(2):value/100);
  function summary(){
    let count=0,total=0;
    for(const [id,n] of basket){count+=n;total+=cents(catalog.get(id).price)*n}
    return {count,total};
  }
  function el(type,text,cls){
    const element=document.createElement(type);element.textContent=text;
    if(cls)element.className=cls;
    return element;
  }
  // Store owns selection, pricing and availability text. Cap quantities against
  // the same snapshot, including units already in this browser's cart.
  const purchases=document.querySelectorAll('[data-store-product-controls]');
  function stock(controls){
    const buy=controls.querySelector('.store-add-item'),qty=controls.querySelector('[data-store-quantity]');
    const id=buy.dataset.itemId,max=limit(id),remaining=max-(basket.get(id)||0);
    let refresh=buy.dataset.full==='true'&&remaining>0;
    if(qty){
      const value=String(Math.max(1,Math.min(remaining,Number(qty.value))));
      if(qty.value!==value){qty.value=value;refresh=true}
      controls.querySelector('[data-store-quantity-step="1"]').disabled=Number(value)>=remaining;
      controls.querySelector('[data-store-quantity-step="-1"]').disabled=Number(value)<=1;
    }
    if(refresh)controls.dispatchEvent(new Event('input',{bubbles:true}));
    buy.dataset.full=String(max>0&&remaining<=0);
    if(buy.dataset.full==='true'){
      buy.disabled=true;
      buy.setAttribute('aria-disabled','true');
      buy.textContent='Maximum in cart';
    }
  }
  // Only load the estimate UI when a local shopper opens a non-empty basket.
  let estimator;
  function estimate(){
    if(!['localhost','127.0.0.1'].includes(location.hostname))return;
    if(!basket.size&&!estimator)return;
    const root=cart.querySelector('#estimate');
    estimator??=import('./cart-estimate.js').then(module=>module.mount(root,money));
    estimator.then(refresh=>refresh([...basket],summary().total)).catch(()=>{
      root.hidden=false;root.textContent='Estimate unavailable. Reload the cart to try again.';
    });
  }
  function draw(){
    lines.replaceChildren();
    if(!basket.size)lines.append(el('p',lines.dataset.empty));
    for(const [id,n] of basket){
      const {label,price}=catalog.get(id);
      const row=el('div','','line'),top=el('div','','split'),controls=el('div','','row');
      top.append(el('b',label),el('span',money(n*cents(price))));
      for(const [text,delta,name] of [['−',-1,'Decrease'],['+',1,'Increase'],['Remove',-n,'Remove']]){
        const btn=el('button',text);
        btn.setAttribute('aria-label',name+' '+label);
        if((n===1&&delta===-1&&text==='−')||(n>=limit(id)&&delta===1))btn.disabled=true;
        btn.onclick=()=>{
          const index=[...lines.children].indexOf(row);
          update(id,delta);
          const next=lines.children[Math.min(index,lines.children.length-1)];
          const target=next?.querySelectorAll('button')[text==='+'?1:text==='−'?0:2];
          (target&&!target.disabled?target:next?.querySelector('button:enabled')||cart.querySelector('[data-dismiss]')).focus();
        };
        if(text==='+')controls.append(el('span',String(n)));
        controls.append(btn);
      }
      row.append(top,controls);lines.append(row);
    }
    cart.querySelector('#subtotal').textContent=money(summary().total);
    purchases.forEach(stock);notify();
    if(cart.open)estimate();
  }
  function update(id,step){
    if(!catalog.has(id)||!Number.isSafeInteger(step))return;
    const next=Math.min(limit(id),(basket.get(id)||0)+step);
    if(next>0)basket.set(id,next);else basket.delete(id);
    persist();if(cart.open)draw();
  }
  const open=()=>{
    draw();cart.showModal();estimate();
    document.getElementById('header-cart-btn').setAttribute('aria-expanded','true');
  };
  read();
  const icon=document.getElementById('header-cart-btn');
  icon.setAttribute('role','button');
  icon.setAttribute('aria-expanded','false');
  icon.setAttribute('aria-controls','cart');
  icon.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();open()}});
  window.StudioCart={
    activeRuntime:'first_party',
    // Platform formats the header in dollars. Basket math and estimates use cents.
    getDisplaySummary(){
      const {count,total}=summary();
      return {count,total:total/100};
    },
    store:{subscribe(fn){notify=fn;return ()=>{notify=()=>{}}}},
    getApi(){return {api:{theme:{cart:{open}}}}}
  };
  cart.addEventListener('close',()=>document.getElementById('header-cart-btn').setAttribute('aria-expanded','false'));
  // Store initializes each card first and handles clicks in the capture phase.
  if(purchases.length)document.addEventListener('DOMContentLoaded',()=>{
    document.addEventListener('change',event=>{
      if(event.target.matches('[data-store-variant-select]'))stock(event.target.closest('[data-store-product-controls]'));
    });
    for(const controls of purchases){
      stock(controls);
      controls.addEventListener('click',event=>{
        stock(controls);
        const buy=event.target.closest('.store-add-item');
        if(!buy||buy.disabled||!catalog.has(buy.dataset.itemId))return;
        update(buy.dataset.itemId,Number(buy.dataset.itemQuantity||1));
        open();
        cart.addEventListener('close',()=>{
          const card=controls.closest('[data-store-product-card]');
          const target=buy.disabled?controls.querySelector('select')||card.querySelector('a.product')||icon:buy;
          target.focus({preventScroll:true});
        },{once:true});
      });
    }
  });
  const reopen=document.querySelector('#reopen');
  if(reopen){reopen.onclick=open;open()}
  window.addEventListener('pageshow',e=>{if(e.persisted){read();draw()}});
  window.addEventListener('storage',e=>{if(e.key===storageKey){read();draw()}});
})();
