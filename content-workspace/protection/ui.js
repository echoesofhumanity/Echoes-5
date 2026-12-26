'use strict';
const P=EchoesProtection,L=ProtectionL10n,$=x=>document.getElementById(x),langNames={tr:'Türkçe',en:'English',de:'Deutsch',fr:'Français',es:'Español',pt:'Português',ru:'Русский',zh:'简体中文',ar:'العربية'},channelNames={P07:'Humanitarian Action / Response',P08:'Echoes Alert',P09:'Echoes Missing'};
const embedded=document.documentElement.dataset.shared==='true',bridgeApi=embedded?window.EchoesEmbeddedSession:null;let api=null,s=null,opened=null,lang='tr',channel=embedded&&P.channels.includes(bridgeApi?.channel)?bridgeApi.channel:'P07',pending=null,busy=false,lastActive=Date.now(),localActive=true;
const t=k=>L.data[lang][k]||k;
function el(tag,txt,cls){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e}
function field(p,k,e){const l=el('label',t(k));l.append(e);p.append(l);return e}
function input(v='',type='text'){const e=el('input');e.type=type;if(type!=='file')e.value=v;return e}
function area(v=''){const e=el('textarea');e.value=v;return e}
function sel(rows,v){const e=el('select');for(const [a,b] of rows){const q=el('option',b);q.value=a;e.append(q)}e.value=v??rows[0]?.[0]??'';return e}
function check(p,k){const l=el('label',undefined,'check'),e=input('','checkbox');l.append(e,document.createTextNode(t(k)));p.append(l);return e}
function button(p,k,fn,secondary=false){const e=el('button',t(k),secondary?'secondary':'');e.type='button';e.disabled=busy||!!pending;e.onclick=fn;p.append(e);return e}
function section(k){const e=el('section');e.append(el('h2',t(k)));$('workspace').append(e);return e}
function record(p,title,body){const e=el('article',undefined,'record');e.append(el('h3',title),el('p',body));p.append(e);return e}
function lock(){for(const b of document.querySelectorAll('button'))b.disabled=busy||!!pending&&!['logout','retry','refresh'].includes(b.id);$('retry').hidden=!pending}
let lastStatus=null;function status(g,e){lastStatus={g,e};$('status').textContent=t(g?'success':'error')+(e?' · '+e.message:'');$('status').className=g?'':'error'}
async function refresh(){opened=null;s=await api.snapshot()}
async function run(fn){if(busy)return;busy=true;lock();try{await fn();status(true)}catch(e){opened=null;if(!api?.who()){s=null;pending=null}status(false,e)}finally{busy=false;render()}}
function command(op,id,version,data={}){if(pending||busy)return;pending={op,id,version,data,request:crypto.randomUUID(),...(embedded&&op.startsWith('file.')?{caseId:opened?.id}:{})};retry()}
function retry(){if(!pending)return;run(async()=>{const x=pending;try{if(x.op==='upload')await api.upload(x.row,x.file,x.title,x.request,x.confirm);else await api.change(x.op,x.id,x.version,x.request,x.data,...(x.caseId?[x.caseId]:[]));pending=null}catch(e){if(e.definite&&x.op!=='upload'||!api.who())pending=null;else if(x.op==='upload'&&e.definite){pending=null;await refresh()}throw e}await refresh()})}
function openCase(id){opened=null;run(async()=>{opened=await api.open(id)})}
function render(){document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';for(const k of ['heading','warning','signInTitle','signIn','emailLabel','passwordLabel','logout','refresh','retry','back'])$(k).textContent=t(({signInTitle:'signIn',emailLabel:'email',passwordLabel:'password'})[k]||k);
 const selects=$('selectors');selects.replaceChildren();let x=field(selects,'lang',sel(P.langs.map(l=>[l,langNames[l]]),lang));x.onchange=()=>{lang=x.value;if(lastStatus)status(lastStatus.g,lastStatus.e);render()};let y=field(selects,'section',sel((embedded?[channel]:P.channels).map(c=>[c,channelNames[c]]),channel));y.disabled=embedded;y.onchange=()=>{if(embedded)return;channel=y.value;opened=null;render()};
 $('login').hidden=embedded||!!s||!api;$('logout').hidden=embedded;$('session').hidden=!s;$('role').textContent=s?t(s.role):'';$('workspace').replaceChildren();if(!api){$('status').textContent=t('disabled');return}
 if(s?.scopes.includes(channel)){
 if(s.role==='reporter'){const q=section('newCase'),title=field(q,'title',input()),details=field(q,'details',area());button(q,'save',()=>command('case.create',null,null,{channel,language:lang,title:title.value,details:details.value}))}
 if(s.role!=='publisher'){const q=section('cases'),cases=s.cases.filter(c=>c.channel===channel);if(!cases.length)q.append(el('p',t('empty')));for(const c of cases){const r=record(q,t(c.state),c.id.slice(0,8)+' · v'+c.version+' · '+c.language);button(r,'open',()=>openCase(c.id))}}
 if(opened&&opened.channel===channel&&s.role!=='publisher')showCase(opened);
 const proposals=s.proposals.filter(n=>n.channel===channel);if(proposals.length||s.role==='publisher'){const q=section('proposal');if(!proposals.length)q.append(el('p',t('empty')));for(const p of proposals){const r=record(q,p.region,t(p.urgency)+' · '+p.hours+' h · '+t(p.state)+' · '+p.public_code.slice(0,8));if(p.expires_at)r.append(el('p',new Date(p.expires_at).toLocaleString(lang)));if(s.role==='publisher'){if(p.state==='proposed'){button(r,'approve',()=>command('proposal.approve',p.id,p.version));button(r,'reject',()=>command('proposal.reject',p.id,p.version),true)}if(p.state==='approved')button(r,'publish',()=>command('proposal.publish',p.id,p.version));if(['proposed','approved','published'].includes(p.state))button(r,'withdraw',()=>command('proposal.withdraw',p.id,p.version),true)}}}
 }
 if(channel!=='P07'&&(!embedded||s?.scopes.includes(channel))){const q=section('preview');button(q,'preview',async()=>{if(busy)return;busy=true;lock();try{const rows=await api.read(channel);q.querySelectorAll('.record').forEach(e=>e.remove());if(!rows.length)record(q,t('empty'),'');for(const p of rows){const r=record(q,'TEST · '+p.region,t(p.urgency)+' · '+p.code.slice(0,8));r.dataset.expires=p.expires_at;r.append(el('p',new Date(p.expires_at).toLocaleString(lang)))}status(true)}catch(e){status(false,e)}finally{busy=false;lock()}})}
 lock()
}
function showCase(c){
 const q=section('open'),r=record(q,c.title,t(c.state)+' · v'+c.version);r.append(el('p',c.details));const edit=(op,data={})=>command('case.'+op,c.id,c.version,data);
 if(s.role==='reporter'){
 if(['draft','returned'].includes(c.state)){const title=field(r,'title',input(c.title)),details=field(r,'details',area(c.details));button(r,'save',()=>edit('save',{language:c.language,title:title.value,details:details.value}));
 const upload=el('div');upload.append(el('h3',t('attach')));r.append(upload);const ft=field(upload,'title',input()),f=field(upload,'file',input('','file'));f.accept='application/pdf,image/png,image/jpeg';button(upload,'add',()=>{if(embedded){if(!pending&&!busy&&f.files[0]){pending={op:'upload',row:c,file:f.files[0],title:ft.value,request:crypto.randomUUID(),confirm:crypto.randomUUID()};retry()}}else run(async()=>{try{await api.upload(c,f.files[0],ft.value,crypto.randomUUID(),crypto.randomUUID())}finally{if(api.who())await refresh()}})});
 const consent=check(r,'reportConsent'),pub=c.channel==='P07'?null:check(r,'publishConsent');button(r,'submit',()=>edit('submit',{report_consent:consent.checked,publish_consent:pub?.checked||false}))}
 if(!['withdrawn','closed'].includes(c.state))button(r,'withdraw',()=>edit('withdraw'),true)
 }
 if(s.role==='coordinator'&&!['closed','withdrawn'].includes(c.state)){
 if(['submitted','assigned','checked','verified'].includes(c.state)){const w=field(r,'worker',sel(s.workers.filter(a=>a.scopes.includes(channel)).map(a=>[a.actor,a.actor.slice(0,8)]),c.worker));button(r,'assign',()=>edit('assign',{worker:w.value}));button(r,'return',()=>edit('return'),true)}
 if(c.state==='checked'){r.append(el('p',c.source_code||''));button(r,'confirm',()=>edit('confirm'))}
 if(c.state==='verified')button(r,'close',()=>edit('close'),true);
 if(!['draft','returned'].includes(c.state))button(r,'withdraw',()=>edit('withdraw'),true)
 }
 if(s.role==='worker'){
 if(c.state==='assigned'){const src=field(r,'source',input('TEST-SOURCE-')),auth=check(r,'authority');button(r,'verify',()=>edit('verify',{source_code:src.value,authority_confirmed:auth.checked}))}
 if(c.state==='verified'&&c.channel!=='P07'&&c.publish_consent){const region=field(r,'region',sel(P.regions.map(x=>[x,x]))),urgency=field(r,'urgency',sel(P.urgencies.map(x=>[x,t(x)]))),hours=field(r,'hours',sel([1,2,4,12,24].map(x=>[String(x),String(x)])));button(r,'proposal',()=>command('proposal.create',c.id,c.version,{region:region.value,urgency:urgency.value,hours:Number(hours.value)}))}
 }
 for(const f of c.files){const item=record(q,f.title,f.mime+' · '+f.bytes+' B'+(f.state?' · '+t(f.state):''));if(s.role==='reporter'){if(['draft','returned'].includes(c.state)&&f.state==='reserved')button(item,'confirmFile',()=>command('file.confirm',f.id,f.version,{sha256:f.sha256}));if(f.state==='reserved'&&Date.parse(f.expires_at)<Date.now())button(item,'release',()=>command('file.release',f.id,f.version),true);if(f.state==='confirmed'&&['draft','returned'].includes(c.state))button(item,'withdraw',()=>command('file.withdraw',f.id,f.version),true)}}
 if(c.audit.length){const a=section('audit');for(const x of c.audit.slice(-40).reverse())a.append(el('p',x.op+' · '+x.actor.slice(0,8)+' · '+new Date(x.at).toLocaleString(lang)))}
}
try{if(embedded){if(bridgeApi)api={who:()=>localActive&&bridgeApi.identity()?{actor:bridgeApi.identity().id,role:s?.role}:null,clear:()=>{localActive=false},snapshot:bridgeApi.snapshot,open:bridgeApi.open,read:bridgeApi.read,change:bridgeApi.change,upload:bridgeApi.upload}}else api=P.create(EchoesProtectionConfig)}catch{}
$('login').onsubmit=e=>{e.preventDefault();if(embedded)return;const email=$('email').value,pw=$('password').value;$('password').value='';run(async()=>{s=await api.login(email,pw);$('email').value='';lastActive=Date.now()})};
$('refresh').onclick=()=>run(refresh);$('retry').onclick=retry;$('logout').onclick=()=>{if(embedded)return;return run(async()=>{opened=null;s=null;pending=null;await api.logout()})};
for(const ev of ['pointerdown','keydown'])document.addEventListener(ev,()=>{lastActive=Date.now()},{passive:true});
setInterval(()=>{for(const e of document.querySelectorAll('[data-expires]'))if(Date.parse(e.dataset.expires)<=Date.now())e.remove();if(opened&&s?.role==='worker'&&Date.parse(opened.assignment_until)<=Date.now()){opened=null;render()}if(s&&(!api.who()||Date.now()-lastActive>300000)){api.clear();opened=null;s=null;pending=null;render()}},1000);
render();if(embedded&&api)run(async()=>{s=await api.snapshot();lastActive=Date.now()});
