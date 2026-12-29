/* P05 isolated server only. No credential persistence, arbitrary URLs or public file delivery. */
(function(root){'use strict';
const origin='https://ymxpbkviadypsvahrqwt.supabase.co',bucket='eoh-stage-volunteers-synthetic',uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,sha=/^[0-9a-f]{64}$/;
const rules={
'cluster.create':['active',['title','area','lead']],'cluster.archive':['archived',[]],
'application.create':['draft',['alias','language','skills','availability','consent']],'application.save':[['draft','returned'],['alias','language','skills','availability','consent']],'application.submit':['submitted',[]],'application.approve':['approved',['note']],'application.reject':['rejected',['note']],'application.return':['returned',['note']],'application.withdraw':['withdrawn',[]],
'member.activate':['active',['orientation']],'member.revoke':['revoked',[]],
'task.create':['assigned',['assignee','title','description','area']],'task.start':['in_progress',[]],'task.finish':['review',['note']],'task.accept':['done',['note']],'task.return':['in_progress',['note']],'task.cancel':['cancelled',[]],
'notice.create':['draft',['title','body','language']],'notice.publish':['published',[]],'notice.withdraw':['withdrawn',[]],
'doc.reserve':['reserved',['title','language','bytes','sha256']],'doc.confirm':['confirmed',['sha256']],'doc.release':['released',[]],'doc.publish':['published',[]],'doc.withdraw':['withdrawn',[]]};
const creates=['cluster.create','application.create','task.create','notice.create','doc.reserve'];
const assert=(condition,key='invalid_response')=>{if(!condition)throw Error(key)};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const isUUID=x=>typeof x==='string'&&uuid.test(x);
const isVersion=x=>Number.isSafeInteger(x)&&x>0;
const str=(x,n,empty=false)=>typeof x==='string'&&x.length<=n&&(empty||x.trim().length>0);
const lang=x=>['en','tr','ru','de','es','fr','pt','zh','ar'].includes(x);
const area=x=>['community','education','media','technology','research','translation'].includes(x);
const isState=(r,states)=>states.includes(r.state);
const list=(v,n,check)=>{assert(Array.isArray(v)&&v.length<=n&&v.every(check)&&new Set(v.map(r=>r.id??r)).size===v.length);return v};
function safeSnapshot(s,me,{scoped=false}={}){
 assert(exact(s,['actor','role','leads','clusters','applications','members','tasks','notices','docs','events'])&&s.actor===me&&['applicant','coordinator','lead'].includes(s.role));
 list(s.leads,100,isUUID);assert(s.role==='coordinator'||s.leads.length===0);
 const rec=r=>isUUID(r.id)&&isVersion(r.version);
 list(s.clusters,132,r=>(!scoped||Object.hasOwn(r,'managed'))&&exact(r,['id','title','area','state','version','created_at',...(Object.hasOwn(r,'lead')?['lead']:[]),...(Object.hasOwn(r,'managed')?['managed','department']:[])])&&rec(r)&&str(r.title,100)&&area(r.area)&&isState(r,['active','archived'])&&Number.isFinite(Date.parse(r.created_at))&&(!Object.hasOwn(r,'lead')||isUUID(r.lead))&&(!Object.hasOwn(r,'managed')||(typeof r.managed==='boolean'&&(r.department===null||/^[a-z_]{1,40}$/.test(r.department))&&(r.department===null?r.managed===(s.role==='coordinator'||r.lead===me&&r.state==='active'):r.managed===(r.lead===me&&r.state==='active')))));
 const manages=c=>{const r=s.clusters.find(x=>x.id===c);return r&&Object.hasOwn(r,'managed')?r.managed:!scoped&&(s.role==='coordinator'||!!(r&&r.lead===me&&r.state==='active'))};
 // Own historic records may refer to archived clusters not in the active-only projection.
 const clusterRef=r=>rec(r)&&isUUID(r.cluster);
 list(s.applications,40,r=>exact(r,['id','actor','cluster','state','alias','language','skills','availability','consent','review_note','version','created_at'])&&clusterRef(r)&&isUUID(r.actor)&&str(r.alias,60)&&lang(r.language)&&str(r.skills,500)&&str(r.availability,180)&&typeof r.consent==='boolean'&&str(r.review_note,500,true)&&Number.isFinite(Date.parse(r.created_at))&&isState(r,['draft','submitted','returned','approved','rejected','withdrawn'])&&(r.actor===me||(r.state!=='draft'&&manages(r.cluster))));
 list(s.members,40,r=>exact(r,['id','actor','cluster','application','state','version'])&&clusterRef(r)&&isUUID(r.actor)&&isUUID(r.application)&&isState(r,['orientation','active','revoked'])&&(r.actor===me||manages(r.cluster)));
 const member=c=>s.clusters.some(r=>r.id===c&&r.state==='active')&&s.members.some(m=>m.cluster===c&&m.actor===me&&m.state==='active');
 list(s.tasks,80,r=>exact(r,['id','cluster','assignee','title','description','area','state','feedback','review_note','version'])&&clusterRef(r)&&isUUID(r.assignee)&&str(r.title,120)&&str(r.description,800)&&area(r.area)&&str(r.feedback,500,true)&&str(r.review_note,500,true)&&isState(r,['assigned','in_progress','review','done','cancelled'])&&(manages(r.cluster)||(member(r.cluster)&&r.assignee===me)));
 list(s.notices,40,r=>exact(r,['id','cluster','title','body','language','state','version'])&&clusterRef(r)&&str(r.title,120)&&str(r.body,1000)&&lang(r.language)&&isState(r,['draft','published','withdrawn'])&&(manages(r.cluster)||(member(r.cluster)&&r.state==='published')));
 list(s.docs,10,r=>{const base=['id','cluster','title','language','bytes','state','version'];const manager=manages(r.cluster);return exact(r,manager?[...base,'uploader','path','sha256','expires_at']:base)&&clusterRef(r)&&str(r.title,120)&&lang(r.language)&&Number.isSafeInteger(r.bytes)&&r.bytes>=8&&r.bytes<=524288&&isState(r,['reserved','confirmed','published','withdrawn','released'])&&(manager?isUUID(r.uploader)&&r.path===r.uploader+'/'+r.cluster+'/'+r.id+'.pdf'&&sha.test(r.sha256)&&Number.isFinite(Date.parse(r.expires_at)):member(r.cluster)&&r.state==='published')});
 list(s.events,300,r=>exact(r,['id','actor','cluster','operation','record_id','version','happened_at'])&&clusterRef(r)&&isUUID(r.actor)&&isUUID(r.record_id)&&Object.hasOwn(rules,r.operation)&&Number.isFinite(Date.parse(r.happened_at))&&(r.actor===me||manages(r.cluster)));
 return s;
}
function changeRequest(op,id,version,requestId,data={}){
  assert(Object.hasOwn(rules,op)&&isUUID(requestId),'invalid_request');
  const create=creates.includes(op);assert(op==='cluster.create'?id===null:isUUID(id),'invalid_request');assert(create?version===null:isVersion(version),'invalid_request');
  assert(exact(data,rules[op][1]),'invalid_request');
  for(const [key,value] of Object.entries(data)){if(['consent','orientation'].includes(key))assert(typeof value==='boolean','invalid_request');else if(key==='bytes')assert(Number.isSafeInteger(value)&&value>=8&&value<=524288,'invalid_request');else if(['lead','assignee'].includes(key))assert(isUUID(value),'invalid_request');else if(key==='language')assert(lang(value),'invalid_request');else if(key==='area')assert(area(value),'invalid_request');else if(key==='sha256')assert(sha.test(value),'invalid_request');else assert(str(value,({title:120,alias:60,skills:500,availability:180,note:500,description:800,body:1000})[key]||0),'invalid_request')}
  return {p_op:op,p_id:id,p_expected:version,p_request:requestId,p_data:data};
}
function changeReceipt(r,op,id,version){
 const create=creates.includes(op);
  assert(exact(r,['id','version','state','op'])&&r.op===op&&isUUID(r.id)&&[rules[op][0]].flat().includes(r.state)&&r.version===(create?1:version+1)&&(create||r.id===id));return r;
}
function create({enabled=false,publishableKey,fetch:transport=root.fetch,crypto:crypt=root.crypto}={}){
 assert(enabled===true&&/^sb_publishable_[\w-]{10,}$/.test(publishableKey||''),'disabled');
 let token=null,expiry=0,identity=null,epoch=0;
 function clear(){token=null;expiry=0;identity=null;epoch++;}
 function active(){if(!token||Date.now()>=expiry){clear();throw Error('session_required')}return epoch}
 function check(e){assert(e===epoch,'session_changed')}
 async function request(path,{method='GET',data,raw,headers={},auth=true,blob=false,timeout=12000}={}){
  const e=auth?active():epoch,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{const response=await transport(origin+path,{method,headers:{apikey:publishableKey,Accept:blob?'*/*':'application/json',...(data!==undefined?{'Content-Type':'application/json'}:{}),...(auth?{Authorization:'Bearer '+token}:{}),...headers},body:data!==undefined?JSON.stringify(data):raw,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});check(e);
   if(!response.ok){let detail;try{detail=await response.json()}catch{}check(e);const err=Error(response.status===401||response.status===403?'denied':'request_rejected');err.status=response.status;err.missing=response.status===404||String(detail?.statusCode)==='404';err.definite=response.status>=400&&response.status<500&&![408,429].includes(response.status);if(auth&&response.status===401&&!err.missing)clear();throw err}
   const result=response.status===204?null:blob?await response.blob():await response.json();check(e);return result;
  }finally{clearTimeout(timer)}
 }
 async function snapshot(){assert(identity,'session_required');try{const r=await request('/rest/v1/rpc/eoh_stage_volunteers_snapshot',{method:'POST',data:{}});const s=safeSnapshot(r,identity.id);assert(s.role===identity.role,'session_changed');return s;}catch(e){if([401,403].includes(e.status)||['invalid_response','session_changed'].includes(e.message)||e instanceof TypeError)clear();throw e}}
 async function login(email,password){clear();const e=epoch;
  try{const a=await request('/auth/v1/token?grant_type=password',{method:'POST',auth:false,data:{email,password}});check(e);assert(typeof a.access_token==='string'&&a.access_token.length>20&&Number.isFinite(a.expires_in)&&a.expires_in>0);token=a.access_token;expiry=Date.now()+a.expires_in*1000;
   const me=await request('/auth/v1/user');assert(isUUID(me.id));const s=safeSnapshot(await request('/rest/v1/rpc/eoh_stage_volunteers_snapshot',{method:'POST',data:{}}),me.id);identity={id:me.id,role:s.role};return s;
  }catch(e){clear();throw e}
 }
 async function logout(){const old=token;clear();if(old)await request('/auth/v1/logout?scope=local',{method:'POST',auth:false,headers:{Authorization:'Bearer '+old}});}
 function who(){return identity&&Date.now()<expiry?{...identity}:null;}
 async function change(op,id,version,requestId,data={}){
  assert(identity,'session_required');
  const payload=changeRequest(op,id,version,requestId,data);
  const r=await request('/rest/v1/rpc/eoh_stage_volunteers_change',{method:'POST',data:payload});
  return changeReceipt(r,op,id,version);
 }
 async function digest(blob){return [...new Uint8Array(await crypt.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(n=>n.toString(16).padStart(2,'0')).join('');}
 async function inspect(file){assert(file&&file.type==='application/pdf'&&Number.isSafeInteger(file.size)&&file.size>=8&&file.size<=524288,'invalid_file');const head=new Uint8Array(await file.slice(0,5).arrayBuffer());assert(head.join(',')==='37,80,68,70,45','invalid_file');return digest(file)}
 async function verificationDownload(d){
  const s=await snapshot(),f=s.docs.find(x=>x.id===d.id);assert(f&&f.uploader===identity.id&&['reserved','confirmed'].includes(f.state)&&f.path&&f.path===f.uploader+'/'+f.cluster+'/'+f.id+'.pdf','denied');
  const b=await request('/storage/v1/object/'+bucket+'/'+f.path,{blob:true,timeout:60000});assert(b.size===f.bytes&&b.type.split(';')[0]==='application/pdf'&&await inspect(b)===f.sha256,'file_mismatch');return b;
 }
 async function uploadPdf(cluster,title,language,file,reserveId,confirmId){
  const e=active();assert(identity&&['lead','coordinator'].includes(identity.role)&&isUUID(cluster)&&isUUID(reserveId)&&isUUID(confirmId));const hash=await inspect(file);check(e);
  const r=await change('doc.reserve',cluster,null,reserveId,{title,language,bytes:file.size,sha256:hash});check(e);
  const s=await snapshot(),f=s.docs.find(d=>d.id===r.id);assert(f&&f.cluster===cluster&&f.uploader===identity.id&&f.sha256===hash&&f.bytes===file.size&&f.language===language&&f.title===title&&['reserved','confirmed','published'].includes(f.state));check(e);
  if(f.state==='reserved'){
   let remote;try{remote=await verificationDownload(f)}catch(err){if(!err.missing)throw err}
   if(!remote){try{await request('/storage/v1/object/'+bucket+'/'+f.path,{method:'POST',raw:file,headers:{'Content-Type':'application/pdf','x-upsert':'false','Cache-Control':'no-store'},timeout:60000})}catch(err){if(err.definite&&err.status!==409&&!err.missing)throw err}check(e);remote=await verificationDownload(f)}
   assert(await digest(remote)===hash,'file_mismatch');
  }
  check(e);return change('doc.confirm',f.id,1,confirmId,{sha256:hash});
 }
 return Object.freeze({login,logout,who,snapshot,change,inspect,uploadPdf,verificationDownload,clear});
}
root.EchoesVolunteerServer=Object.freeze({create,safeSnapshot,changeRequest,changeReceipt});
if(typeof module==='object'&&module.exports)module.exports=root.EchoesVolunteerServer;
})(typeof window==='undefined'?globalThis:window);
