/* Shared protected case adapter; synthetic only. No public evidence or external notifications. */
(function(root){
'use strict';
const origin='https://ymxpbkviadypsvahrqwt.supabase.co',rpc='/rest/v1/rpc/eoh_stage_protection_',bucket='eoh-stage-protection-synthetic',channels=['P07','P08','P09'],langs=['tr','en','de','fr','es','pt','ru','zh','ar'];
const roles=['reporter','coordinator','worker','publisher'],states=['draft','submitted','returned','assigned','checked','verified','closed','withdrawn'],pstates=['proposed','approved','rejected','published','withdrawn'],regions=['TEST-REGION-A','TEST-REGION-B','TEST-REGION-C'],urgencies=['standard','elevated'];
const types={'image/png':'png','image/jpeg':'jpg','application/pdf':'pdf'},id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x),ver=x=>Number.isInteger(x)&&x>0,sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),ok=(x,m='invalid_response')=>{if(!x)throw Error(m)},exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x)),arr=(v,n,f)=>Array.isArray(v)&&v.length<=n&&v.every(f),str=(x,n)=>typeof x==='string'&&x.length<=n,dt=x=>x===null||typeof x==='string'&&Number.isFinite(Date.parse(x)),ch=x=>channels.includes(x);
const rules={'case.create':['channel','language','title','details'],'case.save':['language','title','details'],'case.submit':['report_consent','publish_consent'],'case.assign':['worker'],'case.return':[],'case.verify':['source_code','authority_confirmed'],'case.confirm':[],'case.withdraw':[],'case.close':[],'file.reserve':['title','mime','bytes','sha256'],'file.confirm':['sha256'],'file.release':[],'file.withdraw':[],'proposal.create':['region','urgency','hours'],'proposal.approve':[],'proposal.reject':[],'proposal.publish':[],'proposal.withdraw':[]};
const mime=x=>Object.hasOwn(types,x),fileMeta=f=>id(f.id)&&str(f.title,100)&&mime(f.mime)&&Number.isInteger(f.bytes)&&f.bytes>=8&&f.bytes<=524288;
function safeSnapshot(s,me){
 ok(exact(s,['actor','role','scopes','cases','workers','proposals'])&&s.actor===me&&id(me)&&roles.includes(s.role)&&arr(s.scopes,3,ch));
 ok(arr(s.cases,40,c=>s.role!=='publisher'&&exact(c,['id','channel','state','version','language','assignment_until'])&&id(c.id)&&s.scopes.includes(c.channel)&&states.includes(c.state)&&ver(c.version)&&langs.includes(c.language)&&dt(c.assignment_until)));
 ok(arr(s.workers,100,w=>s.role==='coordinator'&&exact(w,['actor','scopes'])&&id(w.actor)&&arr(w.scopes,3,ch)));
 ok(arr(s.proposals,60,p=>exact(p,['id','channel','region','urgency','hours','state','version','expires_at','public_code'])&&id(p.id)&&['P08','P09'].includes(p.channel)&&s.scopes.includes(p.channel)&&regions.includes(p.region)&&urgencies.includes(p.urgency)&&[1,2,4,12,24].includes(p.hours)&&pstates.includes(p.state)&&ver(p.version)&&dt(p.expires_at)&&id(p.public_code)));
 return s
}
function safeOpen(c,s,target){
 ok(s.role!=='publisher'&&exact(c,['id','channel','language','title','details','state','version','publish_consent','report_consent','authority_confirmed','worker','assignment_until','source_code','files','audit'])&&c.id===target&&s.scopes.includes(c.channel)&&langs.includes(c.language)&&str(c.title,100)&&str(c.details,1200)&&states.includes(c.state)&&ver(c.version)&&typeof c.publish_consent==='boolean'&&typeof c.report_consent==='boolean'&&(s.role==='reporter'?c.authority_confirmed===null:typeof c.authority_confirmed==='boolean')&&dt(c.assignment_until)&&(c.worker===null||s.role==='coordinator'&&id(c.worker))&&(c.source_code===null||s.role!=='reporter'&&/^TEST-SOURCE-[0-9]{1,6}$/.test(c.source_code)));
 ok(arr(c.files,40,f=>fileMeta(f)&&(s.role==='reporter'?exact(f,['id','case_id','owner','title','mime','bytes','sha256','path','state','expires_at','version'])&&f.case_id===target&&f.owner===s.actor&&sha(f.sha256)&&ver(f.version)&&dt(f.expires_at)&&f.path===s.actor+'/'+target+'/'+f.id+'.'+types[f.mime]&&['reserved','confirmed','released','withdrawn'].includes(f.state):exact(f,['id','title','mime','bytes']))));
 ok(arr(c.audit,1000,a=>s.role==='coordinator'&&exact(a,['op','actor','at'])&&id(a.actor)&&dt(a.at)&&typeof a.op==='string'));
 return c
}
function safePublic(x,channel){ok(arr(x,60,p=>exact(p,['synthetic','code','channel','region','urgency','expires_at'])&&p.synthetic===true&&id(p.code)&&p.channel===channel&&regions.includes(p.region)&&urgencies.includes(p.urgency)&&dt(p.expires_at)&&p.expires_at!==null));return x}
function create({enabled=false,publishableKey,fetch:fetcher=root.fetch,crypto:crypt=root.crypto,sharedSession=null,scope=null}={}){
 if(!sharedSession)ok(enabled&&/^sb_publishable_[\w-]{10,}$/.test(publishableKey||''),'disabled');let token=null,session=null,expires=0,epoch=0;
 function clear(){token=null;session=null;expires=0;epoch++}
 function active(){if(sharedSession){ok(session&&sharedSession.identity()===session.actor,'session_required');return epoch}if(!token||Date.now()>=expires){clear();throw Error('session_required')}return epoch}
 async function request(path,{method='POST',data,raw,headers={},auth=true,timeout=12000}={}){
 const e=auth?active():epoch;if(sharedSession){ok(session&&sharedSession.identity()===session.actor,'session_required');const r=await sharedSession.request(path,{method,data,raw,auth});ok(e===epoch&&sharedSession.identity()===session.actor,'session_changed');return r}const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeout);try{
 const r=await fetcher(origin+path,{method,headers:{apikey:publishableKey,Accept:'application/json',...(auth?{Authorization:'Bearer '+token}:{}),...(data!==undefined?{'Content-Type':'application/json'}:{}),...headers},body:data!==undefined?JSON.stringify(data):raw,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:ctrl.signal});
 ok(e===epoch,'session_changed');if(!r.ok){const error=Error([401,403].includes(r.status)?'denied':'request_rejected');error.status=r.status;error.definite=r.status>=400&&r.status<500&&![408,429].includes(r.status);if(auth&&r.status===401)clear();throw error}
 const x=r.status===204?null:await r.json();ok(e===epoch,'session_changed');return x
 }finally{clearTimeout(timer)}
 }
 function scoped(s){if(!sharedSession)return s;ok(ch(scope)&&s.scopes.includes(scope),'membership_required');return {...s,scopes:[scope],cases:s.cases.filter(c=>c.channel===scope),workers:s.workers.filter(w=>w.scopes.includes(scope)).map(w=>({actor:w.actor,scopes:[scope]})),proposals:s.proposals.filter(p=>p.channel===scope)}}
 async function snapshot(){ok(session,'session_required');try{const s=scoped(safeSnapshot(await request(rpc+'snapshot',{data:{}}),session.actor));session=s;return s}catch(e){if([401,403].includes(e.status)||e.message==='invalid_response')clear();throw e}}
 async function login(email,password){ok(!sharedSession,'shared_session_only');clear();const e=epoch;try{const t=await request('/auth/v1/token?grant_type=password',{auth:false,data:{email,password}});ok(e===epoch&&typeof t.access_token==='string'&&t.access_token.length>20&&Number.isFinite(t.expires_in)&&t.expires_in>0);token=t.access_token;expires=Date.now()+t.expires_in*1000;const me=await request('/auth/v1/user',{method:'GET'});ok(id(me.id));session={actor:me.id};return await snapshot()}catch(e){clear();throw e}}
 async function logout(){if(sharedSession){clear();return}const old=token;clear();if(old)await request('/auth/v1/logout?scope=local',{auth:false,headers:{Authorization:'Bearer '+old}})}
 async function attach(){ok(sharedSession&&ch(scope),'shared_session_only');const me=sharedSession.identity();ok(id(me),'session_required');session={actor:me};try{return await snapshot()}catch(e){clear();throw e}}
 async function open(target){ok(session&&session.role!=='publisher'&&id(target)&&session.cases.some(x=>x.id===target),'denied');return safeOpen(await request(rpc+'open',{data:{p_id:target}}),session,target)}
 async function read(channel){ok(['P08','P09'].includes(channel)&&(!sharedSession||channel===scope),'channel');return safePublic(await request(rpc+'read',{auth:false,data:{p_channel:channel}}),channel)}
 async function change(op,target,expected,requestId,data={}){
 ok(session&&Object.hasOwn(rules,op)&&exact(data,rules[op])&&id(requestId),'invalid_request');
 ok(op==='case.create'?target===null&&expected===null:id(target)&&ver(expected),'invalid_request');
 const r=await request(rpc+'change',{data:{p_op:op,p_id:target,p_expected:expected,p_request:requestId,p_data:data}});
 ok(exact(r,op==='file.reserve'?['id','state','version','path']:['id','state','version'])&&id(r.id)&&ver(r.version)&&typeof r.state==='string');
 if(op==='file.reserve')ok(mime(data.mime)&&r.version===1&&r.state==='reserved'&&r.path===session.actor+'/'+target+'/'+r.id+'.'+types[data.mime]);
 else if(!['case.create','proposal.create'].includes(op))ok(r.id===target);
 return r
 }
 async function fileInfo(f){ok(f&&mime(f.type)&&f.size>=8&&f.size<=524288,'invalid_file');const bytes=new Uint8Array(await f.arrayBuffer());const prefix=f.type==='image/png'?[137,80,78,71,13,10,26,10]:f.type==='image/jpeg'?[255,216,255]:[37,80,68,70,45];ok(prefix.every((x,i)=>bytes[i]===x),'invalid_file');const hash=[...new Uint8Array(await crypt.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');return {mime:f.type,bytes:f.size,sha256:hash}}
 async function upload(c,file,title,rid,cid){
 const e=active();ok(session.role==='reporter'&&['draft','returned'].includes(c.state),'denied');
 const data={title,...await fileInfo(file)};ok(e===epoch,'session_changed');const r=await change('file.reserve',c.id,c.version,rid,data),s=await open(c.id),f=s.files.find(x=>x.id===r.id);ok(f&&f.owner===session.actor&&f.path===r.path&&f.sha256===data.sha256&&f.bytes===data.bytes&&f.mime===data.mime,'invalid_response');
 if(f.state==='confirmed')return {id:f.id,state:f.state,version:f.version};ok(f.state==='reserved'&&e===epoch,'state');
 await request('/storage/v1/object/'+bucket+'/'+f.path,{raw:file,headers:{'Content-Type':f.mime,'x-upsert':'false','Cache-Control':'no-store'},timeout:60000});ok(e===epoch,'session_changed');return change('file.confirm',f.id,f.version,cid,{sha256:f.sha256})
 }
 return Object.freeze({login,logout,clear,attach,snapshot,open,read,change,upload,fileInfo,who:()=>session&&(sharedSession?sharedSession.identity()===session.actor:Date.now()<expires)?{actor:session.actor,role:session.role}:null})
}
const api=Object.freeze({create,safeSnapshot,safeOpen,safePublic,rules,channels,langs,regions,urgencies});if(typeof module==='object')module.exports=api;else root.EchoesProtection=api;
})(globalThis);
