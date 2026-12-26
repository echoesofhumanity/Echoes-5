(function(){
'use strict';
const $=id=>document.getElementById(id),api=window.EchoesEmbeddedSession;
let state,busy=false,pending=null;
const labels={legacy:'Eski ortak yetki kaydı (henüz ayrılmadı)',none:'Yetki kaldırıldı',market:'Echoes Market',collection:'Echoes Collection',creator:'Üretici Portalı',home:'Ana Sayfa',about:'Hakkımızda',institutional:'Vizyon / Misyon / Manifesto',manager:'Katalog yöneticisi',author:'İçerik yazarı',reviewer:'Bağımsız onaycı'};
const groups={commerce:'Ticaret yönetimi',editor:'İçerik ve üretici yönetimi'};
const choices={commerce:['market:manager','collection:manager','none:none'],editor:['creator:author','creator:reviewer','home:author','home:reviewer','about:author','about:reviewer','institutional:author','institutional:reviewer','none:none']};
const tell=x=>$('status').textContent=x;
function option(value,title,placeholder=false){
 const o=document.createElement('option');o.value=value;o.textContent=title;o.disabled=placeholder;return o;
}
function describe(value){
 return labels[value.section]+(['legacy','none'].includes(value.role)?'':' · '+labels[value.role]);
}
function selected(){return state?.candidates.find(c=>c.id===$('person').value)}
function plan(){
 const c=selected(),f=$('family').value,v=$('assignment').value;
 if(!c||!Object.hasOwn(choices,f)||!choices[f].includes(v))return null;
 const [section,role]=v.split(':');
 return {c,f,value:{section,role}};
}
function controls(){
 const p=plan(),locked=busy||!!pending,c=selected(),f=$('family').value;
 $('person').disabled=locked||!state?.candidates.length;
 $('family').disabled=locked||!c;
 $('assignment').disabled=locked||!c||!Object.hasOwn(choices,f);
 $('confirm').disabled=locked||!p;
 $('refresh').disabled=busy||!!pending;
 $('save').disabled=busy||(!pending&&(!p||!$('confirm').checked));
 $('save').textContent=pending?'Aynı isteği doğrula':p?.value.section==='none'?'Yetkiyi kaldırmayı onayla':'Yetkiyi kaydet';
}
function explain(){
 const p=plan();
 $('confirm-label').textContent=!p?'Önce hesap, yetki grubu ve yeni bölüm/görev seçin.':
 p.value.section==='none'
 ?p.c.label+' — '+groups[p.f]+': '+describe(p.c[p.f])+' yetkisini kaldırmayı onaylıyorum. Eski ortak yetki geri açılmaz.'
 :p.c.label+' — '+groups[p.f]+': '+describe(p.c[p.f])+' → '+describe(p.value)+' atamasını onaylıyorum.';
 controls();
}
function render(){
 const c=selected(),f=$('family').value;
 $('current').hidden=!c;
 for(const k of ['commerce','editor'])$('current-'+k).textContent=c?groups[k]+': '+describe(c[k]):'';
 const options=(Object.hasOwn(choices,f)?choices[f]:[]).map(v=>{
  const [section,role]=v.split(':');
  return option(v,section==='none'?'Yetkiyi kaldır':describe({section,role}));
 });
 $('assignment').replaceChildren(option('','Bölüm ve görev seçin',true),...options);
 $('assignment').value='';
 $('confirm').checked=false;explain();
}
async function load(message='Bölüm yetkileri doğrulandı.'){
 if(!api||busy||pending)return;
 const old=$('person').value;
 busy=true;controls();
 try{
  state=EchoesSectionScopes.admin.safeSnapshot(await api.snapshot(),api.who()?.actor);
  $('person').replaceChildren(option('','Hesap seçin',true),...state.candidates.map(c=>option(c.id,c.label)));
  $('person').value=state.candidates.some(c=>c.id===old)?old:'';
  if(!$('person').value)$('family').value='';
  $('workspace').hidden=false;tell(message);
 }catch{
  state=undefined;$('workspace').hidden=true;tell('Yetki veya bağlantı doğrulanamadı.');
 }finally{busy=false;render()}
}
$('person').onchange=()=>{$('family').value='';render()};
$('family').onchange=render;
$('assignment').onchange=()=>{$('confirm').checked=false;explain()};
$('confirm').onchange=controls;
$('refresh').onclick=()=>{if(pending){tell('Önce bekleyen işlemi aynı istekle doğrulayın.');return}load()};
$('assign').onsubmit=async e=>{
 e.preventDefault();
 if(!api||busy)return;
 const p=plan();
 if(!pending&&(!p||!$('confirm').checked))return;
 const args=pending??[p.f,p.c.id,crypto.randomUUID(),p.c[p.f],p.value];
 busy=true;controls();
 let message;
 try{
  await api.change(...args);pending=null;message='Yetki kaydedildi ve doğrulandı.';
 }catch(err){
  pending=err.definite?null:args;message=pending?'Sonuç belirsiz; aynı isteği tekrar doğrulayın.':'İstek reddedildi. Bölüm yetkileri yenilendi.';
 }finally{
  busy=false;
  if(pending){tell(message);controls()}
  else{await load(message)}
 }
};
load();
})();
