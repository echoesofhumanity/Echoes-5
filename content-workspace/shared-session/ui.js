(function(){'use strict';
const $=id=>document.getElementById(id),cfg=window.ECHOES_ACADEMY_CONFIG;
const choices={identity:{section:'identity',name:'Hesap, Profil ve Erişim Talepleri'},section_admin:{section:'section_admin',name:'Bölüm Yetkileri'},section_catalog:{section:'section_catalog',name:'Ticaret Yönetimi'},delegation:{section:'delegation',name:'Süper Admin'},module_delegation:{section:'module_delegation',name:'Süper Admin · Modül Yetkileri'},academy:{section:'academy',name:'Academy'},media:{section:'broadcast',channel:'P16',name:'Media'},tv:{section:'broadcast',channel:'P17',name:'TV'},radio:{section:'broadcast',channel:'P19',name:'Radio'},volunteers:{section:'volunteers',name:'Salkım ve Gönüllü Yönetimi'},cms:{section:'shared',name:'İçerik Yönetimi'},market:{section:'commerce',name:'Echoes Market',path:'../../staging-commerce/shared.html'},collection:{section:'commerce',name:'Echoes Collection',path:'../../staging-commerce/shared.html'},producer:{section:'creator',name:'Üretici Portalı',path:'../../staging-creator/shared.html'}};
const corporate={projects:{section:'projects',name:'Echoes Projects',path:'../projects/shared.html'},citizenship:{section:'citizenship',name:'Dijital Vatandaşlık',path:'../citizenship/shared.html'},producer_catalog:{section:'producer_catalog',name:'Ürün ve Üretici Vitrini',path:'../producer_catalog/shared.html'},home:{section:'home',name:'Ana Sayfa',path:'../index.html'},about:{section:'about',name:'Hakkımızda',path:'../about/editor.html'},institutional:{section:'institutional',name:'Vizyon, Misyon, Manifesto',path:'../institutional/editor.html'}};
for(const [channel,name] of Object.entries({P31:'Partners / sponsor onayı',P32:'Kurul ve Salkım yönetimi',P33:'Toplantı ve kayıt planı',P34:'İletişim / gelen kutusu',P35:'Nexus / Echoes Hub'})){const section='civic_'+channel;corporate[section]={section,name,path:'../civic/shared.html'}}
for(const [channel,name] of Object.entries({P07:'Humanitarian Action / Response',P08:'Echoes Alert',P09:'Echoes Missing'})){const section='protection_'+channel;corporate[section]={section,name,path:'../protection/shared.html'}}
for(const [channel,name] of Object.entries({P21:'Sosyal Medya · editoryal hazırlık',P22:'Sosyal Medya · yayın takvimi',P23:'Stories · özel onay',P24:'Echoes · edebiyat onayı',P25:'Ayın / Yılın Echo’su · seçim'})){const section='editorial_'+channel;corporate[section]={section,name,path:'../editorial/shared.html'}}
Object.assign(choices,corporate);
const channelNames={"P10": "Academy program kataloğu / kampüs", "P11": "Academy yazılı ders ve kitapçık", "P12": "Academy video, ses ve altyazı", "P16": "Media / Global Media Network / haber ve basın", "P17": "Echoes TV içerik yükleme", "P19": "Echoes Radio müzik, şiir, program dosyaları", "P21": "Sosyal Medya içerik alımı", "P23": "Stories / topluluk hikâyeleri", "P24": "Echoes / kitap, şiir, edebiyat", "P25": "Ayın / Yılın Echo'su", "P31": "Partners / sponsorlar", "P35": "Nexus / Echoes Hub"};
for(const [channel,name] of Object.entries(channelNames))choices['cms_'+channel]={section:'shared',channel,name};
let allowedUploads=[];
let broker,sections,business,bridge,generation=0,busy=false;
function status(s){$('status').textContent=s}
function closePanel(){generation++;bridge?.revoke();$('frameHost').replaceChildren();$('panel').hidden=true;$('relatedUploads').replaceChildren();for(const id of Object.keys(choices))$(id).setAttribute('aria-current','false')}
function reset(){closePanel();$('login').hidden=false;$('sections').hidden=true;$('delegation').hidden=true;$('module_delegation').hidden=true;$('section_admin').hidden=true;$('section_catalog').hidden=true;$('identity').hidden=true;$('password').value='';allowedUploads=[];$('uploadGroup').hidden=true;for(const id of [...Object.keys(corporate),...Object.keys(channelNames).map(x=>'cms_'+x)])$(id).hidden=true;status('Oturum kapalı')}
try{
 if(cfg?.enabled!==true)throw Error('disabled');
 broker=EchoesSharedSession.create({key:cfg.publishableKey,allowWrites:true});
 sections=EchoesSharedSections.create(broker,EchoesAcademy,EchoesBroadcast,{allowWrites:true,cms:EchoesSharedServer,volunteers:EchoesVolunteerServer,delegation:EchoesDelegation,moduleDelegation:EchoesModuleDelegation,sectionScopes:EchoesSectionScopes});
 business=EchoesSharedBusiness.create(broker,EchoesStagingCommerce,EchoesStagingCreator);
 bridge=EchoesPanelBridge.create({identity:broker.identity,read:sections.read,write:sections.write,publicRead:sections.publicRead,upload:sections.upload,resumeUpload:sections.resumeUpload,business,logout:broker.logout,onBusy:flag=>{for(const id of Object.keys(choices))$(id).disabled=flag;$('closePanel').disabled=flag;for(const b of $('relatedUploads').querySelectorAll('button'))b.disabled=flag}});
 Object.defineProperty(window,'EchoesSharedPanel',{value:Object.freeze({connect:bridge.connect,connectBound:bridge.connectBound})});
 broker.onClear(reset);
}catch{$('login').hidden=true;status('Test bağlantısı devre dışı');return}
$('login').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('signIn').disabled=true;const password=$('password').value;$('password').value='';
 try{await broker.login($('email').value,password);$('login').hidden=true;$('sections').hidden=false;status('Giriş başarılı; çalışma alanını seçin');const me=broker.identity();try{await sections.read('delegation');if(broker.identity()===me)$('delegation').hidden=false}catch{}try{await sections.read('module_delegation');if(broker.identity()===me)$('module_delegation').hidden=false}catch{}for(const s of ['section_admin','section_catalog','identity'])try{await sections.read(s);if(broker.identity()===me)$(s).hidden=false}catch{}for(const s of Object.keys(corporate))try{await business.open(s);if(broker.identity()===me)$(s).hidden=false}catch{}try{const cms=await sections.read('shared');if(broker.identity()===me&&['editor','publisher'].includes(cms.role)){allowedUploads=Object.keys(channelNames).filter(id=>cms.scopes.includes(id));for(const id of allowedUploads)$('cms_'+id).hidden=false;$('uploadGroup').hidden=!allowedUploads.length}}catch{}}
 catch{status('Giriş reddedildi')}finally{busy=false;$('signIn').disabled=false}};
async function openPanel(id){
 if(bridge.busy())return;const c=choices[id];closePanel();const g=generation;status(c.name+' erişimi doğrulanıyor…');
 try{
  const snapshot=await (c.path?business.open(c.section):sections.read(c.section));
  if(g!==generation)return;
  if(c.channel&&!(c.section==='shared'?snapshot.scopes:snapshot.channels).includes(c.channel))throw Error('denied');
  const frame=document.createElement('iframe');frame.title=c.name+' çalışma paneli';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms'+(c.path?' allow-downloads':'')+(['projects','citizenship','identity','institutional'].includes(c.section)?' allow-modals':''));
  const url=new URL(c.path||'../'+c.section+'/shared.html',location.href);
  $('frameHost').append(frame);
  bridge.bind({section:c.section,channel:c.channel,caller:frame.contentWindow,path:url.pathname,origin:url.origin,snapshot});
  frame.src=url.href;$('panelTitle').textContent=c.name;$('panel').hidden=false;$(id).setAttribute('aria-current','true');
  status(c.name+' · '+(c.channel||c.section==='delegation'||c.section==='module_delegation'?'yetki doğrulandı':snapshot.role));
  const related=c.section==='academy'?['P10','P11','P12']:c.section==='broadcast'?[c.channel]:['civic_P31','civic_P35'].includes(c.section)?[c.section.slice(-3)]:c.section.startsWith('editorial_')?[c.section==='editorial_P22'?'P21':c.section.slice(-3)]:[];for(const ch of related.filter(x=>allowedUploads.includes(x))){const b=document.createElement('button');b.type='button';b.textContent='İçerik yönetimi · '+channelNames[ch];b.className='secondary';b.onclick=()=>openPanel('cms_'+ch);$('relatedUploads').append(b)}
  $('panel').scrollIntoView({block:'start',behavior:'smooth'});
 }catch{if(g===generation){closePanel();status(c.section==='commerce'?'Ticaret ortamı: mevcut hesap için üyelik veya erişim doğrulanamadı. Diğer bölümlerde oturum açık.':'Bölüm erişimi reddedildi veya bağlantı hatası')}}
}
for(const id of Object.keys(choices))$(id).onclick=()=>openPanel(id);
$('closePanel').onclick=()=>{if(bridge.busy())return;closePanel();status('Çalışma alanını seçin');window.scrollTo({top:0,behavior:'smooth'})};
$('logout').onclick=async()=>{try{await broker.logout()}catch{status('Yerel oturum kapalı; sunucu çıkışı doğrulanamadı')}};
window.addEventListener('pagehide',()=>broker.clear());setInterval(()=>{if(!$('sections').hidden)broker.identity()},1000);
})();
