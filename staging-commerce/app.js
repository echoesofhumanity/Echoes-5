(function(){'use strict';
 const $=id=>document.getElementById(id),say=text=>$('status').textContent=text;let client,pending=null,busy=false,epoch=0;
 const make=(tag,text,parent)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(parent)parent.append(node);return node;};
 try{client=EchoesStagingCommerce.create({publishableKey:window.EchoesStagingCommerceConfig?.publishableKey,fetch:window.EchoesStagingCommerceConfig?.fetch||window.fetch});$('setup').textContent='Yalnız staging bağlantısı hazır. Gerçek JWT/tarayıcı kabulü ayrı doğrulanır.';$('login').querySelector('button').disabled=false;}catch(e){$('setup').textContent=e.message;return;}
 function lock(value){busy=value;document.querySelectorAll('#workspace button').forEach(b=>b.disabled=value);}
 function button(parent,label,kind,action,order,data={}){const b=make('button',label,parent);b.type='button';b.onclick=()=>run({kind,action,orderId:order.id,expected:order.version,requestId:crypto.randomUUID(),data});return b;}
 async function refresh(){const version=epoch,[state,items]=await Promise.all([client.snapshot(),client.library()]);if(version!==epoch)return;
  $('balance').textContent='Sunucu test bakiyesi: '+state.balance_ec+' EC';
  for(const id of ['products','orders','library','reviews','ledger'])$(id).replaceChildren();
  for(const p of state.products){const row=make('div',undefined,$('products'));row.className='cart-line';make('label',p.title+' · '+p.variant+' · '+p.price_ec+' EC · stok '+p.stock,row);const q=make('input',undefined,row);q.type='number';q.min='0';q.max=String(Math.min(99,p.stock));q.value='0';q.dataset.variant=p.variant_id;q.setAttribute('aria-label',p.title+' miktarı');q.disabled=p.stock<1||(p.kind==='digital'&&!p.file_ready);if(q.disabled&&p.kind==='digital')make('span','Özel dosya henüz hazır değil.',row);}
  for(const o of state.orders){const card=make('article',undefined,$('orders'));make('h3',o.id,card);make('p',o.status+' · v'+o.version+' · '+o.total_ec+' EC',card);
   if(o.status==='reserved'){button(card,'Test EC ile öde','checkout','pay',o);button(card,'Rezervasyonu iptal et','checkout','cancel',o);if(Date.parse(o.expires_at)<=Date.now())button(card,'Süresi dolan rezervasyonu kapat','checkout','expire',o);}
   const lines=o.lines||[];for(const line of lines){make('p',line.kind+' · '+line.total_ec+' EC · '+line.fulfilment+(line.return_status?' · iade: '+line.return_status:''),card);if(['paid','partially_refunded'].includes(o.status)&&!o.full_return_requested&&!line.refunded&&!line.return_status&&(line.kind==='digital'||line.fulfilment==='delivered'))button(card,'Bu satır için sentetik iade iste','refund','request',o,{line_id:line.id,reason:'SYNTHETIC TEST — independent line return'});}
   if(o.status==='paid'&&lines.every(l=>!l.refunded&&!l.return_status&&(l.kind==='digital'||!['shipped','delivered'].includes(l.fulfilment))))button(card,'Tam sentetik iade iste','refund','request_full',o,{reason:'SYNTHETIC TEST — full return before shipping'});
  }
  if(!items.length)make('p','Aktif dijital satın alma hakkı yok.',$('library'));
  for(const item of items){const card=make('article',undefined,$('library'));make('p',item.title,card);const b=make('button','Özel sentetik dosyayı indir',card);b.disabled=item.download_enabled!==true;b.onclick=async()=>{const version=epoch;try{const blob=await client.download(item);if(version!==epoch)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=item.object_path.split('/').pop();a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);say('Özel dosyanın boyutu ve SHA-256 özeti doğrulandı; indirme başlatıldı.');}catch(e){if(version===epoch)say(e.message);}};}
  $('review-panel').hidden=state.can_review!==true;
  for(const o of state.review_queue){const card=make('article',undefined,$('reviews'));make('h3',o.id+' · v'+o.version,card);const lines=o.lines||[];
   for(const line of lines){make('p',line.kind+' · '+line.fulfilment+' · '+(line.return_status||'iade yok')+(line.reason?' · '+line.reason:''),card);
    if(!line.refunded&&!line.return_status&&line.kind==='physical'){const next={preparing:'packed',packed:'shipped',shipped:'delivered'}[line.fulfilment];if(next)button(card,'Sentetik teslim adımı: '+next,'fulfil',next,o,{line_id:line.id});}
    if(line.return_status==='requested')button(card,'İade isteğini onayla','refund','approve',o,{line_id:line.id});
    if(!o.full_return_requested&&line.kind==='physical'&&line.return_status==='approved')button(card,'Sentetik fiziksel iadeyi teslim al','refund','receive',o,{line_id:line.id});
    if(!o.full_return_requested&&((line.kind==='digital'&&line.return_status==='approved')||(line.kind==='physical'&&line.return_status==='received'))){button(card,'İade EC kredisini tamamla','refund','settle',o,{line_id:line.id,restock:line.kind==='physical'});if(line.kind==='physical')button(card,'EC iadesini tamamla · stoğa alma','refund','settle',o,{line_id:line.id,restock:false});}
   }
   if(o.full_return_requested&&lines.length&&lines.every(l=>l.return_status==='approved'))button(card,'Onaylı tam iadeyi tamamla','refund','settle_full',o,{restock:true});
  }
  for(const entry of state.ledger)make('p',entry.operation+' · '+(entry.delta_ec>0?'+':'')+entry.delta_ec+' EC · '+(entry.order_id||'sentetik başlangıç'),$('ledger'));
 }
 async function run(op){if(busy)return;if(pending&&pending!==op){say('Önce belirsiz işlemi aynı kimlikle doğrulayın.');return;}pending=op;const version=epoch;lock(true);
  try{const result=await client.mutate(op.kind,op);if(version!==epoch)return;pending=null;$('retry').hidden=true;say('Sunucu işlemi doğruladı: '+result.status+' · v'+result.version);await refresh();}
  catch(e){if(version!==epoch)return;if(e.confirmedRejected)pending=null;$('retry').hidden=!pending;say(e.message+(pending?' Aynı kimlikli yeniden denemeyi kullanın; yeni sipariş oluşturmayın.':' Sunucudan güncel durumu yenileyin.'));}finally{if(version===epoch)lock(false);}
 }
 $('login').onsubmit=async event=>{event.preventDefault();if(busy)return;busy=true;const f=event.currentTarget,b=f.querySelector('button');b.disabled=true;const version=epoch;
  try{await client.login(f.elements.namedItem('email').value,f.elements.namedItem('password').value);if(version!==epoch)return;$('login').hidden=true;$('logout').hidden=false;$('workspace').hidden=false;say('Sentetik commerce oturumu sunucuda doğrulandı.');await refresh();}catch(e){if(version===epoch)say(e.message);}finally{f.elements.namedItem('password').value='';busy=false;b.disabled=false;}
 };
 $('logout').onclick=async()=>{epoch++;pending=null;busy=false;$('workspace').hidden=true;$('login').hidden=false;$('logout').hidden=true;for(const id of ['products','orders','library','reviews','ledger'])$(id).replaceChildren();try{await client.logout();say('Yerel test oturumu kapatıldı.');}catch{say('Yerel oturum kapatıldı; sunucu çıkış yanıtı doğrulanamadı.');}};
 $('reserve').onclick=()=>{const cart=Array.from(document.querySelectorAll('[data-variant]')).map(q=>({variant_id:q.dataset.variant,quantity:Number(q.value)})).filter(x=>x.quantity>0);if(!cart.length||cart.some(x=>!Number.isInteger(x.quantity)||x.quantity>99)){say('Geçerli miktarlı sentetik ürün seçin.');return;}run({kind:'checkout',action:'reserve',orderId:null,expected:0,requestId:crypto.randomUUID(),data:{country:$('country').value,cart}});};
 $('retry').onclick=()=>pending&&run(pending);$('refresh').onclick=async()=>{if(busy)return;lock(true);try{await refresh();}catch(e){say(e.message);}finally{lock(false);}};
})();
