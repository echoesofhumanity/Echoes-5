'use strict';
(()=>{
const $=id=>document.getElementById(id),names={tr:'Türkçe',en:'English',de:'Deutsch',fr:'Français',es:'Español',pt:'Português',ru:'Русский',zh:'简体中文',ar:'العربية'},interests=['culture','education','media','community'];
let locale='tr',client=null,view=null,working=false,pending=null;const embedded=document.documentElement.dataset.shared==='true',api=embedded?window.EchoesEmbeddedSession:null;
try{if(embedded){if(api)client={who:()=>api.identity()?{id:api.identity().id,role:view?.role}:null,snapshot:api.snapshot,change:api.change,uploadPdf:api.uploadPdf,verificationDownload:api.verificationDownload}}else client=EchoesCitizenshipServer.create(EchoesCitizenshipServerConfig)}catch{}
const t=k=>CitizenServerL10n[locale][k]||CitizenL10n[locale][k]||k;
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
const append=(p,...n)=>{p.append(...n);return p};
const field=(p,k,kind,v='',max)=>{const lab=el('label',t(k)),n=el(kind);if(kind==='input'){n.type='text';if(max)n.maxLength=max;}if(kind==='textarea'&&max)n.maxLength=max;if(kind==='select')for(const [l,s] of Object.entries(names))n.add(new Option(s,l));n.value=v;append(lab,n);append(p,lab);return n};
const check=(p,k,v=false)=>{const n=el('input');n.type='checkbox';n.checked=v;append(p,append(el('label',undefined,'check'),n,el('span',t(k))));return n};
const button=(p,k,fn,secondary=false)=>{const b=el('button',t(k),secondary?'secondary':'');b.type='button';b.addEventListener('click',async()=>{if(working)return;try{await fn()}catch{status('error',true)}});append(p,b);return b};
const section=k=>append($('workspace'),append(el('section'),el('h2',t(k)))).lastElementChild;
const card=(p,title,state)=>append(p,append(el('article',undefined,'record'),el('h3',title),el('span',t(state),'tag'))).lastElementChild;
const empty=(p,a)=>{if(!a.length)append(p,el('p',t('empty'),'muted'))};
const line=(p,k,v)=>{if(v)append(p,el('p',t(k)+': '+v))};
function status(k,e=false){$('status').textContent=t(k);$('status').className=e?'error':''}
function closed(){if(!client?.who()){view=null;pending=null;render();return true}return false}
async function refresh(){if(working||!client?.who())return;working=true;try{view=await client.snapshot();render();status('success')}catch(e){closed();status('error',true)}finally{working=false}}
async function executePending(){if(working||!pending||!client?.who())return;working=true;try{const p=pending;if(p.op==='upload')await client.uploadPdf(p.id,p.version,p.payload.title,p.payload.file,p.request,p.confirm);else await client.change(p.op,p.id,p.version,p.request,p.payload);view=await client.snapshot();pending=null;render();status('success')}catch(e){if(closed()){status('signinRequired',true);return}if(['invalid_file','invalid_request'].includes(e.message)||(e.definite&&pending?.op!=='upload'))pending=null;render();status(pending?'pending':'error',true)}finally{working=false}}
async function send(op,id,version,payload={}){if(working)return;if(pending){status('pending',true);return}pending={op,id,version,payload,request:crypto.randomUUID(),confirm:crypto.randomUUID()};await executePending()}
function confirmSend(op,id,version,payload){if(confirm(t('confirm')))return send(op,id,version,payload)}
function applicationForm(p,a){const alias=field(p,'alias','input',a?.alias||'',60),language=field(p,'language','select',a?.language||locale),reason=field(p,'reason','textarea',a?.reason||'',400);button(p,a?'save':'start',()=>send(a?'application.save':'application.create',a?.id||null,a?.version||null,{alias:alias.value,language:language.value,reason:reason.value}));return {alias,language,reason}}
function render(){
 document.documentElement.lang=locale;document.documentElement.dir=locale==='ar'?'rtl':'ltr';document.querySelectorAll('[data-ui]').forEach(n=>n.textContent=t(n.dataset.ui));
 $('locale').replaceChildren(...Object.entries(names).map(([l,s])=>new Option(s,l)));$('locale').value=locale;
 const signed=!!(view&&client?.who());$('login').hidden=embedded||signed;$('logout').hidden=embedded;$('session').hidden=!signed;$('workspace').hidden=!signed;$('retry').hidden=!pending;$('login').querySelector('button').disabled=!client;$('workspace').replaceChildren();
 if(!signed){if(!client)status('disabled',true);return}
 const s=view,me=s.actor,admin=s.role==='reviewer';$('role').textContent=t(s.role);
 if(!admin){
  const panel=section('application'),a=s.application;
  if(!a)applicationForm(panel,null);
  else{const c=card(panel,a.alias,a.state);line(c,'language',names[a.language]);line(c,'reason',a.reason);line(c,'note',a.review_note);
   const editable=['draft','returned'].includes(a.state);
   if(editable){const fields=applicationForm(c,a);const consent=check(c,'consent');button(c,'submit',()=>{if(!consent.checked||fields.alias.value!==a.alias||fields.language.value!==a.language||fields.reason.value!==a.reason)throw Error('consent or unsaved');return confirmSend('application.submit',a.id,a.version,{consent:true})})}
   if(['draft','returned','submitted','approved'].includes(a.state))button(c,'withdraw',()=>confirmSend('application.withdraw',a.id,a.version),true);
   const files=section('files');append(files,el('p',t('hold'),'muted'),el('p',t('quota'),'muted'));empty(files,s.docs);
   if(editable){const title=field(files,'title','input','',100),lab=el('label',t('attachment')),f=el('input');f.type='file';f.accept='application/pdf,.pdf';append(files,append(lab,f));button(files,'add',()=>{if(!f.files[0])throw Error('file');return send('upload',a.id,a.version,{title:title.value,file:f.files[0]})})}
   for(const d of s.docs){const row=card(files,d.title,d.state);append(row,el('small',Math.ceil(d.bytes/1024)+' KiB'));if(editable&&['reserved','confirmed'].includes(d.state))button(row,'verify',async()=>{working=true;try{await client.verificationDownload(d);status('success')}catch(e){closed();status('error',true)}finally{working=false}},true);if(d.state==='reserved'&&Date.parse(d.expires_at)<=Date.now())button(row,'release',()=>confirmSend('doc.release',d.id,d.version,{}),true);if(editable&&d.state==='confirmed')button(row,'remove',()=>confirmSend('doc.withdraw',d.id,d.version,{}),true)}
  }
  const p=s.profile;if(p){const panel=section('profile'),c=card(panel,p.alias,p.state);append(c,el('p',t('private')));line(c,'note',p.review_note);
   if(p.state==='active'){const alias=field(c,'alias','input',p.alias,60),language=field(c,'language','select',p.language);append(c,el('h3',t('interests')));const cs=interests.map(k=>[k,check(c,k,p.interests.includes(k))]);button(c,'save',()=>send('profile.save',me,p.version,{alias:alias.value,language:language.value,interests:cs.filter(([,x])=>x.checked).map(([k])=>k)}));button(c,p.directory?'hidden':'visible',()=>confirmSend('profile.directory',me,p.version,{visible:!p.directory}),true);
    const dir=section('directory');empty(dir,s.directory);for(const x of s.directory)append(dir,el('p',x.alias+' · '+names[x.language]));
    const notices=section('notices');empty(notices,s.notices);for(const n of s.notices){const row=append(notices,append(el('article',undefined,'record'),el('h3',n.title),el('p',n.body),el('small',names[n.language])))}
    if(!embedded){const a=el('a',t('volunteer'));a.href='../volunteers/server-editor.html';append(c,el('p'),a)}
   }
  }
 }else{
  const q=section('review');empty(q,s.queue);for(const a of s.queue){const c=card(q,a.alias,a.state);line(c,'reason',a.reason);line(c,'language',names[a.language]);line(c,'note',a.review_note);if(a.documents.length){append(c,el('p',t('hold'),'muted'));for(const d of a.documents)append(c,el('p',d.title+' · '+Math.ceil(d.bytes/1024)+' KiB'))}if(a.state==='submitted'){const note=field(c,'note','textarea','',300);for(const [k,op] of [['approved','approve'],['returned','return'],['rejected','reject']])button(c,k,()=>confirmSend('application.'+op,a.application,a.version,{note:note.value}))}}
  const m=section('membership');empty(m,s.members);for(const p of s.members){const c=card(m,p.alias,p.state);line(c,'note',p.review_note);if(['active','suspended'].includes(p.state)){const note=field(c,'note','textarea','',300),key=p.state==='active'?'suspend':'reactivate';button(c,key,()=>confirmSend('profile.'+key,p.actor,p.version,{note:note.value}),true)}}
  const n=section('notices'),title=field(n,'title','input','',90),body=field(n,'body','textarea','',1000),language=field(n,'language','select',locale);button(n,'save',()=>send('notice.create',null,null,{title:title.value,body:body.value,language:language.value}));for(const r of s.notices){const c=card(n,r.title,r.state);line(c,'body',r.body);line(c,'language',names[r.language]);if(r.author===me&&['draft','published'].includes(r.state)){const key=r.state==='draft'?'publish':'withdraw';button(c,key,()=>confirmSend('notice.'+key,r.id,r.version,{}),true)}}
 }
 const hist=section('audit');empty(hist,s.events);for(const e of s.events.slice().reverse()){const k=e.op.split('.')[1],label=({create:'start',save:'save',submit:'submit',approve:'approved',reject:'rejected',return:'returned',withdraw:'withdraw',directory:'directory',suspend:'suspend',reactivate:'reactivate',publish:'publish',reserve:'add',confirm:'verify',release:'release'})[k];append(hist,el('p',t(label)+' · v'+e.version,'event'))}
}
$('locale').onchange=()=>{locale=$('locale').value;render();if(pending)status('pending',true)};
$('login').onsubmit=async e=>{e.preventDefault();if(embedded||working||!client)return;working=true;const email=$('email').value,password=$('password').value;$('email').value='';$('password').value='';try{view=await client.login(email,password);pending=null;render();status('success')}catch{view=null;render();status('error',true)}finally{working=false}};
$('refresh').onclick=refresh;$('retry').onclick=executePending;$('logout').onclick=async()=>{if(embedded||working)return;working=true;view=null;pending=null;try{await client.logout();render();status('success')}catch{render();status('error',true)}finally{working=false}};
render();if(embedded&&client){refresh();setInterval(()=>{if(view&&!client.who()){closed();status('signinRequired',true)}},1000)}
})();
