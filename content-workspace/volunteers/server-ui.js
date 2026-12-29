'use strict';
(()=>{const M=window.EchoesVolunteerPilot,D=window.EchoesVolunteerI18n,$=id=>document.getElementById(id);
let client=null,view=null,locale='tr',actor=null,working=false,pending=null;const S=window.EchoesVolunteerServerI18n;const embedded=location.pathname.endsWith('/shared.html');try{client=embedded?window.EchoesEmbeddedSession:window.EchoesVolunteerServer.create(window.EchoesVolunteerServerConfig)}catch{}
const names={en:'English',tr:'Türkçe',ru:'Русский',de:'Deutsch',es:'Español',fr:'Français',pt:'Português',zh:'简体中文',ar:'العربية'};
const t=k=>S[locale][k]||D[locale][k]||k;
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
const options=(select,items,value)=>{select.replaceChildren();for(const [key,label] of items){const o=el('option',label);o.value=key;select.append(o)}if(items.some(x=>x[0]===value))select.value=value;return select};
const langs=()=>M.LANG.map(x=>[x,names[x]]);
const idLabel=id=>{const a=view?.applications.find(x=>x.actor===id);return a?.alias||(id===actor?t(view.role):String(id).slice(0,8));};
const form=(parent,title,fields,perform,label='create')=>{const outer=el('details'),summary=el('summary',t(title)),f=el('form'),wrap=el('div',undefined,'fields'),inputs={};outer.append(summary,f);f.append(wrap);
for(const field of fields){const [key,label,kind,data,initial]=field;const l=el('label'),s=el('span',t(label));let input;
if(kind==='select'){input=options(el('select'),data,initial)}
else if(kind==='textarea'){input=el('textarea');input.maxLength=data;input.value=initial||'';input.required=true}
else{input=el('input');input.type=kind;if(kind==='text'){input.maxLength=data;input.value=initial||'';input.required=true}if(kind==='checkbox'){input.checked=!!initial;l.className='check'}if(kind==='file'){input.accept='application/pdf';input.required=true}}
l.append(s,input);wrap.append(l);inputs[key]=input}
const b=el('button',t(label));b.type='submit';f.append(b);
f.addEventListener('submit',async e=>{e.preventDefault();if(working)return;b.disabled=true;const at=actor;try {const p={};for(const [key,input] of Object.entries(inputs)){if(input.type==='file'){const file=input.files[0];if(!file||file.type!=='application/pdf'||file.size>524288)throw Error('invalid_file');p[key]=file}else p[key]=input.type==='checkbox'?input.checked:input.value}if(actor!==at)throw Error('denied');await perform(p)}catch(err){status(err.message,true)}finally{b.disabled=false}});
parent.append(outer);return outer};
function status(key,error=false){$('status').textContent=t(key);$('status').className=error?'error':''}
function syncSession(){if(!client?.who()){view=null;actor=null;pending=null;render();return false}return true}
async function refresh(){if(working||!client?.who())return;working=true;try{view=await client.snapshot();actor=view.actor;render();status('saved')}catch(e){if(!syncSession()){status(e.message,true);return}view=null;render();$('session').hidden=false;status(e.message,true)}finally{working=false}}
async function executePending(){if(working||!pending||!client?.who())return;working=true;try{const p=pending;if(p.op==='doc.create'){await client.uploadPdf(p.payload.cluster,p.payload.title,p.payload.language,p.payload.bytes,p.request,p.confirm)}else{let {cluster,id,version,...data}=p.payload;const target=p.op==='cluster.create'?null:cluster||id;await client.change(p.op,target,version??null,p.request,data)}view=await client.snapshot();actor=view.actor;pending=null;render();status('saved')}catch(e){if(!syncSession()){status(e.message,true);return}if((e.definite&&pending?.op!=='doc.create')||['invalid_file','invalid_request'].includes(e.message))pending=null;if(e.status===403||e.message==='denied'||e.message==='panel_revoked'){view=null;render();$('session').hidden=false}else render();status(pending?'pending':e.message,true)}finally{working=false}}
async function send(op,payload){if(working)return;if(pending){status('pending',true);return}pending={op,payload,request:crypto.randomUUID(),confirm:crypto.randomUUID()};await executePending()}
function button(wrap,key,fn){const b=el('button',t(key),'secondary');b.type='button';b.addEventListener('click',fn);wrap.append(b);return b}
function section(title){const s=el('section');s.append(el('h2',t(title)));$('workspace').append(s);return s}
function card(s,name,state){const c=el('article',undefined,'record');c.append(el('h3',name));if(state)c.append(el('span',t(state==='orientation'?'orientationPending':state),'tag'));s.append(c);return c}
function line(c,label,value){if(value===undefined||value==='')return;let p=el('p');p.append(el('strong',t(label)+': '),document.createTextNode(String(value)));c.append(p)}
function actions(c){let a=el('div',undefined,'actions');c.append(a);return a}
function simple(c,record,key,op){button(actions(c),key,()=>send(op,{id:record.id,version:record.version}))}
function note(c,r,key,op){form(c,key,[['note','note','textarea',500]],p=>send(op,{...p,id:r.id,version:r.version}),key)}
function none(s,records){if(!records.length)s.append(el('p',t('empty'),'muted'))}
const fieldLang=v=>['language','language','select',langs(),v||locale];
function applicationFields(r={}){return [['alias','alias','text',60,r.alias],fieldLang(r.language),['skills','skills','textarea',500,r.skills],['availability','time','text',180,r.availability],['consent','consent','checkbox',null,r.consent]]}
function render(){
document.documentElement.lang=locale;document.documentElement.dir=locale==='ar'?'rtl':'ltr';
document.querySelectorAll('[data-ui]').forEach(x=>x.textContent=t(x.dataset.ui));options($('ui'),langs(),locale);
$('workspace').replaceChildren();const signed=!!(view&&client?.who());$('login').hidden=embedded||signed;$('session').hidden=!signed;$('workspace').hidden=!signed;$('retry').hidden=!pending;$('login').querySelector('button').disabled=!client;if(!signed){if(!client)status('disabled',true);return;}
const v=view,admin=v.role==='coordinator',isApplicant=v.role==='applicant';$('role').textContent=t('signedIn')+' · '+t(v.role==='lead'?'lead':v.role==='applicant'?'apply':v.role);
const manage=c=>typeof c.managed==='boolean'?c.managed:admin||c.lead===actor, active=v.clusters.filter(c=>c.state==='active'), managed=active.filter(manage), choices=managed.map(c=>[c.id,c.title]), cname=id=>v.clusters.find(c=>c.id===id)?.title||id, areas=M.AREAS.map(x=>[x,t(x)]);
const cs=section('clusters');none(cs,v.clusters);
if(embedded&&admin&&!v.leads.length)cs.append(el('p','Atanabilir Salkım lideri bulunmuyor. Lider yetkisi ayrı olarak tanımlanmalıdır.','muted'));
if(admin&&v.leads.length&&!client?.salkimApprovalRequired)form(cs,'createCluster',[['title','title','text',100],['area','area','select',areas],['lead','lead','select',v.leads.map(id=>[id,idLabel(id)])]],p=>send('cluster.create',p));
for(const c of v.clusters){let a=card(cs,c.title,c.state);line(a,'area',t(c.area));if(c.department)line(a,'clusters',c.department.replaceAll('_',' '));if(c.lead)line(a,'lead',idLabel(c.lead));if(admin&&c.state==='active'&&!c.department) simple(a,c,'archive','cluster.archive');
if(isApplicant&&!manage(c)&&c.state==='active'&&!v.applications.some(r=>r.cluster===c.id&&!['withdrawn','rejected'].includes(r.state))&&!v.members.some(r=>r.cluster===c.id&&r.state==='revoked'))form(a,'apply',applicationFields(),p=>send('application.create',{...p,cluster:c.id}),'apply')}
const as=section('applications');none(as,v.applications);
for(const r of v.applications){const c=card(as,r.alias,r.state);line(c,'clusters',cname(r.cluster));line(c,'language',names[r.language]);line(c,'skills',r.skills);line(c,'time',r.availability);line(c,'note',r.review_note);
if(r.actor===actor){if(['draft','returned'].includes(r.state)){form(c,'save',applicationFields(r),p=>send('application.save',{...p,id:r.id,version:r.version}),'save');simple(c,r,'submit','application.submit')}if(!['withdrawn','rejected'].includes(r.state))simple(c,r,'withdraw','application.withdraw')}
else if(r.state==='submitted'){for(const k of ['return','reject','approve'])note(c,r,k,'application.'+k)}}
const ms=section('members');none(ms,v.members);
for(const r of v.members){const c=card(ms,idLabel(r.actor),r.state);line(c,'clusters',cname(r.cluster));
if(r.actor!==actor&&r.state==='orientation')form(c,'activate',[['orientation','orientation','checkbox']],p=>send('member.activate',{...p,id:r.id,version:r.version}),'activate');if(r.actor!==actor&&r.state!=='revoked')simple(c,r,'revoke','member.revoke')}
const ts=section('tasks');none(ts,v.tasks);
for(const cl of managed){const people=v.members.filter(m=>m.cluster===cl.id&&m.state==='active').map(m=>[m.actor,idLabel(m.actor)]);if(people.length){const box=el('div');box.append(el('small',cl.title));ts.append(box);form(box,'newTask',[['title','title','text',120],['assignee','assignee','select',people],['description','description','textarea',800],['area','area','select',areas,cl.area]],p=>send('task.create',{...p,cluster:cl.id}))}}
for(const r of v.tasks){const c=card(ts,r.title,r.state);line(c,'clusters',cname(r.cluster));line(c,'assignee',idLabel(r.assignee));line(c,'description',r.description);line(c,'note',r.feedback);line(c,'note',r.review_note);
if(r.assignee===actor){if(r.state==='assigned')simple(c,r,'start','task.start');if(r.state==='in_progress')note(c,r,'finish','task.finish')}
else {if(r.state==='review'){note(c,r,'accept','task.accept');note(c,r,'return','task.return')}if(!['done','cancelled'].includes(r.state))simple(c,r,'cancel','task.cancel')}}
const ns=section('notices');none(ns,v.notices);if(choices.length)form(ns,'newNotice',[['cluster','clusters','select',choices],['title','title','text',120],fieldLang(),['body','body','textarea',1000]],p=>send('notice.create',p));
for(const r of v.notices){const c=card(ns,r.title,r.state);line(c,'clusters',cname(r.cluster));line(c,'language',names[r.language]);line(c,'body',r.body);if(managed.some(cl=>cl.id===r.cluster)){if(r.state==='draft')simple(c,r,'publish','notice.publish');if(r.state==='published')simple(c,r,'withdraw','notice.withdraw')}}
const ds=section('docs');none(ds,v.docs);if(!embedded&&choices.length)form(ds,'newDoc',[['cluster','clusters','select',choices],['title','title','text',120],fieldLang(),['bytes','file','file']],p=>send('doc.create',p));
for(const r of v.docs){const c=card(ds,r.title,r.state);line(c,'clusters',cname(r.cluster));line(c,'language',names[r.language]);c.append(el('small',Math.ceil(r.bytes/1024)+' KiB'));c.append(el('p',t('hold'),'muted'));
if(!embedded&&managed.some(cl=>cl.id===r.cluster)){if(r.uploader===actor&&['reserved','confirmed'].includes(r.state))button(actions(c),'verify',async()=>{if(working)return;working=true;try{await client.verificationDownload(r);status('saved')}catch(e){status(e.message,true)}finally{working=false}});
if(r.uploader===actor&&r.state==='reserved'&&Date.parse(r.expires_at)<=Date.now())simple(c,r,'release','doc.release');
if(r.state==='confirmed')simple(c,r,'publish','doc.publish');if(r.state==='published')simple(c,r,'withdraw','doc.withdraw')}}
const hs=section('history');none(hs,v.events);for(const r of v.events.slice().reverse()){const p=el('p',idLabel(r.actor)+' · '+t(r.operation.split('.')[1])+' · '+cname(r.cluster)+' · v'+r.version,'event');hs.append(p)}
}
$('ui').addEventListener('change',()=>{locale=$('ui').value;render();if(pending)status('pending',true)});
$('login').addEventListener('submit',async e=>{e.preventDefault();if(working||!client)return;working=true;const email=$('email').value,password=$('password').value;$('email').value='';$('password').value='';try{view=await client.login(email,password);actor=view.actor;pending=null;render();status('saved')}catch(e){view=null;actor=null;render();status(e.message,true)}finally{working=false}});
$('refresh').addEventListener('click',refresh);$('retry').addEventListener('click',executePending);
$('logout').addEventListener('click',async()=>{if(working)return;working=true;view=null;actor=null;pending=null;try{await client.logout();render();status('saved')}catch(e){render();status(e.message,true)}finally{working=false}});
render();
if(embedded&&client)refresh();
})();
