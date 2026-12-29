(function(){'use strict';
let started=false;function boot(mfaProvider=null){if(started)return;started=true;
const $=id=>document.getElementById(id),cfg=window.ECHOES_ACADEMY_CONFIG;
const choices={identity:{section:'identity',name:'Hesap, Profil ve Erişim Talepleri'},section_admin:{section:'section_admin',name:'Bölüm Yetkileri'},section_catalog:{section:'section_catalog',name:'Ticaret Yönetimi'},delegation:{section:'delegation',name:'Süper Admin'},module_delegation:{section:'module_delegation',name:'Süper Admin · Modül Yetkileri'},academy:{section:'academy',name:'Academy'},media:{section:'broadcast',channel:'P16',name:'Media'},tv:{section:'broadcast',channel:'P17',name:'TV'},radio:{section:'broadcast',channel:'P19',name:'Radio'},volunteers:{section:'volunteers',name:'Salkım ve Gönüllü Yönetimi'},cms:{section:'shared',name:'İçerik Yönetimi'},market:{section:'commerce',name:'Echoes Market',path:'../../staging-commerce/shared.html'},collection:{section:'commerce',name:'Echoes Collection',path:'../../staging-commerce/shared.html'},producer:{section:'creator',name:'Üretici Portalı',path:'../../staging-creator/shared.html'}};
const corporate={projects:{section:'projects',name:'Echoes Projects',path:'../projects/shared.html'},citizenship:{section:'citizenship',name:'Dijital Vatandaşlık',path:'../citizenship/shared.html'},producer_catalog:{section:'producer_catalog',name:'Ürün ve Üretici Vitrini',path:'../producer_catalog/shared.html'},home:{section:'home',name:'Ana Sayfa',path:'../index.html'},about:{section:'about',name:'Hakkımızda',path:'../about/editor.html'},institutional:{section:'institutional',name:'Vizyon, Misyon, Manifesto',path:'../institutional/editor.html'}};
for(const [channel,name] of Object.entries({P31:'Partners / sponsor onayı',P32:'Kurul ve Salkım yönetimi',P33:'Toplantı ve kayıt planı',P34:'İletişim / gelen kutusu',P35:'Nexus / Echoes Hub'})){const section='civic_'+channel;corporate[section]={section,name,path:'../civic/shared.html'}}
for(const [channel,name] of Object.entries({P07:'Humanitarian Action / Response',P08:'Echoes Alert',P09:'Echoes Missing'})){const section='protection_'+channel;corporate[section]={section,name,path:'../protection/shared.html'}}
for(const [channel,name] of Object.entries({P21:'Sosyal Medya · editoryal hazırlık',P22:'Sosyal Medya · yayın takvimi',P23:'Stories · özel onay',P24:'Echoes · edebiyat onayı',P25:'Ayın / Yılın Echo’su · seçim'})){const section='editorial_'+channel;corporate[section]={section,name,path:'../editorial/shared.html'}}
Object.assign(choices,corporate);if(mfaProvider)choices.salkim={section:'salkim',name:'Admin V3 · Salkım atamaları',path:'../../admin-v3/assignments/shared.html'};
const channelNames={"P10": "Academy program kataloğu / kampüs", "P11": "Academy yazılı ders ve kitapçık", "P12": "Academy video, ses ve altyazı", "P16": "Media / Global Media Network / haber ve basın", "P17": "Echoes TV içerik yükleme", "P19": "Echoes Radio müzik, şiir, program dosyaları", "P21": "Sosyal Medya içerik alımı", "P23": "Stories / topluluk hikâyeleri", "P24": "Echoes / kitap, şiir, edebiyat", "P25": "Ayın / Yılın Echo'su", "P31": "Partners / sponsorlar", "P35": "Nexus / Echoes Hub"};
for(const [channel,name] of Object.entries(channelNames))choices['cms_'+channel]={section:'shared',channel,name};
let allowedUploads=[];
let broker,sections,business,bridge,generation=0,busy=false;
function status(s){$('status').textContent=s}
function closePanel(){generation++;bridge?.revoke();$('frameHost').replaceChildren();$('panel').hidden=true;$('relatedUploads').replaceChildren();for(const id of Object.keys(choices))$(id).setAttribute('aria-current','false')}
function reset(){if(mfaProvider){$('mfaHost').replaceChildren();$('mfaHost').hidden=true;$('salkim').hidden=true;}closePanel();$('login').hidden=false;$('sections').hidden=true;$('delegation').hidden=true;$('module_delegation').hidden=true;$('section_admin').hidden=true;$('section_catalog').hidden=true;$('identity').hidden=true;$('password').value='';allowedUploads=[];$('uploadGroup').hidden=true;for(const id of [...Object.keys(corporate),...Object.keys(channelNames).map(x=>'cms_'+x)])$(id).hidden=true;status('Oturum kapalı')}
try{
 if(cfg?.enabled!==true)throw Error('disabled');
 broker=EchoesSharedSession.create({key:cfg.publishableKey,allowWrites:true,mfaAuth:mfaProvider});
 sections=EchoesSharedSections.create(broker,EchoesAcademy,EchoesBroadcast,{allowWrites:true,cms:EchoesSharedServer,volunteers:EchoesVolunteerServer,delegation:EchoesDelegation,moduleDelegation:EchoesModuleDelegation,sectionScopes:EchoesSectionScopes,salkim:mfaProvider?window.EchoesSalkimAppointments:null});
 business=EchoesSharedBusiness.create(broker,EchoesStagingCommerce,EchoesStagingCreator);
 bridge=EchoesPanelBridge.create({identity:broker.identity,read:sections.read,write:sections.write,publicRead:sections.publicRead,upload:sections.upload,resumeUpload:sections.resumeUpload,business,salkimApprovalRequired:!!mfaProvider,onNavigate:mfaProvider?async id=>{await openPanel(id)}:null,logout:broker.logout,onBusy:flag=>{for(const id of Object.keys(choices))$(id).disabled=flag;$('closePanel').disabled=flag;for(const b of $('relatedUploads').querySelectorAll('button'))b.disabled=flag}});
 Object.defineProperty(window,'EchoesSharedPanel',{value:Object.freeze({connect:bridge.connect,connectBound:bridge.connectBound})});
 broker.onClear(reset);
}catch{$('login').hidden=true;status('Test bağlantısı devre dışı');return}
$('login').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('signIn').disabled=true;const password=$('password').value;$('password').value='';
 try{await broker.login($('email').value,password);if(mfaProvider&&!broker.identity()){renderMfa();return}await showSections();}
 catch{status('Giriş reddedildi')}finally{busy=false;$('signIn').disabled=false}};
async function showSections(){const me=broker.identity();if(!me)return;if(mfaProvider){$('mfaHost').replaceChildren();$('mfaHost').hidden=true;}$('login').hidden=true;$('sections').hidden=false;status(mfaProvider?'MFA doğrulandı; çalışma alanını seçin':'Giriş başarılı; çalışma alanını seçin');if(mfaProvider)try{await sections.read('salkim');if(broker.identity()===me)$('salkim').hidden=false}catch{}try{await sections.read('delegation');if(broker.identity()===me)$('delegation').hidden=false}catch{}try{await sections.read('module_delegation');if(broker.identity()===me)$('module_delegation').hidden=false}catch{}for(const s of ['section_admin','section_catalog','identity'])try{await sections.read(s);if(broker.identity()===me)$(s).hidden=false}catch{}for(const s of Object.keys(corporate))try{await business.open(s);if(broker.identity()===me)$(s).hidden=false}catch{}try{const cms=await sections.read('shared');if(broker.identity()===me&&['editor','publisher'].includes(cms.role)){allowedUploads=Object.keys(channelNames).filter(id=>cms.scopes.includes(id));for(const id of allowedUploads)$('cms_'+id).hidden=false;$('uploadGroup').hidden=!allowedUploads.length}}catch{}}
async function openPanel(id){
 if(bridge.busy())return;const c=choices[id];closePanel();const g=generation;status(c.name+' erişimi doğrulanıyor…');
 try{
  const snapshot=await (c.path&&c.section!=='salkim'?business.open(c.section):sections.read(c.section));
  if(g!==generation)return;
  if(c.channel&&!(c.section==='shared'?snapshot.scopes:snapshot.channels).includes(c.channel))throw Error('denied');
  const frame=document.createElement('iframe');frame.title=c.name+' çalışma paneli';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms'+(c.path&&c.section!=='salkim'?' allow-downloads':'')+(['projects','citizenship','identity','institutional'].includes(c.section)?' allow-modals':''));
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
function renderMfa(){
 const host=$('mfaHost'),state=broker.mfa.state();host.replaceChildren();
 if(state.phase==='signed-out'){$('login').hidden=false;host.hidden=true;status('Giriş doğrulanamadı.');return}
 $('login').hidden=true;$('sections').hidden=true;host.hidden=false;
 const n=(tag,txt,par=host)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;par.append(e);return e};
 const run=async(fn)=>{if(busy)return;busy=true;for(const e of host.querySelectorAll('button,input,select'))e.disabled=true;try{await fn();if(broker.identity())await showSections();else renderMfa()}catch{status('Güvenli oturum doğrulanamadı.');if(!broker.identity())renderMfa()}finally{busy=false}};
 const button=(label,fn)=>{const b=n('button',label);b.type='button';b.onclick=()=>run(fn);return b};
 n('h2','İki aşamalı doğrulama');
 if(state.error)n('p','İşlem doğrulanamadı. Güncel kodla yeniden deneyin.');
 if(state.phase==='enroll'){
  n('p','Yalnızca staging hesabı. Kurulum tamamlandığında bu test hesabının diğer oturumları kapanabilir.');
  const l=n('label','Bu test hesabında doğrulama oluşturmayı kabul ediyorum.');const c=n('input','',l);c.type='checkbox';
  const b=button('Kurulumu başlat',()=>broker.mfa.enroll());b.disabled=true;c.onchange=()=>b.disabled=!c.checked;
 }else if(state.phase==='enrollment'||state.phase==='challenge'){
  let id=state.enrollment?.id||state.factors[0]?.id;
  if(state.phase==='enrollment'){n('p','Doğrulayıcı uygulamana zamana bağlı kurulum anahtarını gir. Anahtarı veya kodu paylaşma.');const secret=n('p',state.enrollment?.secret||'');secret.dir='ltr';secret.className='secret'}
  if(state.phase==='challenge'&&state.factors.length>1){const select=n('select','');select.setAttribute('aria-label','Doğrulayıcı');for(const f of state.factors){const o=n('option',f.label,select);o.value=f.id}select.onchange=()=>id=select.value}
  const label=n('label','Altı haneli doğrulama kodu');const code=n('input','',label);code.inputMode='numeric';code.maxLength=6;code.autocomplete='off';code.type='text';
  button('Kodu doğrula',()=>{const value=code.value;code.value='';return broker.mfa.verify(id,value)});
  if(state.phase==='enrollment')button('Bekleyen kaydı iptal et',()=>broker.mfa.cancel());
 }else{n('p','Yetki doğrulanamadı. Çıkış yapıp yeniden giriş yapın.')}
 button('Çıkış',()=>broker.logout());
}
}
if(document.getElementById('mfaHost'))Object.defineProperty(window,'EchoesStartSharedAdmin',{value:boot});else boot();
})();
