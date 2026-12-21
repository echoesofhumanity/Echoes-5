(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.Citizenship=api})(globalThis,function(){
'use strict';
const actors=Object.freeze({a:'applicant',b:'applicant',r:'reviewer',s:'reviewer',v:'visitor'});
const languages=Object.freeze(['tr','en','de','fr','es','pt','ru','zh','ar']);
const interests=Object.freeze(['culture','education','media','community']);
const clone=x=>JSON.parse(JSON.stringify(x));
function req(ok,code){if(!ok)throw Error(code)}
function str(x,max){req(typeof x==='string'&&x.trim().length>0&&x.length<=max,'invalid');return x.trim()}
function lang(x){req(languages.includes(x),'invalid');return x}
function init(){
 let apps={},snapshots={},profiles={},notices={},audit=[],seq=0,cache=new Map(), counter=0;
 const role=(who,r)=>req(actors[who]===r,'denied'), review=who=>role(who,'reviewer');
 const active=who=>profiles[who]?.status==='active';
 const event=(who,action,subject)=>audit.push({n:++seq,who,action,subject});
 const version=(obj,d)=>req(obj&&obj.version===d.version,'conflict');
 const owner=(who)=>{role(who,'applicant');return apps[who]};
 const open=(a)=>req(a&&['draft','returned'].includes(a.status),'state');
 const profile=(who)=>{role(who,'applicant');req(active(who),'denied');return profiles[who]};
 const bump=x=>++x.version;
 const projection=a=>{const c=clone(a);c.files=c.files.map(({id,name,size})=>({id,name,size}));return c};
 function apply(who,action,d){
 switch(action){
 case 'start':{
 role(who,'applicant');req(!apps[who],'state');apps[who]={id:'C'+(++counter),owner:who,status:'draft',alias:'',language:'tr',reason:'',files:[],version:1};return event(who,action,who)}
 case 'save':{let a=owner(who);open(a);version(a,d);const alias=str(d.alias,60),language=lang(d.language),reason=str(d.reason,400);Object.assign(a,{alias,language,reason});bump(a);return event(who,action,who)}
 case 'attach':{let a=owner(who);open(a);version(a,d);req(d.purpose==='profile-support','invalid');const name=str(d.name,100);req(/\.pdf$/i.test(name)&&d.mime==='application/pdf'&&Array.isArray(d.bytes)&&d.bytes.length>=5&&d.bytes.length<=524288&&d.bytes.every(x=>Number.isInteger(x)&&x>=0&&x<=255)&&d.bytes.slice(0,5).join(',')==='37,80,68,70,45','file');req(a.files.length<4&&a.files.reduce((n,f)=>n+f.size,0)+d.bytes.length<=2097152,'quota');a.files.push({id:'F'+(++counter),name,size:d.bytes.length,bytes:d.bytes.slice()});bump(a);return event(who,action,who)}
 case 'remove':{let a=owner(who);open(a);version(a,d);req(a.files.some(f=>f.id===d.id),'invalid');a.files=a.files.filter(f=>f.id!==d.id);bump(a);return event(who,action,who)}
 case 'submit':{let a=owner(who);open(a);version(a,d);req(a.alias&&a.reason&&d.consent===true,'consent');a.status='submitted';a.submitted=true;bump(a);snapshots[who]=clone(a);return event(who,action,who)}
 case 'withdraw':{let a=owner(who);version(a,d);req(['draft','returned','submitted','approved'].includes(a.status),'state');a.status='withdrawn';bump(a);if(snapshots[who]){snapshots[who].status='withdrawn';snapshots[who].version=a.version}if(profiles[who]){profiles[who].status='withdrawn';profiles[who].directory=false;bump(profiles[who])}return event(who,action,who)}
 case 'decide':{review(who);const a=apps[d.owner];version(a,d);req(a.status==='submitted'&&['approved','returned','rejected'].includes(d.result),'state');const note=str(d.note,300);a.status=d.result;a.note=note;bump(a);snapshots[d.owner]=clone(a);if(d.result==='approved')profiles[d.owner]={alias:a.alias,language:a.language,interests:[],directory:false,status:'active',version:1};return event(who,action,d.owner)}
 case 'editProfile':{const p=profile(who);version(p,d);const alias=str(d.alias,60),language=lang(d.language);req(Array.isArray(d.interests)&&d.interests.every(x=>interests.includes(x)),'invalid');Object.assign(p,{alias,language,interests:[...new Set(d.interests)]});bump(p);return event(who,action,who)}
 case 'directory':{const p=profile(who);version(p,d);req(typeof d.visible==='boolean','invalid');p.directory=d.visible;bump(p);return event(who,action,who)}
 case 'memberState':{review(who);const p=profiles[d.owner];version(p,d);req((p.status==='active'&&d.status==='suspended')||(p.status==='suspended'&&d.status==='active'),'state');p.reviewNote=str(d.note,300);p.status=d.status;p.directory=false;bump(p);return event(who,action,d.owner)}
 case 'noticeDraft':{review(who);const id='N'+(++counter);notices[id]={id,author:who,language:lang(d.language),title:str(d.title,90),body:str(d.body,1000),status:'draft',version:1};return event(who,action,id)}
 case 'noticeState':{review(who);const n=notices[d.id];version(n,d);req(n.author===who&&((n.status==='draft'&&d.status==='published')||(n.status==='published'&&d.status==='withdrawn')),'denied');n.status=d.status;bump(n);return event(who,action,n.id)}
 default:throw Error('invalid');
 }}
 function command(who,action,d={},key){req(Object.hasOwn(actors,who),'denied');req(typeof key==='string'&&key.length>0&&key.length<=100,'invalid');const token=who+':'+key,signature=JSON.stringify([action,d]);if(cache.has(token)){req(cache.get(token)===signature,'replay');return view(who)}apply(who,action,d);cache.set(token,signature);return view(who)}
 function view(who){
 req(Object.hasOwn(actors,who),'denied');const admin=actors[who]==='reviewer',member=active(who);
 const own=actors[who]==='applicant'&&apps[who]?projection(apps[who]):null;
 return clone({role:actors[who],application:own,profile:profiles[who]||null,queue:admin?Object.values(snapshots).map(projection):[],members:admin?Object.entries(profiles).map(([owner,p])=>({owner,alias:p.alias,status:p.status,version:p.version,reviewNote:p.reviewNote||''})):[],directory:member?Object.entries(profiles).filter(([id,p])=>id!==who&&p.status==='active'&&p.directory).map(([,p])=>({alias:p.alias,language:p.language})):[],notices:admin?Object.values(notices):member?Object.values(notices).filter(n=>n.status==='published').map(({title,body,language})=>({title,body,language})):[],audit:audit.filter(e=>admin?(apps[e.subject]?.submitted||profiles[e.subject]||notices[e.subject])&&!['start','save','attach','remove'].includes(e.action):e.subject===who)});
 }
 function download(who,ownerId,id){req(Object.hasOwn(actors,who),'denied');const a=who===ownerId?apps[ownerId]:snapshots[ownerId];req(a&&(who===ownerId||(actors[who]==='reviewer'&&a.submitted&&['submitted','approved','rejected','withdrawn'].includes(a.status))),'denied');const f=a.files.find(f=>f.id===id);req(f,'invalid');return clone(f)}
 return Object.freeze({command,view,download});
 }
 return Object.freeze({init,actors,languages,interests});
});
