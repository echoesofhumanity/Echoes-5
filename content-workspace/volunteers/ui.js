'use strict';
(()=>{const M=window.EchoesVolunteerPilot,D=window.EchoesVolunteerI18n,$=id=>document.getElementById(id);
let engine=M.create(),locale='tr',actor='visitor',req=0,working=false;
const names={en:'English',tr:'Türkçe',ru:'Русский',de:'Deutsch',es:'Español',fr:'Français',pt:'Português',zh:'简体中文',ar:'العربية'};
const t=k=>D[locale][k]||k;
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
const options=(select,items,value)=>{select.replaceChildren();for(const [key,label] of items){const o=el('option',label);o.value=key;select.append(o)}if(items.some(x=>x[0]===value))select.value=value;return select};
const langs=()=>M.LANG.map(x=>[x,names[x]]);
const actors=()=>Object.keys(M.ACTORS).map(a=>[a,t(a)]);
const form=(parent,title,fields,perform,label='create')=>{const outer=el('details'),summary=el('summary',t(title)),f=el('form'),wrap=el('div',undefined,'fields'),inputs={};outer.append(summary,f);f.append(wrap);
for(const field of fields){const [key,label,kind,data,initial]=field;const l=el('label'),s=el('span',t(label));let input;
if(kind==='select'){input=options(el('select'),data,initial)}
else if(kind==='textarea'){input=el('textarea');input.maxLength=data;input.value=initial||'';input.required=true}
else{input=el('input');input.type=kind;if(kind==='text'){input.maxLength=data;input.value=initial||'';input.required=true}if(kind==='checkbox'){input.checked=!!initial;l.className='check'}if(kind==='file'){input.accept='application/pdf';input.required=true}}
l.append(s,input);wrap.append(l);inputs[key]=input}
const b=el('button',t(label));b.type='submit';f.append(b);
f.addEventListener('submit',async e=>{e.preventDefault();if(working)return;working=true;b.disabled=true;const at=actor;try {const p={};for(const [key,input] of Object.entries(inputs)){if(input.type==='file'){const file=input.files[0];if(!file||file.type!=='application/pdf'||file.size>524288)throw Error('invalid_file');p[key]=[...new Uint8Array(await file.arrayBuffer())]}else p[key]=input.type==='checkbox'?input.checked:input.value}if(actor!==at)throw Error('denied');perform(p)}catch(err){status(err.message,true)}finally{working=false;b.disabled=false}});
parent.append(outer);return outer};
function status(key,error=false){$('status').textContent=t(key);$('status').className=error?'error':''}
function send(op,payload){try{engine.run(actor,{requestId:'r'+(++req),op,payload});render();status('saved')}catch(e){status(e.message,true)}}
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
document.querySelectorAll('[data-ui]').forEach(x=>x.textContent=t(x.dataset.ui));options($('ui'),langs(),locale);options($('actor'),actors(),actor);
$('workspace').replaceChildren();const v=engine.view(actor),admin=actor==='coordinator',isApplicant=M.ACTORS[actor]==='applicant';
if(actor==='visitor')return;
const manage=c=>admin||c.lead===actor, active=v.clusters.filter(c=>c.state==='active'), managed=active.filter(manage), choices=managed.map(c=>[c.id,c.title]), cname=id=>v.clusters.find(c=>c.id===id)?.title||id, areas=M.AREAS.map(x=>[x,t(x)]);
const cs=section('clusters');none(cs,v.clusters);
if(admin)form(cs,'createCluster',[['title','title','text',100],['area','area','select',areas],['lead','lead','select',[['leadA',t('leadA')],['leadB',t('leadB')]]]],p=>send('cluster.create',p));
for(const c of v.clusters){let a=card(cs,c.title,c.state);line(a,'area',t(c.area));if(c.lead)line(a,'lead',t(c.lead));if(admin&&c.state==='active')simple(a,c,'archive','cluster.archive');
if(isApplicant&&c.state==='active'&&!v.applications.some(r=>r.cluster===c.id&&!['withdrawn','rejected'].includes(r.state))&&!v.members.some(r=>r.cluster===c.id&&r.state==='revoked'))form(a,'apply',applicationFields(),p=>send('application.create',{...p,cluster:c.id}),'apply')}
const as=section('applications');none(as,v.applications);
for(const r of v.applications){const c=card(as,r.alias,r.state);line(c,'clusters',cname(r.cluster));line(c,'language',names[r.language]);line(c,'skills',r.skills);line(c,'time',r.availability);line(c,'note',r.reviewNote);
if(r.actor===actor){if(['draft','returned'].includes(r.state)){form(c,'save',applicationFields(r),p=>send('application.save',{...p,id:r.id,version:r.version}),'save');simple(c,r,'submit','application.submit')}if(!['withdrawn','rejected'].includes(r.state))simple(c,r,'withdraw','application.withdraw')}
else if(r.state==='submitted'){for(const k of ['return','reject','approve'])note(c,r,k,'application.'+k)}}
const ms=section('members');none(ms,v.members);
for(const r of v.members){const c=card(ms,t(r.actor),r.state);line(c,'clusters',cname(r.cluster));
if(r.actor!==actor&&r.state==='orientation')form(c,'activate',[['orientation','orientation','checkbox']],p=>send('member.activate',{...p,id:r.id,version:r.version}),'activate');if(r.actor!==actor&&r.state!=='revoked')simple(c,r,'revoke','member.revoke')}
const ts=section('tasks');none(ts,v.tasks);
for(const cl of managed){const people=v.members.filter(m=>m.cluster===cl.id&&m.state==='active').map(m=>[m.actor,t(m.actor)]);if(people.length){const box=el('div');box.append(el('small',cl.title));ts.append(box);form(box,'newTask',[['title','title','text',120],['assignee','assignee','select',people],['description','description','textarea',800],['area','area','select',areas,cl.area]],p=>send('task.create',{...p,cluster:cl.id}))}}
for(const r of v.tasks){const c=card(ts,r.title,r.state);line(c,'clusters',cname(r.cluster));line(c,'assignee',t(r.assignee));line(c,'description',r.description);line(c,'note',r.feedback);line(c,'note',r.reviewNote);
if(r.assignee===actor){if(r.state==='assigned')simple(c,r,'start','task.start');if(r.state==='in_progress')note(c,r,'finish','task.finish')}
else {if(r.state==='review'){note(c,r,'accept','task.accept');note(c,r,'return','task.return')}if(!['done','cancelled'].includes(r.state))simple(c,r,'cancel','task.cancel')}}
const ns=section('notices');none(ns,v.notices);if(choices.length)form(ns,'newNotice',[['cluster','clusters','select',choices],['title','title','text',120],fieldLang(),['body','body','textarea',1000]],p=>send('notice.create',p));
for(const r of v.notices){const c=card(ns,r.title,r.state);line(c,'clusters',cname(r.cluster));line(c,'language',names[r.language]);line(c,'body',r.body);if(managed.some(cl=>cl.id===r.cluster)){if(r.state==='draft')simple(c,r,'publish','notice.publish');if(r.state==='published')simple(c,r,'withdraw','notice.withdraw')}}
const ds=section('docs');none(ds,v.docs);if(choices.length)form(ds,'newDoc',[['cluster','clusters','select',choices],['title','title','text',120],fieldLang(),['bytes','file','file']],p=>send('doc.create',p));
for(const r of v.docs){const c=card(ds,r.title,r.state);line(c,'clusters',cname(r.cluster));line(c,'language',names[r.language]);c.append(el('small',Math.ceil(r.size/1024)+' KiB'));button(actions(c),'download',()=>{try{const url=URL.createObjectURL(new Blob([engine.download(actor,r.id)],{type:'application/pdf'}));const a=el('a');a.href=url;a.download=r.id+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){status(e.message,true)}});
if(managed.some(cl=>cl.id===r.cluster)){if(r.state==='draft')simple(c,r,'publish','doc.publish');if(r.state==='published')simple(c,r,'withdraw','doc.withdraw')}}
const hs=section('history');none(hs,v.events);for(const r of v.events.slice().reverse()){const p=el('p',t(r.actor)+' · '+t(r.op.split('.')[1])+' · '+cname(r.cluster)+' · v'+r.version,'event');hs.append(p)}
}
$('ui').addEventListener('change',()=>{locale=$('ui').value;render();status('')});
$('actor').addEventListener('change',()=>{actor=$('actor').value;render();status('')});
$('reset').addEventListener('click',()=>{engine=M.create();actor='visitor';render();status('saved')});render();
})();
