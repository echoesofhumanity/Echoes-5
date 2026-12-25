(function(){
'use strict';const A=window.EchoesAcademy,D=window.EchoesAcademyI18n,$=id=>document.getElementById(id),cfg=window.ECHOES_ACADEMY_CONFIG;const embedded=location.pathname.endsWith('/shared.html');let api=null;
try{api=embedded?window.EchoesEmbeddedSession:A.create(cfg)}catch{}
if(embedded){$('shared').hidden=true;$('back').hidden=true;$('logout').hidden=true;if(!api){$('status').textContent='Bu paneli ortak oturumdan açın.';return}}
let language='tr',s=null,tab='programs',busy=false,pending=null,activity=Date.now(),lastStatus='';
const tr=k=>D[language][k]||k,txt=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e},mk=(tag,cls)=>txt(tag,undefined,cls),short=x=>String(x).slice(-8);
const names={tr:'Türkçe',en:'English',de:'Deutsch',fr:'Français',es:'Español',pt:'Português',ru:'Русский',zh:'简体中文',ar:'العربية'};
const arr=(key)=>s?.[key]||[],pBy=id=>arr('programs').find(x=>x.id===id),aBy=id=>arr('assignments').find(x=>x.id===id),kindLabel=x=>tr(x==='catalog'?'catalogKind':x),contentTitle=p=>p?.catalog_content?.title||tr('unavailable'),isTeacher=p=>s?.role==='instructor'&&p?.instructor===s.actor,allowed=()=>(!embedded||api?.writable===true)&&!!api&&!!s&&!busy&&!pending;
function status(k){lastStatus=k;$('status').textContent=k?tr(k):'';$('status').classList.toggle('error',k==='error')}
function option(el,val,label){const o=txt('option',label);o.value=val;el.append(o)}
function button(key,fn){const b=txt('button',tr(key));b.type='button';b.disabled=!allowed();b.onclick=fn;return b;}
function action(parent,key,op,target,data={},confirm=true){parent.append(button(key,()=>{if(!confirm||window.confirm(tr('confirm')))commit(op,target,data)}))}
function section(title){const a=mk('section');a.append(txt('h2',tr(title)));$('workspace').append(a);return a}
function record(parent,title,st){const a=mk('article','record');a.append(txt('h3',title));if(st)a.append(txt('span',tr(st),'tag'));parent.append(a);return a}
function info(a,key,value){a.append(txt('p',tr(key)+': '+String(value)))}
function empty(a,items){if(!items.length)a.append(txt('p',tr('empty'),'muted'))}
function fields(parent,key,specs,callback){
 const f=mk('form'),g=mk('div','formgrid'),inputs={};let impossible=false;
 for(const spec of specs){
  const [name,type,arg]=spec,l=mk('label'),label=txt('span',tr(name));l.append(label);
  const i=mk(type==='select'?'select':type==='textarea'?'textarea':'input');i.name=name;
  if(type==='select'){option(i,'',tr('select'));for(const o of arg)option(i,o[0],o[1]);i.required=true;if(!arg.length)impossible=true}
  else if(type==='textarea'){i.maxLength=arg;i.required=!['prerequisites','notes'].includes(name)}
  else if(type==='checkbox'){i.type='checkbox';l.className='check';}
  else if(type==='number'){i.type='number';i.min=arg[0];i.max=arg[1];i.step='1';i.value=arg[2]??arg[0];i.required=true}
  else {i.type=type;i.required=true;if(type==='text')i.maxLength=arg||120}
  if(spec.length>3&&spec[3]!==undefined&&type!=='checkbox')i.value=spec[3];i.disabled=!allowed();l.append(i);g.append(l);inputs[name]=i;
 }
 f.append(g);const b=txt('button',tr(key));b.type='submit';b.disabled=!allowed()||impossible;f.append(b);parent.append(f);
 f.onsubmit=ev=>{ev.preventDefault();if(!allowed()||!f.reportValidity())return;const d={};for(const [k,i] of Object.entries(inputs)){d[k]=i.type==='checkbox'?i.checked:i.type==='number'?i.valueAsNumber:i.type==='datetime-local'?new Date(i.value).toISOString():i.value}callback(d)};
}
function details(parent,title,build){const d=mk('details');d.append(txt('summary',tr(title)));build(d);parent.append(d)}
function selectedPool(channels){return arr('content_pool').filter(x=>channels.includes(x.channel))}
function poolOptions(items){return items.map(x=>[x.id,x.channel+' · '+x.title+' · '+names[x.language]+' · v'+x.version])}
function renderPrograms(){
 const box=section('programs');empty(box,arr('programs'));
 if(s.role==='admin'){
  details(box,'create',d=>fields(d,'create',[['catalog','select',poolOptions(selectedPool(['P10']).filter(x=>!arr('programs').some(p=>p.catalog===x.id)))],['instructor','select',arr('instructors').map((x,i)=>[x,tr('instructor')+' '+(i+1)+' · '+short(x)])],['weeks','number',[1,52,8]],['capacity','number',[1,12,12]],['prerequisites','textarea',500],['start_date','date']],data=>{const item=arr('content_pool').find(x=>x.id===data.catalog);if(item)commit('program.create',null,{...data,catalog_version:item.version})}));
 }
 for(const p of arr('programs')){
  const r=record(box,contentTitle(p),p.state);info(r,'weeks',p.weeks);info(r,'capacity',p.capacity);info(r,'start_date',p.start_date);if(p.prerequisites)info(r,'prerequisites',p.prerequisites);if(p.catalog_content)r.append(txt('p',p.catalog_content.body));const actions=mk('div','actions');r.append(actions);
  if(s.role==='admin'){if(p.state==='draft'){
   const pool=selectedPool(['P10']).filter(x=>x.id===p.catalog||!arr('programs').some(z=>z.catalog===x.id));
   details(r,'edit',d=>fields(d,'save',[['catalog','select',poolOptions(pool),p.catalog],['instructor','select',arr('instructors').map((x,i)=>[x,tr('instructor')+' '+(i+1)+' · '+short(x)]),p.instructor],['weeks','number',[1,52,p.weeks]],['capacity','number',[1,12,p.capacity]],['prerequisites','textarea',500,p.prerequisites],['start_date','date',0,p.start_date]],data=>{const item=pool.find(x=>x.id===data.catalog);if(item)commit('program.save',p,{...data,catalog_version:item.version})}));
   action(actions,'openAction','program.open',p);}
   const updated=selectedPool(['P10']).find(x=>x.id===p.catalog&&x.version!==p.catalog_version);
   if(updated&&p.state!=='archived')action(actions,'refresh','program.refresh_catalog',p,{catalog_version:updated.version});if(p.state==='open')action(actions,'closeAction','program.close',p);if(['draft','closed'].includes(p.state))action(actions,'archive','program.archive',p)}
  if(s.role==='student'&&p.state==='open'&&p.catalog_content&&!arr('enrollments').some(e=>e.program===p.id))action(actions,'request','enrollment.request',p);
 }
}
function showMaterial(r,l){
 info(r,'week',l.week);info(r,'kind',kindLabel(l.kind));info(r,'language',names[l.language]);if(l.duration_seconds)info(r,'duration_seconds',l.duration_seconds);
 if(!l.content){r.append(txt('p',tr('unavailable'),'muted'));return}r.append(txt('p',l.content.body));for(const a of l.content.assets)r.append(txt('p',a.title+' · '+a.mime+' · '+a.size+' B','muted'));
}
function renderLinks(){
 const box=section('links');
 for(const p of arr('programs')){
  const links=arr('links').filter(l=>l.program===p.id),r=record(box,contentTitle(p),p.state);empty(r,links);
  if((s.role==='admin'||isTeacher(p))&&p.state!=='archived'){
   const pool=selectedPool(['P10','P11','P12']);details(r,'add',d=>fields(d,'add',[['item','select',poolOptions(pool)],['week','number',[0,p.weeks,1]],['kind','select',A.linkKinds.map(k=>[k,kindLabel(k)])],['duration_seconds','number',[0,14400,0]]],data=>{const i=pool.find(x=>x.id===data.item);if(i)commit('link.add',p,{...data,item_version:i.version,channel:i.channel})}));
  }
  for(const l of links){const a=record(r,l.content?.title||tr('unavailable'),l.state);showMaterial(a,l);if((s.role==='admin'||isTeacher(p))&&l.state==='linked')action(a,'withdraw','link.withdraw',l)}
 }
 empty(box,arr('programs'));
}
function renderEnrollments(){
 const box=section('enrollments');empty(box,arr('enrollments'));
 for(const e of arr('enrollments')){
 const p=pBy(e.program),r=record(box,contentTitle(p)+' · '+short(e.student),e.state);
 const assignments=arr('assignments').filter(a=>a.program===e.program),subs=arr('submissions').filter(x=>x.enrollment===e.id&&x.state==='graded');
 if(['student','instructor'].includes(s.role))info(r,'progress',subs.length+'/'+assignments.length);
 if(e.mean_score!==null)info(r,'score',e.mean_score);const actions=mk('div','actions');r.append(actions);
 if(s.role==='admin'&&e.state==='requested'){action(actions,'approve','enrollment.approve',e);action(actions,'reject','enrollment.reject',e)}
 if((s.role==='admin'||s.role==='student')&&['requested','active'].includes(e.state))action(actions,'withdraw','enrollment.withdraw',e);
 if(isTeacher(p)&&e.state==='active')action(actions,'complete','enrollment.complete',e);
 if(s.role==='registrar'&&e.state==='completed'&&!arr('certificates').some(c=>c.enrollment===e.id))action(actions,'issue','certificate.issue',e);
 }
}
function renderAssignments(){
 const box=section('assignments');if(s.role==='instructor')for(const p of arr('programs').filter(p=>p.state==='draft')){
 const r=record(box,contentTitle(p));details(r,'create',d=>fields(d,'create',[['week','number',[1,p.weeks,1]],['title','text',120],['kind','select',A.assignmentKinds.map(k=>[k,tr(k)])],['prompt','textarea',2000],['answer_key','textarea',2000]],data=>commit('assignment.create',p,data)));
 }
 empty(box,arr('assignments'));
 for(const a of arr('assignments')){
 const r=record(box,a.title);info(r,'week',a.week);info(r,'kind',tr(a.kind));r.append(txt('p',a.prompt));if(s.role==='instructor')details(r,'answer_key',d=>d.append(txt('p',a.answer_key)));
 if(s.role==='student'){
 const e=arr('enrollments').find(x=>x.program===a.program&&x.state==='active');
 if(e&&!arr('submissions').some(x=>x.enrollment===e.id&&x.assignment===a.id))fields(r,'send',[['answer','textarea',4000]],data=>commit('submission.send',a,{...data,enrollment:e.id}));
 }
 }
 const subBox=section('submissions');empty(subBox,arr('submissions'));
 for(const x of arr('submissions')){
 const r=record(subBox,aBy(x.assignment)?.title||short(x.assignment),x.state);info(r,'answer',x.answer);if(x.feedback)info(r,'feedback',x.feedback);if(x.score!==null)info(r,'score',x.score);
 if(s.role==='student'&&x.state==='returned'&&arr('enrollments').some(e=>e.id===x.enrollment&&e.state==='active'))fields(r,'send',[['answer','textarea',4000]],data=>commit('submission.resubmit',x,data));
 if(s.role==='instructor'&&['submitted','graded'].includes(x.state)&&arr('enrollments').some(e=>e.id===x.enrollment&&e.state==='active')){if(x.state==='submitted')details(r,'grade',d=>fields(d,'grade',[['score','number',[0,100,70]],['feedback','textarea',1000]],data=>commit('submission.grade',x,data)));details(r,'return',d=>fields(d,'return',[['feedback','textarea',1000]],data=>commit('submission.return',x,data)))}
 }
}
function renderSessions(){
 const box=section('sessions');box.append(txt('p',tr('planOnly'),'warning'));
 if(s.role==='instructor')for(const p of arr('programs').filter(x=>x.state!=='archived')){const r=record(box,contentTitle(p));details(r,'plan',d=>fields(d,'plan',[['week','number',[1,p.weeks,1]],['title','text',120],['starts_at','datetime-local'],['minutes','number',[15,120,60]],['notes','textarea',1000]],data=>commit('session.plan',p,data)))}
 empty(box,arr('sessions'));
 for(const t of arr('sessions')){const r=record(box,t.title,t.state);info(r,'starts_at',new Date(t.starts_at).toLocaleString(language));info(r,'minutes',t.minutes);info(r,'week',t.week);if(t.notes)r.append(txt('p',t.notes));
 if(t.recording_link){const l=arr('links').find(x=>x.id===t.recording_link);if(l)showMaterial(r,l);}
 if(isTeacher(pBy(t.program))){
 if(t.state==='planned'){action(r,'cancel','session.cancel',t);if(Date.now()>=Date.parse(t.starts_at)+60000*t.minutes)fields(r,'end',[['recording_consent','checkbox']],data=>commit('session.end',t,data));}
 if(t.state==='ended'&&t.recording_consent)fields(r,'add',[['link','select',arr('links').filter(l=>l.program===t.program&&l.week===t.week&&l.kind==='recording'&&l.content&&l.state==='linked').map(l=>[l.id,l.content.title])]],data=>commit('session.recording',t,data));
 if(t.recording_link)action(r,'remove','session.remove_recording',t);
 }
 }
}
function renderCertificates(){
 const box=section('certificates');empty(box,arr('certificates'));
 for(const c of arr('certificates')){const r=record(box,tr('test_issued'),c.state);info(r,'score',c.mean_score);info(r,'code',c.code);if(s.role==='registrar'&&c.state==='test_issued')action(r,'revoke','certificate.revoke',c)}
 const form=mk('form'),l=mk('label'),i=mk('input'),b=txt('button',tr('verify'));l.append(txt('span',tr('code')),i);i.required=true;i.maxLength=36;b.type='submit';b.disabled=embedded||!api||busy;form.append(l,b);box.append(form);form.onsubmit=async ev=>{ev.preventDefault();if(embedded||!api||busy)return;try{const v=await api.verify(i.value.trim());status(v.status)}catch{status('error')}};
}
const renderers={programs:renderPrograms,links:renderLinks,enrollments:renderEnrollments,assignments:renderAssignments,sessions:renderSessions,certificates:renderCertificates};
function roleTabs(role){return {admin:['programs','links','enrollments','sessions'],instructor:['programs','links','enrollments','assignments','sessions'],student:['programs','links','enrollments','assignments','sessions','certificates'],registrar:['programs','enrollments','certificates']}[role]||[]}
function render(){
 const tabs=roleTabs(s?.role);$('nav').replaceChildren();$('workspace').replaceChildren();if(!tabs.length)return;if(!tabs.includes(tab))tab=tabs[0];
 for(const k of tabs){const b=txt('button',tr(k));b.type='button';b.setAttribute('aria-current',String(k===tab));b.onclick=()=>{tab=k;render()};$('nav').append(b)}
 renderers[tab]();
}
function labels(){
 document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';
 for(const [dom,k] of Object.entries({heading:'heading',warning:'warning',langLabel:'language',signIn:'signIn',emailLabel:'email',passwordLabel:'password',previewNote:'disabled',sampleLabel:'sample',refresh:'refresh',logout:'logout',retry:'retry',back:'back',shared:'shared'}))$(dom).textContent=tr(k);
 const old=$('sampleRole').value;$('sampleRole').replaceChildren();for(const r of A.roles)option($('sampleRole'),r,tr(r));$('sampleRole').value=old||'admin';$('actor').textContent=s?tr(s.role):'';status(lastStatus);render()
}
function show(){ $('login').hidden=embedded||!api||!!s;$('session').hidden=!api||!s;$('sampleBox').hidden=!!api;$('previewNote').hidden=!!api;$('retry').hidden=!pending;$('retry').disabled=busy;labels();}
function clear(){api?.clear();s=null;pending=null;busy=false;show()}
async function submitPending(){
 if(!pending||busy||!api)return;busy=true;show();const req=pending;
 try{await api.change(req.op,req.target,req.expected,req.requestId,req.data);pending=null;status('done');try{s=await api.snapshot()}catch{s=null;api.clear();status('error')}}
 catch(e){status('error');if(e.definite){pending=null;try{s=await api.snapshot()}catch{s=null;api.clear()}}else if(!api.who()){pending=null;s=null}}
 finally{busy=false;show()}
}
function commit(op,target,data){if(!allowed()||!A.validPayload(op,data)){status('error');return}pending={op,target:target?.id||null,expected:target?.version||null,requestId:crypto.randomUUID(),data};submitPending()}
$('signIn').disabled=!api;$('login').onsubmit=async e=>{e.preventDefault();if(embedded||!api||busy)return;busy=true;$('signIn').disabled=true;const email=$('email').value,password=$('password').value;$('password').value='';try{s=await api.login(email,password);status('');tab='programs';activity=Date.now()}catch{status('error');s=null}finally{busy=false;$('signIn').disabled=false;show()}};
$('refresh').onclick=async()=>{if(busy||pending)return;try{s=await api.snapshot();status('')}catch{clear();status('error')}show()};
$('logout').onclick=async()=>{if(busy)return;try{await api.logout()}catch{}clear();status('')};$('retry').onclick=submitPending;
for(const l of A.langs)option($('language'),l,names[l]);$('language').value=language;$('language').onchange=()=>{language=$('language').value;labels()};
for(const event of ['pointerdown','keydown','focusin'])document.addEventListener(event,()=>activity=Date.now(),{passive:true});
setInterval(()=>{if(api&&s&&(!api.who()||(!embedded&&Date.now()-activity>300000))){clear();status('error')}},1000);
window.addEventListener('pagehide',()=>api?.clear());
// Explicitly marked read-only sample — no synthetic login, network or persistent state.
function example(role){
 const u=n=>'ac150000-0000-4000-8000-'+String(n).padStart(12,'0'),cc={title:'TEST · Conscious parenting',body:'Synthetic example — no real course or learner data.',language:'en',assets:[]},p={id:u(10),catalog:u(11),catalog_version:4,instructor:u(2),weeks:8,capacity:12,prerequisites:'TEST',start_date:'2027-01-10',state:['admin','instructor'].includes(role)?'draft':'open',version:1,catalog_content:cc};
 const e={id:u(20),program:p.id,student:u(3),state:role==='registrar'?'completed':'active',mean_score:role==='registrar'?85:null,version:2};
 const l={id:u(30),program:p.id,item:u(31),item_version:4,channel:'P11',week:1,language:'en',kind:'reading',duration_seconds:0,state:'linked',version:1,content:{...cc,title:'TEST · Week 1 reading'}};
 const a={id:u(40),program:p.id,week:1,title:'TEST · Reflection',kind:'assignment',prompt:'Synthetic practice question.',version:1,...(role==='instructor'?{answer_key:'TEST · Private instructor rubric'}:{})};
 return {actor:u(A.roles.indexOf(role)+1),role,instructors:role==='admin'?[u(2)]:[],content_pool:['admin','instructor'].includes(role)?[{id:p.catalog,version:4,channel:'P10',language:'en',title:cc.title},{id:u(31),version:4,channel:'P11',language:'en',title:l.content.title}]:[],programs:[p],links:role==='registrar'?[]:[l],enrollments:[e],assignments:['instructor','student'].includes(role)?[a]:[],submissions:[],sessions:role==='registrar'?[]:[{id:u(50),program:p.id,week:1,title:'TEST · Lesson plan',starts_at:'2027-01-10T10:00:00Z',minutes:60,notes:'TEST only',state:'planned',recording_consent:false,recording_link:null,version:1}],certificates:[]}
}
if(embedded){show();api.snapshot().then(v=>{s=v;activity=Date.now();show()}).catch(()=>{status('error');show()});return}
if(!api){s=example('admin');$('sampleRole').onchange=()=>{s=example($('sampleRole').value);tab='programs';show()}}show();
})();
