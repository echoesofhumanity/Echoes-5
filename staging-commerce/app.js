(function(){'use strict';
 const embedded=location.pathname.endsWith('/shared.html');const i18n=EchoesCommerceI18n,t=i18n.t,stateLabel=value=>t('state.'+value),error=i18n.error;let cached=null;
 i18n.apply();
 const $=id=>document.getElementById(id),say=text=>$('status').textContent=text;let client,pending=null,busy=false,epoch=0;const controlStates=new Map();
 const make=(tag,text,parent)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(parent)parent.append(node);return node;};
 try{client=embedded?window.EchoesEmbeddedSession:EchoesStagingCommerce.create({publishableKey:window.EchoesStagingCommerceConfig?.publishableKey,fetch:window.EchoesStagingCommerceConfig?.fetch||window.fetch});if(!client)throw Error('shared_session_required');$('setup').textContent=t('ready');$('login').querySelector('button').disabled=false;}catch(e){$('setup').textContent=t('setupError');}
 function lock(value){busy=value;$('language').disabled=value;document.querySelectorAll('#workspace button').forEach(b=>{if(value){if(!controlStates.has(b))controlStates.set(b,b.disabled);b.disabled=true;}else if(controlStates.has(b))b.disabled=controlStates.get(b);});if(!value)controlStates.clear();}
 function button(parent,label,kind,action,order,data={}){const b=make('button',label,parent);b.type='button';b.onclick=()=>run({kind,action,orderId:order.id,expected:order.version,requestId:crypto.randomUUID(),data});return b;}
 async function refresh(){const version=epoch,[state,items]=await Promise.all([client.snapshot(),client.library()]);if(version!==epoch)return;cached={state,items};render(state,items);
 }
 function render(state,items){
  $('balance').textContent=t('balance',{n:state.balance_ec});
  for(const id of ['products','orders','library','reviews','ledger'])$(id).replaceChildren();
  for(const p of state.products){const row=make('div',undefined,$('products'));row.className='cart-line';make('label',p.title+' · '+p.variant+' · '+p.price_ec+' EC · '+t('stock',{n:p.stock}),row);const q=make('input',undefined,row);q.type='number';q.min='0';q.max=String(Math.min(99,p.stock));q.value='0';q.dataset.variant=p.variant_id;q.setAttribute('aria-label',t('quantity',{title:p.title}));q.disabled=p.stock<1||(p.kind==='digital'&&!p.file_ready);if(q.disabled&&p.kind==='digital')make('span',t('filePending'),row);}
  for(const o of state.orders){const card=make('article',undefined,$('orders'));make('h3',o.id,card);make('p',stateLabel(o.status)+' · v'+o.version+' · '+o.total_ec+' EC',card);
   if(o.status==='reserved'){button(card,t('pay'),'checkout','pay',o);button(card,t('cancel'),'checkout','cancel',o);if(Date.parse(o.expires_at)<=Date.now())button(card,t('expire'),'checkout','expire',o);}
   const lines=o.lines||[];for(const line of lines){make('p',stateLabel(line.kind)+' · '+line.total_ec+' EC · '+stateLabel(line.fulfilment)+(line.return_status?' · '+stateLabel(line.return_status):''),card);if(['paid','partially_refunded'].includes(o.status)&&!o.full_return_requested&&!line.refunded&&!line.return_status&&(line.kind==='digital'||line.fulfilment==='delivered'))button(card,t('returnLine'),'refund','request',o,{line_id:line.id,reason:'SYNTHETIC TEST — independent line return'});}
   if(o.status==='paid'&&lines.every(l=>!l.refunded&&!l.return_status&&(l.kind==='digital'||!['shipped','delivered'].includes(l.fulfilment))))button(card,t('returnFull'),'refund','request_full',o,{reason:'SYNTHETIC TEST — full return before shipping'});
  }
  if(!items.length)make('p',t('empty'),$('library'));
  for(const item of items){const card=make('article',undefined,$('library'));make('p',item.title,card);const b=make('button',t('download'),card);b.disabled=item.download_enabled!==true;b.onclick=async()=>{const version=epoch;try{const blob=await client.download(item);if(version!==epoch)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=item.object_path.split('/').pop();a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);say(t('downloaded'));}catch(e){if(version===epoch)say(error(e));}};}
  $('review-panel').hidden=state.can_review!==true;
  for(const o of state.review_queue){const card=make('article',undefined,$('reviews'));make('h3',o.id+' · v'+o.version,card);const lines=o.lines||[];
   for(const line of lines){make('p',stateLabel(line.kind)+' · '+stateLabel(line.fulfilment)+' · '+stateLabel(line.return_status||'none')+(line.reason?' · '+line.reason:''),card);
    if(!line.refunded&&!line.return_status&&line.kind==='physical'){const next={preparing:'packed',packed:'shipped',shipped:'delivered'}[line.fulfilment];if(next)button(card,t('next',{state:stateLabel(next)}),'fulfil',next,o,{line_id:line.id});}
    if(line.return_status==='requested')button(card,t('approve'),'refund','approve',o,{line_id:line.id});
    if(!o.full_return_requested&&line.kind==='physical'&&line.return_status==='approved')button(card,t('receive'),'refund','receive',o,{line_id:line.id});
    if(!o.full_return_requested&&((line.kind==='digital'&&line.return_status==='approved')||(line.kind==='physical'&&line.return_status==='received'))){button(card,t('settle'),'refund','settle',o,{line_id:line.id,restock:line.kind==='physical'});if(line.kind==='physical')button(card,t('noRestock'),'refund','settle',o,{line_id:line.id,restock:false});}
   }
   if(o.full_return_requested&&lines.length&&lines.every(l=>l.return_status==='approved'))button(card,t('settleFull'),'refund','settle_full',o,{restock:true});
  }
  for(const entry of state.ledger)make('p',stateLabel(entry.operation)+' · '+(entry.delta_ec>0?'+':'')+entry.delta_ec+' EC · '+(entry.order_id||t('seed')),$('ledger'));
  if(busy)lock(true);
 }
 async function run(op){if(busy)return;if(pending&&pending!==op){say(t('uncertain'));return;}pending=op;const version=epoch;lock(true);
  try{const result=await client.mutate(op.kind,op);if(version!==epoch)return;pending=null;$('retry').hidden=true;say(t('confirmed',{state:stateLabel(result.status),version:result.version}));await refresh();}
  catch(e){if(version!==epoch)return;if(e.confirmedRejected)pending=null;$('retry').hidden=!pending;say(error(e)+' '+t(pending?'retryHint':'refreshHint'));}finally{if(version===epoch)lock(false);}
 }
 $('language').onchange=()=>{const quantities=new Map(Array.from(document.querySelectorAll('[data-variant]')).map(q=>[q.dataset.variant,q.value]));i18n.setLanguage($('language').value);i18n.apply();say('');$('setup').textContent=t(client?'ready':'setupError');if(cached){render(cached.state,cached.items);for(const q of document.querySelectorAll('[data-variant]'))if(quantities.has(q.dataset.variant))q.value=quantities.get(q.dataset.variant);} };
 $('login').onsubmit=async event=>{event.preventDefault();if(busy)return;busy=true;$('language').disabled=true;const f=event.currentTarget,b=f.querySelector('button');b.disabled=true;const version=epoch;
  try{await client.login(f.elements.namedItem('email').value,f.elements.namedItem('password').value);if(version!==epoch)return;$('login').hidden=true;$('logout').hidden=false;$('workspace').hidden=false;say(t('signedIn'));await refresh();}catch(e){if(version===epoch)say(error(e));}finally{if(version===epoch){f.elements.namedItem('password').value='';busy=false;$('language').disabled=false;b.disabled=false;}}
 };
 $('logout').onclick=async()=>{epoch++;pending=null;cached=null;controlStates.clear();busy=false;$('language').disabled=false;$('login').elements.namedItem('password').value='';$('login').querySelector('button').disabled=false;$('workspace').hidden=true;$('login').hidden=false;$('logout').hidden=true;for(const id of ['products','orders','library','reviews','ledger'])$(id).replaceChildren();try{await client.logout();say(t('signedOut'));}catch{say(t('signoutUnknown'));}};
 $('reserve').onclick=()=>{const cart=Array.from(document.querySelectorAll('[data-variant]')).map(q=>({variant_id:q.dataset.variant,quantity:Number(q.value)})).filter(x=>x.quantity>0);if(!cart.length||cart.some(x=>!Number.isInteger(x.quantity)||x.quantity>99)){say(t('choose'));return;}run({kind:'checkout',action:'reserve',orderId:null,expected:0,requestId:crypto.randomUUID(),data:{country:$('country').value,cart}});};
 $('retry').onclick=()=>pending&&run(pending);$('refresh').onclick=async()=>{if(busy)return;const version=epoch;lock(true);try{await refresh();}catch(e){if(version===epoch)say(error(e));}finally{if(version===epoch)lock(false);}};
 if(embedded&&client){$('login').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;refresh().then(()=>say(t('signedIn'))).catch(e=>{$('workspace').hidden=true;say(error(e))});}
})();
