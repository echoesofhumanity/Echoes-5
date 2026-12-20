/* P05 synthetic-only acceptance model. Never a production authorization mechanism. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EchoesVolunteerPilot=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const LANG=['en','tr','ru','de','es','fr','pt','zh','ar'];
const AREAS=['community','education','media','technology','research','translation'];
const ACTORS=Object.freeze({visitor:'visitor',applicantA:'applicant',applicantB:'applicant',coordinator:'coordinator',leadA:'lead',leadB:'lead'});
const clone=x=>JSON.parse(JSON.stringify(x));
const fail=code=>{throw new Error(code)};
const text=(v,n,required=true)=>{if(typeof v!=='string'||v.length>n||(required&&!v.trim()))fail('invalid');return v.trim()};
const lang=v=>{if(!LANG.includes(v))fail('invalid');return v};
const ordinary=v=>{if(!AREAS.includes(v))fail('restricted');return v};
const id=v=>{if(typeof v!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(v))fail('invalid');return v};
function create(){
let rows={clusters:{},applications:{},members:{},tasks:{},notices:{},docs:{},events:[],requests:{}}, sequence=0;
const next=prefix=>prefix+'-'+(++sequence);
const validActor=a=>{if(!Object.hasOwn(ACTORS,a))fail('denied');return a};
const get=(type,key,db=rows)=>{const r=db[type][id(key)];if(!r||!Object.hasOwn(db[type],key))fail('missing');return r};
const activeCluster=(db,c)=>{const r=get('clusters',c,db);if(r.state!=='active')fail('denied');return r};
const coordinator=a=>ACTORS[a]==='coordinator';
const manages=(db,a,c)=>coordinator(a)||(ACTORS[a]==='lead'&&get('clusters',c,db).lead===a&&get('clusters',c,db).state==='active');
const member=(db,a,c)=>Object.values(db.members).find(m=>m.actor===a&&m.cluster===c&&m.state==='active');
const canRead=(db,a,c)=>manages(db,a,c)||!!member(db,a,c);
const version=(r,v)=>{if(!Number.isSafeInteger(v)||r.version!==v)fail('stale')};
const change=(r,delta)=>Object.assign(r,delta,{version:r.version+1});
const appFor=(db,a,c)=>Object.values(db.applications).find(r=>r.actor===a&&r.cluster===c&&!['withdrawn','rejected'].includes(r.state));
const memberFor=(db,a,c)=>Object.values(db.members).find(r=>r.actor===a&&r.cluster===c);
function run(actor,request){
validActor(actor);if(ACTORS[actor]==='visitor')fail('denied');if(!request||typeof request!=='object')fail('invalid');
const key=actor+'|'+id(request.requestId);const sig=JSON.stringify(request);
if(sig.length>5000000)fail('quota');
if(Object.hasOwn(rows.requests,key)){const old=rows.requests[key];if(old.sig!==sig)fail('replay');return clone(old.receipt)}
if(Object.keys(rows.requests).length>=300)fail('quota');
const db=clone(rows), p=request.payload||{},op=request.op;let r;
const cluster=()=>activeCluster(db,p.cluster);
const manager=c=>{if(!manages(db,actor,c))fail('denied')};
const ownedApp=()=>{let x=get('applications',p.id,db);if(x.actor!==actor)fail('denied');version(x,p.version);return x};
const reviewApp=()=>{let x=get('applications',p.id,db);manager(x.cluster);if(x.actor===actor)fail('denied');activeCluster(db,x.cluster);version(x,p.version);return x};
const task=()=>{let x=get('tasks',p.id,db);activeCluster(db,x.cluster);version(x,p.version);return x};
const teamResource=(kind)=>{let x=get(kind,p.id,db);activeCluster(db,x.cluster);manager(x.cluster);version(x,p.version);return x};
switch(op){
case 'cluster.create':{
if(!coordinator(actor)||ACTORS[p.lead]!=='lead')fail('denied');
if(Object.keys(db.clusters).length>=12)fail('quota');
r={id:next('cluster'),title:text(p.title,100),area:ordinary(p.area),lead:p.lead,state:'active',version:1};db.clusters[r.id]=r;break}
case 'cluster.archive':{
if(!coordinator(actor))fail('denied');r=get('clusters',p.id,db);version(r,p.version);
if(r.state!=='active'||Object.values(db.members).some(m=>m.cluster===r.id&&m.state!=='revoked')||Object.values(db.applications).some(a=>a.cluster===r.id&&['draft','submitted','returned','approved'].includes(a.state))||Object.values(db.tasks).some(t=>t.cluster===r.id&&!['done','cancelled'].includes(t.state)))fail('transition');
change(r,{state:'archived'});break}
case 'application.create':{
if(ACTORS[actor]!=='applicant')fail('denied');cluster();if(appFor(db,actor,p.cluster)||memberFor(db,actor,p.cluster)?.state==='revoked')fail('duplicate');
if(Object.keys(db.applications).length>=40)fail('quota');
r={id:next('app'),actor,cluster:p.cluster,state:'draft',version:1,alias:text(p.alias,60),language:lang(p.language),skills:text(p.skills,500),availability:text(p.availability,180),consent:p.consent===true,reviewNote:''};db.applications[r.id]=r;break}
case 'application.save':r=ownedApp();if(!['draft','returned'].includes(r.state))fail('transition');change(r,{alias:text(p.alias,60),language:lang(p.language),skills:text(p.skills,500),availability:text(p.availability,180),consent:p.consent===true});break;
case 'application.submit':r=ownedApp();activeCluster(db,r.cluster);if(!['draft','returned'].includes(r.state)||!r.consent)fail('transition');change(r,{state:'submitted',reviewNote:''});break;
case 'application.return':case 'application.reject':case 'application.approve':
r=reviewApp();if(r.state!=='submitted')fail('transition');change(r,{state:op.split('.')[1]==='approve'?'approved':op.split('.')[1]==='return'?'returned':'rejected',reviewNote:text(p.note,500)});
if(op==='application.approve'){if(memberFor(db,r.actor,r.cluster))fail('duplicate');const m={id:next('member'),actor:r.actor,cluster:r.cluster,application:r.id,state:'orientation',version:1};db.members[m.id]=m}break;
case 'member.activate':case 'member.revoke':{
r=get('members',p.id,db);activeCluster(db,r.cluster);manager(r.cluster);version(r,p.version);
if(op==='member.activate'){if(r.state!=='orientation'||p.orientation!==true)fail('transition');change(r,{state:'active'})}
else {if(r.state==='revoked')fail('transition');change(r,{state:'revoked'});let app=get('applications',r.application,db);change(app,{state:'withdrawn'});cancelTasks(db,r.actor,r.cluster)}break}
case 'application.withdraw':{
r=ownedApp();if(['withdrawn','rejected'].includes(r.state))fail('transition');change(r,{state:'withdrawn'});const m=memberFor(db,actor,r.cluster);if(m&&m.state!=='revoked')change(m,{state:'revoked'});cancelTasks(db,actor,r.cluster);break}
case 'task.create':{
cluster();manager(p.cluster);if(!member(db,p.assignee,p.cluster))fail('denied');
if(Object.keys(db.tasks).length>=80)fail('quota');
r={id:next('task'),cluster:p.cluster,assignee:p.assignee,title:text(p.title,120),description:text(p.description,800),area:ordinary(p.area),state:'assigned',feedback:'',version:1};db.tasks[r.id]=r;break}
case 'task.start':case 'task.finish':{
r=task();if(r.assignee!==actor||!member(db,actor,r.cluster))fail('denied');if((op==='task.start'&&r.state!=='assigned')||(op==='task.finish'&&r.state!=='in_progress'))fail('transition');change(r,op==='task.start'?{state:'in_progress'}:{state:'review',feedback:text(p.note,500)});break}
case 'task.accept':case 'task.return':case 'task.cancel':{
r=task();manager(r.cluster);if(op==='task.cancel'){if(['done','cancelled'].includes(r.state))fail('transition');change(r,{state:'cancelled'})}else{if(r.state!=='review'||!member(db,r.assignee,r.cluster))fail('transition');change(r,{state:op==='task.accept'?'done':'in_progress',reviewNote:text(p.note,500)})}break}
case 'notice.create':{
cluster();manager(p.cluster);if(Object.keys(db.notices).length>=40)fail('quota');r={id:next('notice'),cluster:p.cluster,title:text(p.title,120),body:text(p.body,1000),language:lang(p.language),state:'draft',version:1};db.notices[r.id]=r;break}
case 'notice.publish':case 'notice.withdraw':{
r=teamResource('notices');if((op==='notice.publish'&&r.state!=='draft')||(op==='notice.withdraw'&&r.state!=='published'))fail('transition');change(r,{state:op==='notice.publish'?'published':'withdrawn'});break}
case 'doc.create':{
cluster();manager(p.cluster);if(Object.keys(db.docs).length>=10)fail('quota');
if(!Array.isArray(p.bytes)||p.bytes.length<8||p.bytes.length>524288||p.bytes.some(v=>!Number.isInteger(v)||v<0||v>255)||p.bytes.slice(0,5).join(',')!=='37,80,68,70,45')fail('invalid_file');
if(Object.values(db.docs).reduce((n,d)=>n+d.bytes.length,0)+p.bytes.length>2097152)fail('quota');
r={id:next('doc'),cluster:p.cluster,title:text(p.title,120),language:lang(p.language),state:'draft',bytes:p.bytes.slice(),version:1};db.docs[r.id]=r;break}
case 'doc.publish':case 'doc.withdraw':{
r=teamResource('docs');if((op==='doc.publish'&&r.state!=='draft')||(op==='doc.withdraw'&&r.state!=='published'))fail('transition');change(r,{state:op==='doc.publish'?'published':'withdrawn'});break}
default:fail('invalid');
}
db.events.push({id:next('event'),actor,op,record:r.id,cluster:r.cluster||r.id,version:r.version});
const receipt={id:r.id,version:r.version,state:r.state,op};db.requests[key]={sig,receipt};rows=db;return clone(receipt)
}
function cancelTasks(db,a,c){for(const t of Object.values(db.tasks))if(t.cluster===c&&t.assignee===a&&!['done','cancelled'].includes(t.state))change(t,{state:'cancelled'})}
function view(actor){
validActor(actor);const admin=coordinator(actor);
const clusters=Object.values(rows.clusters).filter(c=>c.state==='active'||admin).map(c=>({id:c.id,title:c.title,area:c.area,state:c.state,version:c.version,...(manages(rows,actor,c.id)?{lead:c.lead}:{})}));
if(actor==='visitor')return {clusters:[],applications:[],members:[],tasks:[],notices:[],docs:[],events:[]};
const apps=Object.values(rows.applications).filter(a=>a.actor===actor||(a.state!=='draft'&&manages(rows,actor,a.cluster)));
const members=Object.values(rows.members).filter(m=>m.actor===actor||manages(rows,actor,m.cluster));
const tasks=Object.values(rows.tasks).filter(t=>manages(rows,actor,t.cluster)||(t.assignee===actor&&!!member(rows,actor,t.cluster)));
const notices=Object.values(rows.notices).filter(n=>manages(rows,actor,n.cluster)||(n.state==='published'&&!!member(rows,actor,n.cluster)));
const docs=Object.values(rows.docs).filter(d=>manages(rows,actor,d.cluster)||(d.state==='published'&&!!member(rows,actor,d.cluster))).map(({bytes,...d})=>({...d,size:bytes.length}));
const events=rows.events.filter(e=>e.actor===actor||(manages(rows,actor,e.cluster)&&!(e.op.startsWith('application.')&&rows.applications[e.record]?.state==='draft')));
return clone({clusters,applications:apps,members,tasks,notices,docs,events});
}
function download(actor,docId){validActor(actor);const d=get('docs',docId);if(!manages(rows,actor,d.cluster)&&!(d.state==='published'&&member(rows,actor,d.cluster)))fail('denied');return Uint8Array.from(d.bytes)}
return Object.freeze({run,view,download});
}
return Object.freeze({create,LANG:Object.freeze(LANG),AREAS:Object.freeze(AREAS),ACTORS});
});
