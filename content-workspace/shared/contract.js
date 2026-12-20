/* Shared P36-P38 editorial contract. Browser-local synthetic model; never an Auth boundary. */
(function(root){const reg=typeof module==='object'?require('./registry.js'):root.EchoesRegistry;const api=factory(reg);if(typeof module==='object')module.exports=api;else root.EchoesShared=api})(globalThis);
function factory(reg){
'use strict';
const langs=Object.freeze(['tr','en','de','fr','es','pt','ru','zh','ar']);
const types=Object.freeze({'image/png':{max:524288,ext:'png'},'image/jpeg':{max:524288,ext:'jpg'},'image/webp':{max:524288,ext:'webp'},'application/pdf':{max:524288,ext:'pdf'},'text/plain':{max:131072,ext:'txt'},'audio/mpeg':{max:1048576,ext:'mp3'},'video/mp4':{max:1048576,ext:'mp4'},'text/vtt':{max:131072,ext:'vtt'}});
const initial={a:{role:'editor',scopes:['P10','P16','P17','P19','P21','P23','P24','P25','P31','P35','P11','P12'],active:true},b:{role:'editor',scopes:['P16','P23'],active:true},r:{role:'publisher',scopes:reg.channels.slice(),active:true},g:{role:'identity_admin',scopes:[],active:true},u:{role:'member',scopes:[],active:true},v:{role:'visitor',scopes:[],active:true}};
const check=(x,msg='invalid')=>{if(!x)throw Error(msg)},clone=x=>JSON.parse(JSON.stringify(x)),isText=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(x),text=(x,n)=>{check(isText(x,n));return x.trim()};
const exact=(p,keys)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===keys.length&&keys.every(k=>Object.hasOwn(p,k));
const channel=c=>{const x=reg.get(c);check(x&&reg.channels.includes(c),'channel_denied');return x};
const language=x=>{check(langs.includes(x));return x};
const image=m=>m.startsWith('image/');
function inspect(m,b){
 check(Object.hasOwn(types,m)&&Array.isArray(b)&&b.length>=4&&b.length<=types[m].max&&b.every(n=>Number.isInteger(n)&&n>=0&&n<=255),'file');
 const starts=(...p)=>p.every((n,i)=>b[i]===n),ascii=(s,o=0)=>[...s].every((x,i)=>b[o+i]===x.charCodeAt(0));
 let valid=false;switch(m){case'image/png':valid=starts(137,80,78,71,13,10,26,10);break;case'image/jpeg':valid=starts(255,216,255);break;case'image/webp':valid=ascii('RIFF')&&ascii('WEBP',8);break;case'application/pdf':valid=ascii('%PDF-');break;case'audio/mpeg':valid=ascii('ID3')||(b[0]===255&&(b[1]&224)===224);break;case'video/mp4':valid=ascii('ftyp',4);break;case'text/vtt':valid=ascii('WEBVTT');break;case'text/plain':try{new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(b));valid=!b.includes(0)}catch{}break}
 check(valid,'file');return b.length;
}
const ops=Object.freeze({
 'category.create':['channel','label','language'],'category.archive':['id','version'],
 'media.add':['channel','title','mime','bytes','rights'],'media.withdraw':['id','version'],
 'content.create':['channel','category','language','title','body','assets','rights'],'content.save':['id','version','category','language','title','body','assets','rights'],
 'content.submit':['id','version'],'content.return':['id','version','note'],'content.approve':['id','version','note'],'content.reject':['id','version','note'],'content.publish':['id','version'],'content.withdraw':['id','version'],'content.archive':['id','version'],'content.revise':['id','version'],
 'profile.save':['alias','language','avatar'],'profile.avatar':['mime','bytes'],'role.request':['channel','reason'],'role.decide':['id','version','accept','note'],'role.revoke':['actor','channel'],'identity.disable':['actor']
});
function init(){
 let roles=clone(initial),cats={},media={},items={},profiles={},requests={},audit=[],replays=new Map(),seq=0;
 const uid=p=>p+(++seq),event=(actor,op,id,owner,c)=>audit.push({actor,op,id,owner,channel:c||null,seq:++seq});
 const who=a=>{check(Object.hasOwn(roles,a)&&roles[a].active&&roles[a].role!=='visitor','denied');return roles[a]};
 const scope=(a,c,r)=>{const x=who(a);check(x.role===r&&x.scopes.includes(c),'denied')};
 const manager=(a,c)=>roles[a]?.active&&roles[a].role==='publisher'&&roles[a].scopes.includes(c);
 const version=(r,d)=>{check(r&&Number.isInteger(d.version)&&d.version===r.version,'conflict');return r};
 const owner=(a,r)=>{check(r&&r.owner===a,'denied');scope(a,r.channel,'editor');return r};
 const assetMeta=m=>({id:m.id,channel:m.channel,title:m.title,mime:m.mime,size:m.size,state:m.state,version:m.version,owner:m.owner});
 const liveProjection=x=>({id:x.id,channel:x.channel,category:x.category,language:x.language,title:x.title,body:x.body,version:x.version,assets:x.assets.map(id=>{const m=media[id];return {title:m.title,mime:m.mime,size:m.size}})});
 const mutable=r=>check(['draft','returned'].includes(r.state),'state');
 function quota(n){check(Object.values(media).filter(m=>m.state!=='withdrawn').reduce((s,m)=>s+m.size,0)+Object.values(profiles).reduce((s,p)=>s+(p.avatar?.size||0),0)+n<=4194304,'quota')}
 function validContent(a,channelId,d){
  channel(channelId);scope(a,channelId,'editor');const cat=cats[d.category];check(cat&&cat.channel===channelId&&cat.state==='active'&&cat.language===d.language,'category');
  check(d.rights===true,'rights');check(Array.isArray(d.assets)&&d.assets.length<=6&&new Set(d.assets).size===d.assets.length&&d.assets.every(id=>media[id]?.owner===a&&media[id].channel===channelId&&media[id].state==='ready'),'asset');
  return {category:d.category,language:language(d.language),title:text(d.title,120),body:text(d.body,1800),assets:d.assets.slice(),rights:true};
 }
 function apply(a,op,d){
  const r=who(a);
  if(op==='category.create'){channel(d.channel);scope(a,d.channel,'publisher');check(Object.values(cats).length<60,'quota');const label=text(d.label,70),l=language(d.language);check(!Object.values(cats).some(c=>c.channel===d.channel&&c.language===l&&c.state==='active'&&c.label.toLowerCase()===label.toLowerCase()),'duplicate');const id=uid('K');cats[id]={id,channel:d.channel,label,language:l,state:'active',version:1};return event(a,op,id,null,d.channel)}
  if(op==='category.archive'){const c=version(cats[d.id],d);scope(a,c.channel,'publisher');check(c.state==='active'&&!Object.values(items).some(x=>(x.category===c.id||x.submitted?.category===c.id||x.published?.category===c.id)&&x.state!=='archived'),'in_use');c.state='archived';c.version++;return event(a,op,c.id,null,c.channel)}
  if(op==='media.add'){channel(d.channel);scope(a,d.channel,'editor');check(d.rights===true,'rights');const name=text(d.title,120),size=inspect(d.mime,d.bytes);quota(size);check(Object.values(media).length<40,'quota');const id=uid('M');media[id]={id,owner:a,channel:d.channel,title:name,mime:d.mime,bytes:d.bytes.slice(),size,state:'ready',version:1};return event(a,op,id,a,d.channel)}
  if(op==='media.withdraw'){const m=owner(a,version(media[d.id],d));check(m.state==='ready'&&!Object.values(items).some(x=>x.state!=='archived'&&(x.assets.includes(m.id)||x.submitted?.assets.includes(m.id)||x.published?.assets.includes(m.id))),'in_use');m.state='withdrawn';m.bytes=[];m.version++;return event(a,op,m.id,a,m.channel)}
  if(op==='content.create'){check(Object.values(items).length<60,'quota');const f=validContent(a,d.channel,d),id=uid('C');items[id]={id,owner:a,channel:d.channel,state:'draft',version:1, ...f,reviewNote:'',submitted:null,published:null,history:[]};return event(a,op,id,a,d.channel)}
  if(op.startsWith('content.')){
   const x=items[d.id];
   if(op==='content.withdraw'&&x?.published)check(d.version===x.published.version,'conflict');else version(x,d);
   if(['content.return','content.approve','content.reject','content.publish','content.withdraw'].includes(op)){
    scope(a,x.channel,'publisher');check(a!==x.owner&&x.submitted,'denied');
    if(op==='content.return'||op==='content.approve'||op==='content.reject'){check(x.state==='submitted','state');x.reviewNote=text(d.note,300);x.state=op.split('.')[1]==='approve'?'approved':op.split('.')[1]==='return'?'returned':'rejected';}
    else if(op==='content.publish'){check(x.state==='approved'&&cats[x.category]?.state==='active'&&x.assets.every(id=>media[id]?.state==='ready'&&roles[media[id].owner].active),'state');const mode=channel(x.channel).mode;check(mode==='public'||mode==='handoff'||mode==='restricted','channel_denied');x.state=mode==='public'?'published':'ready';x.published=mode==='public'?liveProjection({...x,version:x.version+1}):null;}
    else {check(x.published||['published','ready','approved'].includes(x.state),'state');x.published=null;x.state='withdrawn';}
   }else{
    owner(a,x);
    if(op==='content.save'){mutable(x);Object.assign(x,validContent(a,x.channel,d));}
    else if(op==='content.submit'){mutable(x);validContent(a,x.channel,x);x.submitted=clone({category:x.category,language:x.language,title:x.title,body:x.body,assets:x.assets,version:x.version+1});x.state='submitted';x.reviewNote='';}
    else if(op==='content.revise'){check(['published','ready','rejected','withdrawn'].includes(x.state),'state');x.state='draft';x.reviewNote='';}
    else if(op==='content.archive'){check(!x.published&&['draft','returned','rejected','withdrawn','ready'].includes(x.state),'state');x.state='archived';}
    else throw Error('invalid');
   }
   x.version++;x.history.push({version:x.version,state:x.state,op,actor:a});return event(a,op,x.id,x.owner,x.channel);
  }
  if(op==='profile.avatar'){check(r.role!=='identity_admin'&&image(d.mime),'denied');const size=inspect(d.mime,d.bytes);check(size<=262144,'quota');quota(Math.max(0,size-(profiles[a]?.avatar?.size||0)));const p=profiles[a]||{owner:a,alias:'',language:'tr',avatar:null,version:0};p.avatar={id:uid('A'),mime:d.mime,size,bytes:d.bytes.slice()};p.version++;profiles[a]=p;return event(a,op,p.avatar.id,a,null)}
  if(op==='profile.save'){check(r.role!=='identity_admin','denied');const p=profiles[a]||{owner:a,alias:'',language:'tr',avatar:null,version:0};check(d.avatar===null||d.avatar===p.avatar?.id,'denied');const alias=text(d.alias,60),l=language(d.language);Object.assign(p,{alias,language:l,avatar:d.avatar===null?null:p.avatar,version:p.version+1});profiles[a]=p;return event(a,op,a,a,null)}
  if(op==='role.request'){channel(d.channel);check(['member','editor'].includes(r.role)&&!r.scopes.includes(d.channel)&&!Object.values(requests).some(x=>x.owner===a&&x.channel===d.channel&&x.state==='pending'),'denied');check(Object.values(requests).length<30,'quota');const id=uid('R');requests[id]={id,owner:a,channel:d.channel,reason:text(d.reason,300),state:'pending',version:1,note:''};return event(a,op,id,a,d.channel)}
  if(op==='role.decide'){check(r.role==='identity_admin','denied');const q=version(requests[d.id],d),target=roles[q.owner];check(q.owner!==a&&target?.active&&['member','editor'].includes(target.role)&&q.state==='pending'&&typeof d.accept==='boolean','denied');q.note=text(d.note,300);q.state=d.accept?'approved':'rejected';q.version++;if(d.accept){target.role='editor';target.scopes=[...new Set([...target.scopes,q.channel])]}return event(a,op,q.id,q.owner,q.channel)}
  if(op==='role.revoke'){check(r.role==='identity_admin'&&Object.hasOwn(roles,d.actor)&&d.actor!==a,'denied');const x=roles[d.actor];check(x.role==='editor'&&x.scopes.includes(d.channel),'denied');x.scopes=x.scopes.filter(c=>c!==d.channel);for(const i of Object.values(items))if(i.owner===d.actor&&i.channel===d.channel&&i.state!=='archived'){i.published=null;i.state='withdrawn';i.version++;}return event(a,op,d.actor,d.actor,d.channel)}
  if(op==='identity.disable'){check(r.role==='identity_admin'&&Object.hasOwn(roles,d.actor)&&d.actor!==a&&roles[d.actor].role!=='visitor','denied');roles[d.actor].active=false;for(const x of Object.values(items))if(x.owner===d.actor&&x.state!=='archived'){x.published=null;x.state='withdrawn';x.version++;}return event(a,op,d.actor,d.actor,null)}
  throw Error('invalid');
 }
 function read(c,l){check(channel(c).mode==='public','channel_denied');language(l);return clone(Object.values(items).filter(x=>x.channel===c&&x.published?.language===l&&roles[x.owner]?.active&&roles[x.owner]?.scopes.includes(c)).map(x=>x.published))}
 function view(a){
  check(Object.hasOwn(roles,a),'denied');const r=roles[a];if(!r.active||r.role==='visitor')return {role:'visitor',scopes:[],categories:[],media:[],items:[],profile:null,requests:[],roles:[],audit:[]};
  const ed=x=>x.owner===a&&r.role==='editor'&&r.scopes.includes(x.channel);
  const rev=x=>manager(a,x.channel)&&!!x.submitted;
  const ownItems=Object.values(items).filter(x=>ed(x)||rev(x)).map(x=>ed(x)?clone(x):({id:x.id,owner:x.owner,channel:x.channel,state:x.state,version:x.submitted?.version===x.version?x.version:x.state==='draft'||x.state==='returned'?x.submitted.version:x.version,reviewNote:x.reviewNote,...clone(x.submitted),state:x.state,version:x.state==='draft'||x.state==='returned'?x.submitted.version:x.version,history:x.history.filter(h=>!['content.save','content.revise'].includes(h.op)),published:!!x.published,publishedVersion:x.published?.version||null}));
  // Reviewer sees only submitted metadata, not the current mutable draft or bytes.
  const visibleMedia=new Set(ownItems.filter(x=>manager(a,x.channel)).flatMap(x=>x.assets||[]));
  const p=profiles[a];return clone({role:r.role,scopes:r.scopes,categories:Object.values(cats).filter(c=>r.scopes.includes(c.channel)),media:Object.values(media).filter(m=>ed(m)||visibleMedia.has(m.id)).map(assetMeta),items:ownItems,profile:p?{owner:p.owner,alias:p.alias,language:p.language,version:p.version,avatar:p.avatar?{id:p.avatar.id,size:p.avatar.size,mime:p.avatar.mime}:null}:null,requests:Object.values(requests).filter(q=>q.owner===a||r.role==='identity_admin'),roles:r.role==='identity_admin'?Object.entries(roles).filter(([id,x])=>id!=='v'&&id!==a).map(([actor,x])=>({actor,...x})):[],audit:audit.filter(e=>e.actor===a||e.owner===a||r.role==='identity_admin'&&e.op.startsWith('role.')||manager(a,e.channel)&&['content.submit','content.return','content.approve','content.reject','content.publish','content.withdraw'].includes(e.op))})
 }
 function command(a,op,d,key){who(a);check(Object.hasOwn(ops,op)&&exact(d,ops[op])&&typeof key==='string'&&key.length>0&&key.length<=100,'invalid');const token=a+':'+key,s=JSON.stringify([op,d]);if(replays.has(token)){check(replays.get(token)===s,'replay');return view(a)}check(replays.size<300,'quota');apply(a,op,d);replays.set(token,s);return view(a)}
 function preview(a,id){const m=media[id];owner(a,m);check(m.state==='ready','denied');return {mime:m.mime,bytes:m.bytes.slice()}}
 return Object.freeze({command,view,read,preview})
}
return Object.freeze({init,langs,types,inspect,ops,actors:Object.freeze(Object.keys(initial))});
}
