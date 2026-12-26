/* P06 isolated server only. No tokens at rest, public links, or reviewer binary delivery. */
(function(root){'use strict';
const origin='https://ymxpbkviadypsvahrqwt.supabase.co',bucket='eoh-stage-citizenship-synthetic',uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,sha=/^[0-9a-f]{64}$/;
const rules={
'application.create':['draft',['alias','language','reason']],'application.save':[['draft','returned'],['alias','language','reason']],'application.submit':['submitted',['consent']],'application.approve':['approved',['note']],'application.reject':['rejected',['note']],'application.return':['returned',['note']],'application.withdraw':['withdrawn',[]],
'profile.save':['active',['alias','language','interests']],'profile.directory':['active',['visible']],'profile.suspend':['suspended',['note']],'profile.reactivate':['active',['note']],
'notice.create':['draft',['title','body','language']],'notice.publish':['published',[]],'notice.withdraw':['withdrawn',[]],
'doc.reserve':['reserved',['title','bytes','sha256','purpose']],'doc.confirm':['confirmed',['sha256']],'doc.release':['released',[]],'doc.withdraw':['withdrawn',[]]};
const ok=(v,e='invalid_response')=>{if(!v)throw Error(e)},exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=x=>typeof x==='string'&&uuid.test(x),ver=x=>Number.isSafeInteger(x)&&x>0,str=(x,n,empty=false)=>typeof x==='string'&&x.length<=n&&(empty||x.trim().length>0);
const lang=x=>['tr','en','de','fr','es','pt','ru','zh','ar'].includes(x),interest=x=>['culture','education','media','community'].includes(x);
const state=(r,s)=>s.includes(r.state),arr=(v,n,c)=>Array.isArray(v)&&v.length<=n&&v.every(c),bytes=x=>Number.isSafeInteger(x)&&x>=8&&x<=524288;
const appStates=['draft','submitted','returned','approved','rejected','withdrawn'],profileStates=['active','suspended','withdrawn'];
function safeSnapshot(s,me){
 ok(exact(s,['actor','role','application','profile','queue','members','directory','notices','docs','events'])&&s.actor===me&&id(me)&&['applicant','reviewer'].includes(s.role));
 const admin=s.role==='reviewer',a=s.application,p=s.profile,member=!admin&&p?.state==='active';
 ok(a===null||(!admin&&exact(a,['id','actor','alias','language','reason','state','consent','review_note','version'])&&a.actor===me&&id(a.id)&&str(a.alias,60)&&lang(a.language)&&str(a.reason,400)&&state(a,appStates)&&typeof a.consent==='boolean'&&str(a.review_note,300,true)&&ver(a.version)));
 ok(p===null||(!admin&&exact(p,['actor','application','alias','language','interests','state','directory','review_note','version'])&&p.actor===me&&p.application===a?.id&&str(p.alias,60)&&lang(p.language)&&arr(p.interests,4,interest)&&state(p,profileStates)&&typeof p.directory==='boolean'&&(p.state==='active'||!p.directory)&&str(p.review_note,300,true)&&ver(p.version)));
 ok(arr(s.queue,40,r=>admin&&exact(r,['application','actor','alias','language','reason','state','review_note','documents','version'])&&id(r.application)&&id(r.actor)&&str(r.alias,60)&&lang(r.language)&&str(r.reason,400)&&state(r,appStates.slice(1))&&str(r.review_note,300,true)&&ver(r.version)&&arr(r.documents,4,d=>exact(d,['id','title','bytes'])&&id(d.id)&&str(d.title,100)&&bytes(d.bytes))));
 ok(arr(s.members,40,r=>admin&&exact(r,['actor','alias','state','version','review_note'])&&id(r.actor)&&str(r.alias,60)&&state(r,profileStates)&&ver(r.version)&&str(r.review_note,300,true)));
 ok(arr(s.directory,40,r=>member&&exact(r,['alias','language'])&&str(r.alias,60)&&lang(r.language)));
 ok(arr(s.notices,20,r=>(admin||member)&&exact(r,admin?['id','author','title','body','language','state','version']:['title','body','language'])&&str(r.title,90)&&str(r.body,1000)&&lang(r.language)&&(!admin||(id(r.id)&&id(r.author)&&state(r,['draft','published','withdrawn'])&&ver(r.version)))));
 ok(arr(s.docs,12,r=>!admin&&exact(r,['id','application','owner','title','path','bytes','sha256','state','expires_at','version'])&&id(r.id)&&r.owner===me&&r.application===a?.id&&str(r.title,100)&&r.path===me+'/'+a.id+'/'+r.id+'.pdf'&&bytes(r.bytes)&&sha.test(r.sha256)&&state(r,['reserved','confirmed','withdrawn','released'])&&Number.isFinite(Date.parse(r.expires_at))&&ver(r.version)));
 ok(arr(s.events,300,r=>exact(r,['id','actor','subject','record_id','op','version','happened_at'])&&id(r.id)&&id(r.actor)&&(r.subject===null||id(r.subject))&&(admin||r.subject===me)&&id(r.record_id)&&Object.hasOwn(rules,r.op)&&ver(r.version)&&Number.isFinite(Date.parse(r.happened_at))));
 return s;
}
function create({enabled=false,publishableKey,fetch:transport=root.fetch,crypto:crypt=root.crypto,sharedSession=null}={}){
 if(!sharedSession)ok(enabled===true&&/^sb_publishable_[\w-]{10,}$/.test(publishableKey||''),'disabled');let token=null,expiry=0,identity=null,epoch=0;
 function clear(){token=null;expiry=0;identity=null;epoch++}
 function active(){if(sharedSession){ok(identity&&sharedSession.identity()===identity.id,'session_required');return epoch}if(!token||Date.now()>=expiry){clear();throw Error('session_required')}return epoch}
 const check=e=>ok(e===epoch&&(!sharedSession||identity&&sharedSession.identity()===identity.id),'session_changed');
 async function request(path,{method='GET',data,raw,headers={},auth=true,blob=false,timeout=12000}={}){
  const e=auth?active():epoch;if(sharedSession){ok(auth,'shared_session_only');const r=await sharedSession.request(path,{method,data,raw,blob,auth});check(e);return r}const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{const response=await transport(origin+path,{method,headers:{apikey:publishableKey,Accept:blob?'*/*':'application/json',...(data!==undefined?{'Content-Type':'application/json'}:{}),...(auth?{Authorization:'Bearer '+token}:{}),...headers},body:data!==undefined?JSON.stringify(data):raw,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});check(e);
   if(!response.ok){let detail;try{detail=await response.json()}catch{}check(e);const err=Error(response.status===401||response.status===403?'denied':'request_rejected');err.status=response.status;err.missing=response.status===404||String(detail?.statusCode)==='404';err.definite=response.status>=400&&response.status<500&&![408,429].includes(response.status);if(auth&&response.status===401&&!err.missing)clear();throw err}
   const r=response.status===204?null:blob?await response.blob():await response.json();check(e);return r;
  }finally{clearTimeout(timer)}
 }
 const snapPath='/rest/v1/rpc/eoh_stage_citizenship_snapshot',changePath='/rest/v1/rpc/eoh_stage_citizenship_change';
 async function snapshot(){ok(identity,'session_required');try{const s=safeSnapshot(await request(snapPath,{method:'POST',data:{}}),identity.id);ok(s.role===identity.role,'session_changed');return s}catch(e){if([401,403].includes(e.status)||['invalid_response','session_changed'].includes(e.message)||e instanceof TypeError)clear();throw e}}
 async function login(email,password){ok(!sharedSession,'shared_session_only');clear();const e=epoch;try{const a=await request('/auth/v1/token?grant_type=password',{method:'POST',auth:false,data:{email,password}});check(e);ok(typeof a.access_token==='string'&&a.access_token.length>20&&Number.isFinite(a.expires_in)&&a.expires_in>0);token=a.access_token;expiry=Date.now()+a.expires_in*1000;const me=await request('/auth/v1/user');ok(id(me.id));const s=safeSnapshot(await request(snapPath,{method:'POST',data:{}}),me.id);identity={id:me.id,role:s.role};return s}catch(e){clear();throw e}}
 async function logout(){if(sharedSession){clear();return}const old=token;clear();if(old)await request('/auth/v1/logout?scope=local',{method:'POST',auth:false,headers:{Authorization:'Bearer '+old}})}
 async function attach(){ok(sharedSession,'shared_session_only');const me=sharedSession.identity();ok(id(me),'session_required');identity={id:me};try{const s=safeSnapshot(await request(snapPath,{method:'POST',data:{}}),me);identity={id:me,role:s.role};return s}catch(e){clear();throw e}}
 function who(){return identity&&(sharedSession?sharedSession.identity()===identity.id:Date.now()<expiry)?{...identity}:null}
 async function change(op,target,version,requestId,data={}){
  ok(identity&&Object.hasOwn(rules,op)&&id(requestId),'invalid_request');
  const create=['application.create','notice.create'].includes(op),reserve=op==='doc.reserve';
  ok(create?target===null&&version===null:id(target)&&ver(version),'invalid_request');ok(exact(data,rules[op][1]),'invalid_request');
  for(const [key,x] of Object.entries(data)){if(['consent','visible'].includes(key))ok(typeof x==='boolean','invalid_request');else if(key==='interests')ok(arr(x,4,interest),'invalid_request');else if(key==='bytes')ok(bytes(x),'invalid_file');else if(key==='language')ok(lang(x),'invalid_request');else if(key==='sha256')ok(typeof x==='string'&&sha.test(x),'invalid_request');else if(key==='purpose')ok(x==='profile-support','invalid_request');else ok(str(x,({title:op==='doc.reserve'?100:90,alias:60,reason:400,note:300,body:1000})[key]||0),'invalid_request')}
  const r=await request(changePath,{method:'POST',data:{p_op:op,p_id:target,p_expected:version,p_request:requestId,p_data:data}});
  ok(exact(r,['id','version','state','op'])&&r.op===op&&id(r.id)&&[rules[op][0]].flat().includes(r.state)&&r.version===(create||reserve?1:version+1)&&(create||reserve||r.id===target));return r;
 }
 async function digest(b){return [...new Uint8Array(await crypt.subtle.digest('SHA-256',await b.arrayBuffer()))].map(n=>n.toString(16).padStart(2,'0')).join('')}
 async function inspect(f){ok(f&&f.type==='application/pdf'&&bytes(f.size),'invalid_file');ok(new Uint8Array(await f.slice(0,5).arrayBuffer()).join(',')==='37,80,68,70,45','invalid_file');return digest(f)}
 async function verificationDownload(d){
  const s=await snapshot(),f=s.docs.find(x=>x.id===d.id);
  ok(f&&identity.role==='applicant'&&f.owner===identity.id&&['draft','returned'].includes(s.application?.state)&&['reserved','confirmed'].includes(f.state),'denied');
  const b=await request('/storage/v1/object/'+bucket+'/'+f.path,{blob:true,timeout:60000});ok(b.size===f.bytes&&b.type.split(';')[0]==='application/pdf'&&await inspect(b)===f.sha256,'file_mismatch');return b;
 }
 async function uploadPdf(application,version,title,file,reserveId,confirmId){
  const e=active();ok(identity?.role==='applicant'&&id(application)&&ver(version)&&id(reserveId)&&id(confirmId),'invalid_request');const hash=await inspect(file);check(e);
  const r=await change('doc.reserve',application,version,reserveId,{title,bytes:file.size,sha256:hash,purpose:'profile-support'});check(e);
  const s=await snapshot(),d=s.docs.find(x=>x.id===r.id);ok(d&&d.application===application&&d.owner===identity.id&&d.sha256===hash&&d.bytes===file.size&&d.title===title&&['reserved','confirmed'].includes(d.state));check(e);
  if(d.state==='reserved'){let remote;try{remote=await verificationDownload(d)}catch(e){if(!e.missing)throw e}
   if(!remote){try{await request('/storage/v1/object/'+bucket+'/'+d.path,{method:'POST',raw:file,headers:{'Content-Type':'application/pdf','x-upsert':'false','Cache-Control':'no-store'},timeout:60000})}catch(e){if(e.definite&&e.status!==409&&!e.missing)throw e}check(e);remote=await verificationDownload(d)}
   ok(await digest(remote)===hash,'file_mismatch');
  }
  check(e);return change('doc.confirm',d.id,1,confirmId,{sha256:hash});
 }
 return Object.freeze({login,logout,who,attach,snapshot,change,inspect,uploadPdf,verificationDownload,clear})
}
root.EchoesCitizenshipServer=Object.freeze({create,safeSnapshot});if(typeof module==='object'&&module.exports)module.exports=root.EchoesCitizenshipServer;
})(typeof window==='undefined'?globalThis:window);
