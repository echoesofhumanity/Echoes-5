(function(){
'use strict';
const $=id=>document.getElementById(id),api=window.EchoesEmbeddedSession;
let busy=false,pending=null,armed=null,state=null;
const tell=x=>$('status').textContent=x;
const para=t=>{const p=document.createElement('p');p.textContent=t;return p};
const button=(label,click,secondary=false)=>{
 const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;
 if(secondary)b.className='secondary';return b;
};
const actionLabel=p=>p.published?'Yayından kaldır':'Yayınla';
function render(){
 if(!state)return;
 $('heading').textContent=state.section==='market'?'Echoes Market · Yönetim':'Echoes Collection · Yönetim';
 $('products').replaceChildren();$('lines').replaceChildren();
 for(const p of state.products){
  const a=document.createElement('article');
  a.append(para(p.title+' · '+(p.published?'Yayında':'Yayında değil')));
  const isPending=pending?.[0]===p.id;
  const isArmed=armed?.id===p.id&&armed.version===p.version&&armed.published===p.published;
  if(isArmed&&!pending){
   const box=document.createElement('div');box.className='current';box.setAttribute('role','group');
   box.setAttribute('aria-label','Yayın işlemi onayı');
   box.append(para(p.title+' — '+(p.published?'yayından kaldırılacak.':'izole test kataloğunda yayınlanacak.')));
   const yes=button(p.published?'Yayından kaldırmayı onayla':'Yayınlamayı onayla',()=>{
    if(busy||pending||armed?.id!==p.id||armed.version!==p.version||armed.published!==p.published)return;
    send([p.id,crypto.randomUUID(),p.version,!p.published]);
   });
   const no=button('Vazgeç',()=>{if(!busy){armed=null;render();tell('İşlem iptal edildi.')}},true);
   yes.disabled=no.disabled=busy;box.append(yes,no);a.append(box);
  }else{
   const b=button(isPending?'Aynı isteği doğrula':actionLabel(p),()=>{
    if(busy)return;
    if(pending){if(isPending)send(pending);return;}
    armed={id:p.id,version:p.version,published:p.published};
    render();tell('Seçilen üründe işlemi onaylayın veya vazgeçin.');
   });
   b.disabled=busy||!!pending&&!isPending;a.append(b);
  }
  $('products').append(a);
 }
 for(const l of state.lines)$('lines').append(para(l.title+' · '+l.quantity+' · '+l.fulfilment+(l.refunded?' · iade edildi':'')));
 if(!state.lines.length)$('lines').append(para('Sipariş satırı yok.'));
 $('workspace').hidden=false;
}
async function load(notice){
 if(!api||busy)return;busy=true;armed=null;$('refresh').disabled=true;
 try{
  state=EchoesSectionScopes.manager.safeSnapshot(await api.snapshot(),api.who()?.actor);
  tell(pending?'Sonuç belirsiz; aynı isteği tekrar doğrulayın.':notice||'Bölüm kapsamı doğrulandı.');
 }catch{
  state=null;$('workspace').hidden=true;
  tell(pending?'Bağlantı doğrulanamadı; yenileyip aynı isteği doğrulayın.':'Yetki veya bağlantı doğrulanamadı.');
 }finally{busy=false;$('refresh').disabled=false;render();}
}
async function send(args){
 if(busy)return;
 busy=true;armed=null;pending=args;$('refresh').disabled=true;render();
 let notice;
 try{await api.change(...args);pending=null;notice='İşlem doğrulandı.';}
 catch(e){pending=e.definite?null:args;notice=pending?'Sonuç belirsiz; aynı isteği tekrar doğrulayın.':'İşlem reddedildi.';}
 finally{busy=false;await load(notice);}
}
$('refresh').onclick=()=>load();
load();
})();
