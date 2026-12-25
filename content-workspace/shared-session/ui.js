(function(){'use strict';
const $=id=>document.getElementById(id),cfg=window.ECHOES_ACADEMY_CONFIG;
const choices={section_admin:{section:'section_admin',name:'Bölüm Yetkileri'},section_catalog:{section:'section_catalog',name:'Ticaret Yönetimi'},delegation:{section:'delegation',name:'Süper Admin'},module_delegation:{section:'module_delegation',name:'Süper Admin · Modül Yetkileri'},academy:{section:'academy',name:'Academy'},media:{section:'broadcast',channel:'P16',name:'Media'},tv:{section:'broadcast',channel:'P17',name:'TV'},radio:{section:'broadcast',channel:'P19',name:'Radio'},volunteers:{section:'volunteers',name:'Salkım ve Gönüllü Yönetimi'},cms:{section:'shared',name:'İçerik Yönetimi'},market:{section:'commerce',name:'Echoes Market',path:'../../staging-commerce/shared.html'},collection:{section:'commerce',name:'Echoes Collection',path:'../../staging-commerce/shared.html'},producer:{section:'creator',name:'Üretici Portalı',path:'../../staging-creator/shared.html'}};
let broker,sections,business,bridge,generation=0,busy=false;
function status(s){$('status').textContent=s}
function closePanel(){generation++;bridge?.revoke();$('frameHost').replaceChildren();$('panel').hidden=true;for(const id of Object.keys(choices))$(id).setAttribute('aria-current','false')}
function reset(){closePanel();$('login').hidden=false;$('sections').hidden=true;$('delegation').hidden=true;$('module_delegation').hidden=true;$('section_admin').hidden=true;$('section_catalog').hidden=true;$('password').value='';status('Oturum kapalı')}
try{
 if(cfg?.enabled!==true)throw Error('disabled');
 broker=EchoesSharedSession.create({key:cfg.publishableKey,allowWrites:true});
 sections=EchoesSharedSections.create(broker,EchoesAcademy,EchoesBroadcast,{allowWrites:true,cms:EchoesSharedServer,volunteers:EchoesVolunteerServer,delegation:EchoesDelegation,moduleDelegation:EchoesModuleDelegation,sectionScopes:EchoesSectionScopes});
 business=EchoesSharedBusiness.create(broker,EchoesStagingCommerce,EchoesStagingCreator);
 bridge=EchoesPanelBridge.create({identity:broker.identity,read:sections.read,write:sections.write,publicRead:sections.publicRead,upload:sections.upload,business,logout:broker.logout,onBusy:flag=>{for(const id of Object.keys(choices))$(id).disabled=flag;$('closePanel').disabled=flag}});
 Object.defineProperty(window,'EchoesSharedPanel',{value:Object.freeze({connect:bridge.connect})});
 broker.onClear(reset);
}catch{$('login').hidden=true;status('Test bağlantısı devre dışı');return}
$('login').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('signIn').disabled=true;const password=$('password').value;$('password').value='';
 try{await broker.login($('email').value,password);$('login').hidden=true;$('sections').hidden=false;status('Giriş başarılı; çalışma alanını seçin');const me=broker.identity();try{await sections.read('delegation');if(broker.identity()===me)$('delegation').hidden=false}catch{}try{await sections.read('module_delegation');if(broker.identity()===me)$('module_delegation').hidden=false}catch{}for(const s of ['section_admin','section_catalog'])try{await sections.read(s);if(broker.identity()===me)$(s).hidden=false}catch{}}
 catch{status('Giriş reddedildi')}finally{busy=false;$('signIn').disabled=false}};
async function openPanel(id){
 if(bridge.busy())return;const c=choices[id];closePanel();const g=generation;status(c.name+' erişimi doğrulanıyor…');
 try{
  const snapshot=await (c.path?business.open(c.section):sections.read(c.section));
  if(g!==generation)return;
  if(c.channel&&!snapshot.channels.includes(c.channel))throw Error('denied');
  const frame=document.createElement('iframe');frame.title=c.name+' çalışma paneli';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms'+(c.path?' allow-downloads':''));
  const url=new URL(c.path||'../'+c.section+'/shared.html',location.href);
  $('frameHost').append(frame);
  bridge.bind({section:c.section,channel:c.channel,caller:frame.contentWindow,path:url.pathname,snapshot});
  frame.src=url.href;$('panelTitle').textContent=c.name;$('panel').hidden=false;$(id).setAttribute('aria-current','true');
  status(c.name+' · '+(c.channel||c.section==='delegation'||c.section==='module_delegation'?'yetki doğrulandı':snapshot.role));
  $('panel').scrollIntoView({block:'start',behavior:'smooth'});
 }catch{if(g===generation){closePanel();status(c.section==='commerce'?'Ticaret ortamı: mevcut hesap için üyelik veya erişim doğrulanamadı. Diğer bölümlerde oturum açık.':'Bölüm erişimi reddedildi veya bağlantı hatası')}}
}
for(const id of Object.keys(choices))$(id).onclick=()=>openPanel(id);
$('closePanel').onclick=()=>{if(bridge.busy())return;closePanel();status('Çalışma alanını seçin');window.scrollTo({top:0,behavior:'smooth'})};
$('logout').onclick=async()=>{try{await broker.logout()}catch{status('Yerel oturum kapalı; sunucu çıkışı doğrulanamadı')}};
window.addEventListener('pagehide',()=>broker.clear());setInterval(()=>{if(!$('sections').hidden)broker.identity()},1000);
})();
