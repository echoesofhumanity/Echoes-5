'use strict';
window.EchoesVolunteerView=Object.freeze({start(client,onRevoked=()=>{},initialLocale='tr',onLocale=()=>{}){const M=window.EchoesVolunteerPilot,D=window.EchoesVolunteerI18n,$=id=>document.getElementById(id);
let view=null,locale=M.LANG.includes(initialLocale)?initialLocale:'tr',actor=null,working=false,pending=null,closed=false;const S=window.EchoesVolunteerServerI18n, listeners=new AbortController(),prefs=window.EchoesFormState,drafts=prefs?.scope(client?.who()?.actor,'volunteers/'+client?.who()?.role);
const names={en:'English',tr:'Türkçe',ru:'Русский',de:'Deutsch',es:'Español',fr:'Français',pt:'Português',zh:'简体中文',ar:'العربية'};
const t=k=>window.EchoesApplicantLabels?.[locale]?.[k]||S[locale][k]||D[locale][k]||k;
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
const options=(select,items,value)=>{select.replaceChildren();for(const [key,label] of items){const o=el('option',label);o.value=key;select.append(o)}if(items.some(x=>x[0]===value))select.value=value;return select};
const langs=()=>M.LANG.map(x=>[x,names[x]]);
const idLabel=id=>{const a=view?.applications.find(x=>x.actor===id);return a?.alias||(id===actor?t(view.role):String(id).slice(0,8));};
const form=(parent,title,fields,perform,label='create',draftKey=null)=>{const restored=draftKey?drafts?.get(draftKey)||{}:{};const outer=el('details'),summary=el('summary',t(title)),f=el('form'),wrap=el('div',undefined,'fields'),inputs={};outer.append(summary,f);f.append(wrap);
for(const field of fields){const [key,label,kind,data,initial]=field;const l=el('label'),s=el('span',t(label));let input;
if(kind==='select'){input=options(el('select'),data,typeof restored[key]==='string'&&data.some(x=>x[0]===restored[key])?restored[key]:initial)}
else if(kind==='textarea'){input=el('textarea');input.maxLength=data;input.value=typeof restored[key]==='string'?restored[key].slice(0,data):initial||'';input.required=true}
else{input=el('input');input.type=kind;if(kind==='text'){input.maxLength=data;input.value=typeof restored[key]==='string'?restored[key].slice(0,data):initial||'';input.required=true}if(kind==='checkbox'){input.checked=!!initial;l.className='check'}}
l.append(s,input);wrap.append(l);inputs[key]=input}
const b=el('button',t(label));b.type='submit';f.append(b);
const values=()=>Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.type==='checkbox'?input.checked:input.value]));
if(draftKey&&drafts){if(Object.keys(restored).length)outer.open=true;const remember=()=>drafts.put(draftKey,values());f.addEventListener('input',remember);f.addEventListener('change',remember);}

f.addEventListener('submit',async e=>{e.preventDefault();if(working)return;b.disabled=true;const at=actor;try {const p={};for(const [key,input] of Object.entries(inputs)){p[key]=input.type==='checkbox'?input.checked:input.value}if(actor!==at)throw Error('denied');await perform(p,draftKey)}catch(err){status(err.message,true)}finally{b.disabled=false}});
parent.append(outer);return outer};
function status(key,error=false){if(closed)return;$('status').textContent=t(key);$('status').className=error?'error':''}
function syncSession(){if(closed)return false;if(!client?.who()){view=null;actor=null;pending=null;onRevoked();return false}return true}
async function refresh(){if(closed||working||!client?.who())return;working=true;try{const next=await client.snapshot();if(closed)return;view=next;actor=view.actor;render();status('')}catch(e){if(!syncSession()){status(e.message,true);return}view=null;render();$('session').hidden=false;status(e.message,true)}finally{working=false}}
async function executePending(){if(closed||working||!pending||!client?.who())return;working=true;try{const p=pending;let {cluster,id,version,...data}=p.payload;const target=cluster||id;await client.change(p.op,target,version??null,p.request,data);const next=await client.snapshot();if(closed)return;view=next;actor=view.actor;if(p.draftKey)drafts?.drop(p.draftKey);pending=null;render();status('saved');return true}catch(e){if(!syncSession()){status(e.message,true);return}if(e.definite||e.message==='invalid_request')pending=null;if(e.status===403||e.message==='denied'||e.message==='panel_revoked'){view=null;render();$('session').hidden=false}else render();status(pending?'pending':e.message,true)}finally{working=false}}
async function send(op,payload,draftKey=null){if(closed||working)return;if(pending){status('pending',true);return}pending={op,payload,request:crypto.randomUUID(),draftKey};return executePending()}
function button(wrap,key,fn){const b=el('button',t(key),'secondary');b.type='button';b.addEventListener('click',fn);wrap.append(b);return b}
function section(title){const s=el('section');s.append(el('h2',t(title)));$('workspace').append(s);return s}
function card(s,name,state){const c=el('article',undefined,'record');c.append(el('h3',name));if(state)c.append(el('span',t(state==='orientation'?'orientationPending':state),'tag'));s.append(c);return c}
function line(c,label,value){if(value===undefined||value==='')return;let p=el('p');p.append(el('strong',t(label)+': '),document.createTextNode(String(value)));c.append(p)}
function actions(c){let a=el('div',undefined,'actions');c.append(a);return a}
function simple(c,record,key,op){button(actions(c),key,()=>send(op,{id:record.id,version:record.version}))}
function note(c,r,key,op){form(c,key,[['note','note','textarea',500]],(p,k)=>send(op,{...p,id:r.id,version:r.version},k),key,op+'/'+r.id+'/'+r.version)}
function none(s,records){if(!records.length)s.append(el('p',t('empty'),'muted'))}
const fieldLang=v=>['language','language','select',langs(),v||locale];
function applicationFields(r={}){return [['alias','alias','text',60,r.alias],fieldLang(r.language),['skills','skills','textarea',500,r.skills],['availability','time','text',180,r.availability],['consent','consent','checkbox',null,r.notice_revision===view?.intake?.notice_revision?r.consent:false]]}
function render(){
if(closed)return;
document.documentElement.lang=locale;document.documentElement.dir=locale==='ar'?'rtl':'ltr';
document.querySelectorAll('[data-ui]').forEach(x=>x.textContent=t(x.dataset.ui));options($('ui'),langs(),locale);
$('workspace').replaceChildren();const signed=!!(view&&client?.who());$('session').hidden=!signed;$('workspace').hidden=!signed;$('retry').hidden=!pending;if(!signed){if(!client)status('disabled',true);return;}
const v=view,isApplicant=v.role==='applicant';$('role').textContent=t('signedIn')+' · '+t(v.role==='lead'?'lead':v.role==='applicant'?'apply':v.role);
const manage=c=>c.managed===true, active=v.clusters.filter(c=>c.state==='active'), managed=active.filter(manage), choices=managed.map(c=>[c.id,c.title]), cname=id=>v.clusters.find(c=>c.id===id)?.title||id, areas=M.AREAS.map(x=>[x,t(x)]);
if(isApplicant){
 const gate=el('section');gate.append(el('h2',t('intakeHeading')));
 if(v.intake.intake_open){gate.append(el('p',v.intake.notices[locale],'notice-text'));gate.append(el('small',v.intake.notice_revision));}
 else gate.append(el('p',t('intakePaused'),'warning'));
 $('workspace').append(gate);
}
const cs=section('clusters');none(cs,v.clusters);
for(const c of v.clusters){let a=card(cs,c.title,c.state);line(a,'area',t(c.area));if(c.department)line(a,'clusters',c.department.replaceAll('_',' '));if(c.lead)line(a,'lead',idLabel(c.lead));
if(isApplicant&&v.intake.intake_open&&!manage(c)&&c.state==='active'&&!v.applications.some(r=>r.cluster===c.id&&!['withdrawn','rejected'].includes(r.state))&&!v.members.some(r=>r.cluster===c.id&&r.state==='revoked'))form(a,'apply',applicationFields(),(p,k)=>send('application.create',{...p,cluster:c.id,notice_revision:v.intake.notice_revision},k),'apply','application.create/'+c.id+'/'+v.intake.notice_revision)}
const as=section('applications');none(as,v.applications);
for(const r of v.applications){const c=card(as,r.alias,r.state);line(c,'clusters',cname(r.cluster));line(c,'language',names[r.language]);line(c,'skills',r.skills);line(c,'time',r.availability);line(c,'note',r.review_note);
if(r.actor===actor){if(isApplicant&&v.intake.intake_open&&active.some(cl=>cl.id===r.cluster)&&['draft','returned'].includes(r.state)){form(c,'save',applicationFields(r),(p,k)=>send('application.save',{...p,id:r.id,version:r.version,notice_revision:v.intake.notice_revision},k),'save','application.save/'+r.id+'/'+r.version+'/'+v.intake.notice_revision);if(r.consent&&r.notice_revision===v.intake.notice_revision)button(actions(c),'submit',()=>send('application.submit',{id:r.id,version:r.version,notice_revision:v.intake.notice_revision}))}if(!['withdrawn','rejected'].includes(r.state))simple(c,r,'withdraw','application.withdraw')}
else if(r.state==='submitted'){for(const k of ['return','reject','approve'])note(c,r,k,'application.'+k)}}
const ms=section('members');none(ms,v.members);
for(const r of v.members){const c=card(ms,idLabel(r.actor),r.state);line(c,'clusters',cname(r.cluster));
if(r.actor!==actor&&r.state==='orientation')form(c,'activate',[['orientation','orientation','checkbox']],p=>send('member.activate',{...p,id:r.id,version:r.version}),'activate');if(r.actor!==actor&&r.state!=='revoked')simple(c,r,'revoke','member.revoke')}
const ts=section('tasks');none(ts,v.tasks);
for(const cl of managed){const people=v.members.filter(m=>m.cluster===cl.id&&m.state==='active').map(m=>[m.actor,idLabel(m.actor)]);if(people.length){const box=el('div');box.append(el('small',cl.title));ts.append(box);form(box,'newTask',[['title','title','text',120],['assignee','assignee','select',people],['description','description','textarea',800],['area','area','select',areas,cl.area]],(p,k)=>send('task.create',{...p,cluster:cl.id},k),'create','task.create/'+cl.id+'/'+cl.version)}}
for(const r of v.tasks){const c=card(ts,r.title,r.state);line(c,'clusters',cname(r.cluster));line(c,'assignee',idLabel(r.assignee));line(c,'description',r.description);line(c,'note',r.feedback);line(c,'note',r.review_note);
if(r.assignee===actor){if(r.state==='assigned')simple(c,r,'start','task.start');if(r.state==='in_progress')note(c,r,'finish','task.finish')}
else {if(r.state==='review'){note(c,r,'accept','task.accept');note(c,r,'return','task.return')}if(!['done','cancelled'].includes(r.state))simple(c,r,'cancel','task.cancel')}}
const ns=section('notices');none(ns,v.notices);if(choices.length)form(ns,'newNotice',[['cluster','clusters','select',choices],['title','title','text',120],fieldLang(),['body','body','textarea',1000]],(p,k)=>send('notice.create',p,k),'create','notice.create');
for(const r of v.notices){const c=card(ns,r.title,r.state);line(c,'clusters',cname(r.cluster));line(c,'language',names[r.language]);line(c,'body',r.body);if(managed.some(cl=>cl.id===r.cluster)){if(r.state==='draft')simple(c,r,'publish','notice.publish');if(r.state==='published')simple(c,r,'withdraw','notice.withdraw')}}
const hs=section('history');none(hs,v.events);for(const r of v.events.slice().reverse()){const p=el('p',idLabel(r.actor)+' · '+t(r.operation.split('.')[1])+' · '+cname(r.cluster)+' · v'+r.version,'event');hs.append(p)}
}
$('ui').addEventListener('change',()=>{locale=$('ui').value;prefs?.setLanguage(locale);onLocale(locale);render();if(pending)status('pending',true)},{signal:listeners.signal});
$('refresh').addEventListener('click',refresh,{signal:listeners.signal});$('retry').addEventListener('click',executePending,{signal:listeners.signal});

render();refresh();
return Object.freeze({close(){closed=true;listeners.abort();view=null;actor=null;pending=null;client.close();}});
}});
