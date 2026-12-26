/* P04 only. Fixed isolated project. No durable credentials, no arbitrary request URLs. */
(function(root){'use strict';
const C=root.EchoesProjects,origin='https://ymxpbkviadypsvahrqwt.supabase.co',bucket='eoh-stage-projects-synthetic',uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const states={create:'draft',save:'draft',submit:'submitted',return:'returned',approve:'approved',publish:'published',withdraw:'withdrawn',revise:'draft'};
const fields='project_id,revision,state,category,phase,language,title,summary,team,result';
const assert=(x,m='invalid_response')=>{if(!x)throw Error(m);};
const keys=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
function keyCheck(k){assert(/^sb_publishable_[\w-]{10,}$/.test(k||''),'disabled');}
function createPublic({publishableKey,fetch:transport=root.fetch,sharedSession=null}={}){if(!sharedSession)keyCheck(publishableKey);return Object.freeze({async list(language){assert(C.languages.includes(language));if(sharedSession){const rows=await sharedSession.request('/rest/v1/eoh_stage_public_projects?select='+fields+'&language=eq.'+language+'&order=project_id.asc&limit=101',{method:'GET',auth:false});assert(Array.isArray(rows)&&rows.length<=100);const records=rows.map(x=>C.publicRecord(x,language));assert(new Set(records.map(x=>x.project_id)).size===records.length);return records}const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);try{
 const r=await transport(origin+'/rest/v1/eoh_stage_public_projects?select='+fields+'&language=eq.'+language+'&order=project_id.asc&limit=101',{method:'GET',headers:{apikey:publishableKey,Accept:'application/json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});assert(r.ok,'public_denied');const rows=await r.json();assert(Array.isArray(rows)&&rows.length<=100);const records=rows.map(x=>C.publicRecord(x,language));assert(new Set(records.map(x=>x.project_id)).size===records.length);return records;
 }finally{clearTimeout(timer);}}});}
function meta(m){C.validateContent({category:'hope',phase:'listen',translations:{en:{title:'x',summary:'x',team:[],result:''}},attachments:[m]});return m;}
function fileRecord(f){assert(keys(f,['id','project_id','revision_id','owner_id','meta','path','state','expires_at'])&&[f.id,f.project_id,f.revision_id,f.owner_id].every(x=>uuid.test(x))&&f.path===f.owner_id+'/'+f.project_id+'/'+f.id&&['reserved','confirmed','released'].includes(f.state)&&Number.isFinite(Date.parse(f.expires_at))&&f.meta.id===f.id);meta(f.meta);return f;}
function row(v){assert(keys(v,['id','project_id','revision','version','state','content','note'])&&uuid.test(v.id)&&uuid.test(v.project_id)&&Number.isSafeInteger(v.revision)&&v.revision>0&&Number.isSafeInteger(v.version)&&v.version>0&&[...Object.values(states),'superseded'].includes(v.state)&&typeof v.note==='string'&&v.note.length<=1000);C.validateContent(v.content);return v;}
function create({publishableKey,fetch:transport=root.fetch,enabled=false,sharedSession=null}={}){if(!sharedSession){assert(enabled===true,'disabled');keyCheck(publishableKey)}let user=null,token=null,expiry=0,epoch=0;
 function clear(){user=null;token=null;expiry=0;epoch++;}
 function active(){if(sharedSession){assert(user&&sharedSession.identity()===user.id,'session_required');return epoch}if(!token||Date.now()>=expiry){clear();throw Error('session_required');}return epoch;}
 function check(e){assert(e===epoch&&(!sharedSession||user&&sharedSession.identity()===user.id),'session_changed');}
 async function req(path,{method='GET',body,headers={},blob=false,auth=true,timeout=12000}={}){
  const e=auth?active():epoch;if(sharedSession){assert(auth,'shared_session_only');const r=await sharedSession.request(path,{method,blob,auth,data:typeof body==='string'?JSON.parse(body):undefined,raw:body instanceof Blob?body:undefined});check(e);return r}const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{const r=await transport(origin+path,{method,headers:{apikey:publishableKey,Accept:blob?'*/*':'application/json',...(body?{'Content-Type':'application/json'}:{}),...(auth?{Authorization:'Bearer '+token}:{}),...headers},body,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});check(e);
   if(!r.ok){let detail;try{detail=await r.json();}catch{}check(e);if(auth&&r.status===401)clear();const err=Error('request_rejected');err.status=r.status;err.missing=r.status===404||String(detail?.statusCode)==='404';err.definite=r.status>=400&&r.status<500&&r.status!==408&&r.status!==429;throw err;}
   if(r.status===204)return null;const data=blob?await r.blob():await r.json();check(e);return data;
  }finally{clearTimeout(timer);}
 }
 async function login(email,password){assert(!sharedSession,'shared_session_only');clear();const e=epoch;const x=await req('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password}),auth:false});check(e);assert(typeof x.access_token==='string'&&Number.isFinite(x.expires_in)&&x.expires_in>0);token=x.access_token;expiry=Date.now()+x.expires_in*1000;try{const me=await req('/auth/v1/user');check(e);assert(uuid.test(me.id));const roles=await req('/rest/v1/eoh_stage_projects_members?select=role&user_id=eq.'+me.id+'&active=eq.true&synthetic_only=eq.true&limit=2');assert(Array.isArray(roles)&&roles.length===1&&keys(roles[0],['role'])&&['owner','reviewer'].includes(roles[0].role),'membership_required');user={id:me.id,role:roles[0].role};return {...user};}catch(err){if(e===epoch)clear();throw err;}}
 async function logout(){if(sharedSession){clear();return}const t=token;clear();if(t)await req('/auth/v1/logout',{method:'POST',auth:false,headers:{Authorization:'Bearer '+t}});}
 async function attach(){assert(sharedSession,'shared_session_only');const me=sharedSession.identity();assert(uuid.test(me),'session_required');user={id:me};try{const roles=await req('/rest/v1/eoh_stage_projects_members?select=role&user_id=eq.'+me+'&active=eq.true&synthetic_only=eq.true&limit=2');assert(Array.isArray(roles)&&roles.length===1&&keys(roles[0],['role'])&&['owner','reviewer'].includes(roles[0].role),'membership_required');user.role=roles[0].role;return {...user}}catch(e){clear();throw e}}
 function identity(){return user&&(sharedSession?sharedSession.identity()===user.id:Date.now()<expiry)?{...user}:null;}
 async function list(offset=0){assert(user&&Number.isSafeInteger(offset)&&offset>=0);const a=await req('/rest/v1/eoh_stage_projects_revisions?select=id,project_id,revision,version,state,content,note&order=updated_at.desc,id.asc&limit=50&offset='+offset);assert(Array.isArray(a)&&a.length<=50);return a.map(row);}
 async function history(project,offset=0){assert(uuid.test(project)&&Number.isSafeInteger(offset)&&offset>=0);const a=await req('/rest/v1/eoh_stage_projects_events?select=action,revision_id,resulting_version,created_at&project_id=eq.'+project+'&order=created_at.desc,event_id.desc&limit=20&offset='+offset);assert(Array.isArray(a)&&a.length<=20&&a.every(x=>keys(x,['action','revision_id','resulting_version','created_at'])&&(Object.hasOwn(states,x.action)||x.action==='supersede')&&uuid.test(x.revision_id)&&Number.isSafeInteger(x.resulting_version)&&Number.isFinite(Date.parse(x.created_at))));return a;}
 async function files(project){assert(uuid.test(project));const a=await req('/rest/v1/eoh_stage_projects_files?select=id,project_id,revision_id,owner_id,meta,path,state,expires_at&project_id=eq.'+project+'&order=created_at.desc&limit=100');assert(Array.isArray(a)&&a.length<=100);return a.map(fileRecord);}
 async function change(action,project,id,version,requestId,data={}){
  assert(user&&uuid.test(project)&&uuid.test(requestId)&&(Object.hasOwn(states,action)||['reserve','confirm','release'].includes(action)),'invalid_request');
  assert(action==='create'?id===null&&version===0:uuid.test(id)&&Number.isSafeInteger(version)&&version>0,'invalid_request');
  if(['create','save'].includes(action)){assert(keys(data,action==='create'?['content','synthetic_confirmation']:['content']));C.validateContent(data.content);if(action==='create')assert(data.synthetic_confirmation==='SYNTHETIC ONLY'&&data.content.attachments.length===0);}
  else if(action==='return')assert(keys(data,['note'])&&typeof data.note==='string'&&data.note.trim()&&[...data.note].length<=500);
  else if(action==='reserve'){assert(keys(data,['meta']));meta(data.meta);}
  else if(['confirm','release'].includes(action))assert(keys(data,['file_id'])&&uuid.test(data.file_id));
  else assert(keys(data,[]));
  const x=await req('/rest/v1/rpc/eoh_stage_projects_change',{method:'POST',body:JSON.stringify({p_action:action,p_project:project,p_id:id,p_expected:version,p_request:requestId,p_data:data})});
  if(['reserve','confirm','release'].includes(action)){fileRecord(x);assert(x.project_id===project&&x.revision_id===id&&x.owner_id===user.id&&x.id===(data.meta?.id||data.file_id)&&x.state===({reserve:'reserved',confirm:'confirmed',release:'released'})[action]);return x;}
  assert(keys(x,['id','project_id','revision','version','state'])&&uuid.test(x.id)&&x.project_id===project&&x.state===states[action]&&Number.isSafeInteger(x.revision)&&x.revision>0&&x.version===(['create','revise'].includes(action)?1:version+1)&&(['create','revise'].includes(action)||x.id===id));return x;
 }
 async function download(f){fileRecord(f);const b=await req('/storage/v1/object/'+bucket+'/'+f.path,{blob:true,timeout:60000});assert(b.size===f.meta.bytes&&b.type.split(';')[0]===f.meta.mime,'file_mismatch');return b;}
 async function digest(b){return [...new Uint8Array(await root.crypto.subtle.digest('SHA-256',await b.arrayBuffer()))].map(n=>n.toString(16).padStart(2,'0')).join('');}
 async function upload(rowData,file,intent,reserveId,confirmId){
  const e=active();assert(user?.role==='owner'&&rowData.state==='draft'&&uuid.test(reserveId)&&uuid.test(confirmId));
  const m=await C.inspectFile(file,intent.kind,intent.id);check(e);assert(JSON.stringify(m)===JSON.stringify(intent),'file_mismatch');meta(m);
  let f=await change('reserve',rowData.project_id,rowData.id,rowData.version,reserveId,{meta:m});check(e);
  assert(f.meta.id===m.id&&f.meta.mime===m.mime&&f.meta.bytes===m.bytes&&f.meta.name===m.name&&f.meta.kind===m.kind);
  const expected=await digest(file);check(e);let remote;try{remote=await download(f);}catch(err){if(!err.missing)throw err;}
  if(!remote){try{await req('/storage/v1/object/'+bucket+'/'+f.path,{method:'POST',body:file,headers:{'Content-Type':file.type,'x-upsert':'false','Cache-Control':'no-store'},timeout:60000});}catch(err){if(err.definite&&err.status!==409&&!err.missing)throw err;}check(e);remote=await download(f);}
  assert(await digest(remote)===expected,'file_mismatch');check(e);
  f=await change('confirm',rowData.project_id,rowData.id,rowData.version,confirmId,{file_id:m.id});check(e);return f;
 }
 return Object.freeze({login,logout,identity,attach,list,history,files,change,download,upload});
}
root.EchoesProjectsServer=Object.freeze({create,createPublic,fields});
})(typeof window==='undefined'?globalThis:window);
