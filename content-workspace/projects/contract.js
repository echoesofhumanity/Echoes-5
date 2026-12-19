/* P04 synthetic project contract; no network or persistence. */
(function(root){'use strict';
const languages=Object.freeze(['en','tr','ru','de','es','fr','pt','zh','ar']);
const phases=Object.freeze(['listen','connect','design','act','measure','completed','archived']);
const categories=Object.freeze(['protection','recovery','education','community','hope','creation']);
const kinds=Object.freeze({cover:['image/png','image/jpeg','image/webp'],document:['application/pdf'],video:['video/mp4']});
const limit=10*1024*1024, totalLimit=30*1024*1024;
const uid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const assert=(c,m)=>{if(!c)throw Error(m);};
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const str=(v,max,required=false)=>typeof v==='string'&&[...v].length<=max&&(!required||v.trim().length>0)&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v);
const clone=v=>JSON.parse(JSON.stringify(v));
function validateContent(v){
 assert(exact(v,['category','phase','translations','attachments']),'invalid_content');
 assert(categories.includes(v.category)&&phases.includes(v.phase),'invalid_phase');
 assert(v.translations&&typeof v.translations==='object'&&!Array.isArray(v.translations),'invalid_translation');
 const keys=Object.keys(v.translations);assert(keys.length>=1&&keys.length<=9&&keys.every(k=>languages.includes(k)),'invalid_translation');
 for(const k of keys){const t=v.translations[k];assert(exact(t,['title','summary','team','result'])&&str(t.title,160,true)&&str(t.summary,3000,true)&&Array.isArray(t.team)&&t.team.length<=12&&t.team.every(x=>str(x,120,true))&&new Set(t.team).size===t.team.length&&str(t.result,3000,['completed','archived'].includes(v.phase)),'invalid_translation');}
 assert(Array.isArray(v.attachments)&&v.attachments.length<=7,'invalid_attachment');let bytes=0;const seen=new Set(),count={cover:0,document:0,video:0};
 for(const f of v.attachments){assert(exact(f,['id','kind','name','mime','bytes'])&&uid.test(f.id)&&!seen.has(f.id)&&Object.hasOwn(kinds,f.kind)&&kinds[f.kind].includes(f.mime)&&str(f.name,180,true)&&!/[\\/]/.test(f.name)&&Number.isSafeInteger(f.bytes)&&f.bytes>0&&f.bytes<=limit,'invalid_attachment');seen.add(f.id);bytes+=f.bytes;count[f.kind]++;}
 assert(count.cover<=1&&count.document<=4&&count.video<=2&&bytes<=totalLimit,'invalid_attachment');
 return clone(v);
}
async function inspectFile(file,kind,id){
 assert(file&&Object.hasOwn(kinds,kind)&&kinds[kind].includes(file.type)&&file.size>0&&file.size<=limit,'invalid_file');
 const b=new Uint8Array(await file.slice(0,16).arrayBuffer());const ascii=(start,end)=>String.fromCharCode(...b.slice(start,end));
 const ok=file.type==='image/png'?b.length>=8&&[137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x):file.type==='image/jpeg'?b[0]===255&&b[1]===216&&b[2]===255:file.type==='image/webp'?ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP':file.type==='application/pdf'?ascii(0,5)==='%PDF-':file.type==='video/mp4'?ascii(4,8)==='ftyp'&&b.length>=12:false;
 assert(ok,'invalid_file');return {id,kind,name:file.name,mime:file.type,bytes:file.size};
}
function publicRecord(v,language){
 assert(languages.includes(language)&&exact(v,['project_id','revision','state','category','phase','language','title','summary','team','result'])&&uid.test(v.project_id)&&Number.isSafeInteger(v.revision)&&v.revision>=1&&v.state==='published'&&v.language===language,'invalid_public');
 const content=validateContent({category:v.category,phase:v.phase,translations:{[language]:{title:v.title,summary:v.summary,team:v.team,result:v.result}},attachments:[]});
 return clone(v);
}
function projection(r,language){const t=r.content.translations[language];return r.state==='published'&&t?publicRecord({project_id:r.projectId,revision:r.revision,state:r.state,category:r.content.category,phase:r.content.phase,language,...t},language):null;}
function createStore({id=()=>crypto.randomUUID()}={}){
 const records=new Map(),events=[],requests=new Map(),files=new Map();
 const actorRole=a=>a==='owner'||a==='otherOwner'?'owner':a==='reviewer'?'reviewer':'none';
 const owned=(a,r)=>actorRole(a)==='owner'&&r.owner===a;
 const admin=(a,r)=>actorRole(a)==='reviewer'&&r.owner!==a;
 const see=(a,r)=>owned(a,r)||admin(a,r);
 const result=(r)=>clone(r);
 const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
 function registerFile(actor,projectId,meta,file){
  assert(actorRole(actor)==='owner'&&uid.test(projectId)&&!files.has(meta.id)&&file.size===meta.bytes&&file.type===meta.mime,'denied');
  const p=[...records.values()].find(r=>r.projectId===projectId);
  assert(!p||owned(actor,p),'denied');
  assert([...files.values()].reduce((n,x)=>n+x.meta.bytes,0)+meta.bytes<=60*1024*1024,'file_limit');files.set(meta.id,{actor,projectId,meta:clone(meta),file});
 }
 function ensureFiles(actor,projectId,content){for(const f of content.attachments){const ref=files.get(f.id);assert(ref&&ref.actor===actor&&ref.projectId===projectId&&JSON.stringify(canonical(ref.meta))===JSON.stringify(canonical(f)),'file_owner');}}
 function change(actor,request){
  assert(exact(request,['requestId','action','projectId','id','version','content','note'])&&uid.test(request.requestId)&&uid.test(request.projectId)&&typeof request.action==='string'&&str(request.note,500),'bad_request');
  assert(actorRole(actor)!=='none','denied');const key=actor+':'+request.requestId,fingerprint=JSON.stringify(canonical(request)),prior=requests.get(key);
  if(prior){assert(prior.fingerprint===fingerprint,'changed_replay');return clone(prior.receipt);}
  const {action,projectId}=request;
  const siblings=[...records.values()].filter(x=>x.projectId===projectId),working=siblings.find(x=>['draft','submitted','returned','approved'].includes(x.state));
  let r, before=null;
  if(action==='create'){
   assert(actorRole(actor)==='owner'&&!siblings.length&&request.id===null&&request.version===0,'denied');
   const content=validateContent(request.content);ensureFiles(actor,projectId,content);
   r={id:id(),projectId,owner:actor,revision:1,version:1,state:'draft',content,note:''};
  }else{
   const current=records.get(request.id);assert(current&&current.projectId===projectId&&see(actor,current),'denied');assert(current.version===request.version,'stale');before=clone(current);
   if(action==='revise'){
    assert(owned(actor,current)&&!working&&['published','withdrawn'].includes(current.state)&&siblings.every(x=>x.revision<=current.revision),'denied');assert(request.content===null,'bad_request');
    r={...clone(current),id:id(),revision:current.revision+1,version:1,state:'draft',note:''};
   }else{
    r=clone(current);
    if(action==='save'){assert(owned(actor,r)&&['draft','returned'].includes(r.state),'denied');const content=validateContent(request.content);ensureFiles(actor,projectId,content);r.content=content;r.state='draft';r.note='';}
    else if(action==='submit'){assert(owned(actor,r)&&['draft','returned'].includes(r.state),'denied');assert(request.content===null,'bad_request');ensureFiles(actor,projectId,r.content);r.state='submitted';}
    else if(action==='return'){assert(admin(actor,r)&&['submitted','approved'].includes(r.state)&&request.note.trim(),'denied');assert(request.content===null,'bad_request');r.state='returned';r.note=request.note;}
    else if(action==='approve'){assert(admin(actor,r)&&r.state==='submitted','denied');assert(request.content===null,'bad_request');r.state='approved';}
    else if(action==='publish'){assert(admin(actor,r)&&r.state==='approved','denied');assert(request.content===null,'bad_request');ensureFiles(r.owner,projectId,r.content);const old=siblings.find(x=>x.state==='published');if(old){const next={...clone(old),version:old.version+1,state:'superseded'};records.set(old.id,next);events.push({action:'supersede',actor,projectId,id:old.id,before:old.version,after:next.version});}r.state='published';}
    else if(action==='withdraw'){assert(admin(actor,r)&&r.state==='published','denied');assert(request.content===null,'bad_request');r.state='withdrawn';}
    else throw Error('bad_request');
    r.version++;
   }
  }
  records.set(r.id,r);events.push({action,actor,projectId,id:r.id,before:before?.version??0,after:r.version});
  const receipt=result(r);requests.set(key,{fingerprint,receipt});return clone(receipt);
 }
 return Object.freeze({change,registerFile,list:a=>[...records.values()].filter(r=>see(a,r)).map(result),history:(a,projectId)=>events.filter(e=>e.projectId===projectId&&see(a,records.get(e.id))).map(clone),publicList:lang=>[...records.values()].map(r=>projection(r,lang)).filter(Boolean),publicFiles:(projectId,lang)=>{const r=[...records.values()].find(x=>x.projectId===projectId&&x.state==='published'&&x.content.translations[lang]);return r?r.content.attachments.map(meta=>({meta:clone(meta),file:files.get(meta.id).file})):[];},file:(actor,recordId,fileId)=>{const r=records.get(recordId),f=files.get(fileId);assert(r&&see(actor,r)&&r.content.attachments.some(x=>x.id===fileId)&&f&&f.projectId===r.projectId&&f.actor===r.owner,'denied');return f.file;}});
}
root.EchoesProjects=Object.freeze({languages,phases,categories,kinds,limit,totalLimit,validateContent,inspectFile,publicRecord,projection,createStore});
})(typeof window==='undefined'?globalThis:window);
