/* P36–P38 isolated staging adapter. No persistent tokens, public object links, or automatic external delivery. */
(function(root){
'use strict';
const origin='https://ymxpbkviadypsvahrqwt.supabase.co',bucket='eoh-stage-shared-synthetic',rpc='/rest/v1/rpc/eoh_stage_shared_',id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x),ok=(q,msg='invalid_response')=>{if(!q)throw Error(msg)},exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k)),ver=x=>Number.isInteger(x)&&x>0,str=(x,n)=>typeof x==='string'&&x.length<=n,sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),arr=(x,n,f)=>Array.isArray(x)&&x.length<=n&&x.every(f),chan=x=>reg.channels.includes(x),lang=x=>contract.langs.includes(x);
const reg=typeof module==='object'?require('./registry'):root.EchoesRegistry,contract=typeof module==='object'?require('./contract'):root.EchoesShared;
const rules={'category.create':['channel','language','label'],'category.archive':[],'media.reserve':['channel','purpose','title','mime','bytes','sha256','rights'],'media.confirm':['sha256'],'media.release':[],'media.withdraw':[],'content.create':['channel','category','language','title','body','assets','rights'],'content.save':['category','language','title','body','assets','rights'],'content.submit':[],'content.approve':['note'],'content.return':['note'],'content.reject':['note'],'content.publish':[],'content.withdraw':[],'content.revise':[],'content.archive':[],'profile.save':['alias','language','avatar'],'role.request':['channel','reason'],'role.decide':['accept','note'],'role.revoke':['channel'],'identity.disable':[]};
const role=x=>['editor','publisher','member','identity_admin'].includes(x),mime=x=>Object.hasOwn(contract.types,x),state=x=>['draft','returned','submitted','approved','rejected','ready','published','withdrawn','archived','revision'].includes(x);
const scope=(s,x)=>s.scopes.includes(x),safeMedia=(m,me)=>m&&id(m.id)&&m.owner===me&&mime(m.mime)&&m.path===me+'/'+m.id+'.'+contract.types[m.mime].ext&&sha(m.sha256)&&Number.isInteger(m.bytes)&&m.bytes>=4&&m.bytes<=contract.types[m.mime].max&&str(m.title,120)&&ver(m.version)&&['reserved','confirmed','withdrawn','released'].includes(m.state)&&((m.purpose==='avatar'&&m.channel===null&&m.mime.startsWith('image/')&&m.bytes<=262144)||(m.purpose==='content'&&chan(m.channel)));
function safeSnapshot(s,me){
 ok(exact(s,['actor','role','scopes','categories','media','items','profile','requests','roles','events'])&&id(me)&&s.actor===me&&role(s.role)&&arr(s.scopes,12,chan));
 ok(arr(s.categories,60,x=>id(x.id)&&scope(s,x.channel)&&lang(x.language)&&str(x.label,70)&&typeof x.active==='boolean'&&ver(x.version)));
 ok(arr(s.media,40,x=>safeMedia(x,me)&&(x.purpose==='avatar'||s.role==='editor'&&scope(s,x.channel))));
 ok(arr(s.items,60,x=>id(x.id)&&id(x.owner)&&scope(s,x.channel)&&lang(x.language)&&id(x.category)&&str(x.title,120)&&str(x.body,1800)&&state(x.state)&&ver(x.version)&&(s.role==='editor'&&x.owner===me&&arr(x.assets,6,id)||s.role==='publisher'&&x.owner!==me&&arr(x.assets,6,a=>exact(a,['title','mime','size'])&&str(a.title,120)&&mime(a.mime)&&Number.isInteger(a.size))&&!Object.hasOwn(x,'published')&&!Object.hasOwn(x,'submitted'))));
 ok(s.profile===null||s.profile.actor===me&&str(s.profile.alias,60)&&lang(s.profile.language)&&ver(s.profile.version)&&(s.profile.avatar===null||id(s.profile.avatar)));
 ok(arr(s.requests,30,x=>id(x.id)&&id(x.owner)&&(x.owner===me||s.role==='identity_admin')&&chan(x.channel)&&str(x.reason,300)&&str(x.note,300)&&ver(x.version)&&['pending','approved','rejected'].includes(x.state)));
 ok(arr(s.roles,100,x=>s.role==='identity_admin'&&id(x.actor)&&x.actor!==me&&role(x.role)&&arr(x.scopes,12,chan)&&typeof x.active==='boolean'));
 ok(arr(s.events,600,x=>Number.isInteger(x.id)&&id(x.actor)&&id(x.target)&&ver(x.version)&&Object.hasOwn(rules,x.op)));
 return s;
}
function changeRequest(op,target,expected,requestId,data={}){
  ok(Object.hasOwn(rules,op)&&exact(data,rules[op])&&id(requestId),'invalid_request');
  const newOp=['category.create','media.reserve','content.create','role.request'].includes(op),identityOp=['role.revoke','identity.disable'].includes(op);
  ok(newOp?target===null&&expected===null:op==='profile.save'?target===null&&Number.isInteger(expected)&&expected>=0:identityOp?id(target)&&expected===null:id(target)&&ver(expected),'invalid_request');
  return {p_op:op,p_id:target,p_expected:expected,p_request:requestId,p_data:data}
}
function changeReceipt(r,actor,op,target,data){
  ok(exact(r,op==='media.reserve'?['id','version','state','path']:['id','version','state'])&&id(r.id)&&ver(r.version)&&typeof r.state==='string'&&(target===null||r.id===target)&&(op!=='profile.save'||r.id===actor));
  if(op==='media.reserve')ok(mime(data.mime)&&r.path===actor+'/'+r.id+'.'+contract.types[data.mime].ext&&r.version===1&&r.state==='reserved');return r
}
function safeRead(x,channel,language){
 ok(chan(channel)&&reg.get(channel).mode==='public'&&lang(language),'channel');
 ok(arr(x,60,p=>exact(p,['id','channel','category','language','title','body','assets','version'])&&p.channel===channel&&p.language===language&&id(p.id)&&id(p.category)&&str(p.title,120)&&str(p.body,1800)&&ver(p.version)&&arr(p.assets,6,a=>exact(a,['title','mime','size'])&&str(a.title,120)&&mime(a.mime)&&Number.isInteger(a.size))));return x
}
 async function fileInfo(f,purpose,crypt=root.crypto){ok(f&&mime(f.type)&&f.size<=contract.types[f.type].max&&(purpose!=='avatar'||f.type.startsWith('image/')&&f.size<=262144),'invalid_file');const bytes=await f.arrayBuffer();contract.inspect(f.type,[...new Uint8Array(bytes)]);const digest=[...new Uint8Array(await crypt.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');return {mime:f.type,bytes:f.size,sha256:digest}}
function create({enabled=false,publishableKey,fetch:transport=root.fetch,crypto:crypt=root.crypto}={}){
 ok(enabled===true&&/^sb_publishable_[\w-]{10,}$/.test(publishableKey||''),'disabled');let token=null,identity=null,expiry=0,epoch=0;
 function clear(){token=null;identity=null;expiry=0;epoch++}
 function active(){if(!token||Date.now()>=expiry){clear();throw Error('session_required')}return epoch}
 async function request(path,{method='POST',data,raw,headers={},auth=true,timeout=12000}={}){
  const e=auth?active():epoch,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{const response=await transport(origin+path,{method,headers:{apikey:publishableKey,Accept:'application/json',...(auth?{Authorization:'Bearer '+token}:{}),...(data!==undefined?{'Content-Type':'application/json'}:{}),...headers},body:data!==undefined?JSON.stringify(data):raw,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});ok(epoch===e,'session_changed');if(!response.ok){const err=Error(response.status===401||response.status===403?'denied':'request_rejected');err.status=response.status;err.definite=response.status>=400&&response.status<500&&![408,429].includes(response.status);if(auth&&response.status===401)clear();throw err}
  const result=response.status===204?null:await response.json();ok(epoch===e,'session_changed');return result;
  }finally{clearTimeout(timer)}
 }
 async function snapshot(){ok(identity&&id(identity.id),'session_required');try{const s=safeSnapshot(await request(rpc+'snapshot',{data:{}}),identity.id);identity={id:s.actor,role:s.role};return s}catch(e){if([401,403].includes(e.status)||e.message==='invalid_response')clear();throw e}}
 async function login(email,password){clear();const e=epoch;try{const t=await request('/auth/v1/token?grant_type=password',{auth:false,data:{email,password}});ok(epoch===e&&typeof t.access_token==='string'&&t.access_token.length>20&&Number.isFinite(t.expires_in)&&t.expires_in>0);token=t.access_token;expiry=Date.now()+t.expires_in*1000;const me=await request('/auth/v1/user',{method:'GET'});ok(id(me.id));identity={id:me.id};return await snapshot()}catch(e){clear();throw e}}
 async function logout(){const old=token;clear();if(old)await request('/auth/v1/logout?scope=local',{auth:false,headers:{Authorization:'Bearer '+old}})}
 async function read(channel,language){ok(chan(channel)&&reg.get(channel).mode==='public'&&lang(language),'channel');return safeRead(await request(rpc+'read',{auth:false,data:{p_channel:channel,p_language:language}}),channel,language)}

 async function change(op,target,expected,requestId,data={}){
  ok(identity,'session_required');
  const payload=changeRequest(op,target,expected,requestId,data);
  const r=await request(rpc+'change',{data:payload});
  return changeReceipt(r,identity.id,op,target,data)

 }
 async function fileInfoLocal(f,purpose){return fileInfo(f,purpose,crypt)}
 async function upload(file,title,channel,purpose,rights,reserveId,confirmId){
  const epochStart=active(),data={channel,purpose,title,...await fileInfoLocal(file,purpose),rights};ok(epoch===epochStart&&rights===true,'invalid_file');
  const r=await change('media.reserve',null,null,reserveId,data),s=await snapshot(),m=s.media.find(x=>x.id===r.id);ok(m&&safeMedia(m,s.actor)&&m.sha256===data.sha256&&m.bytes===data.bytes&&m.mime===data.mime&&m.channel===channel&&m.purpose===purpose&&m.path===r.path,'invalid_response');
  if(m.state==='confirmed')return {id:m.id,state:m.state,version:m.version};
  ok(m.state==='reserved'&&epoch===epochStart,'invalid_response');
  // One upload, no overwrite, no signed URL, no direct file download. If response is lost, confirm from reservation after checking metadata.
  await request('/storage/v1/object/'+bucket+'/'+m.path,{raw:file,headers:{'Content-Type':m.mime,'x-upsert':'false','Cache-Control':'no-store'},timeout:60000});
  ok(epoch===epochStart,'session_changed');
  return change('media.confirm',m.id,m.version,confirmId,{sha256:m.sha256});
 }
 return Object.freeze({login,logout,clear,snapshot,change,read,upload,fileInfo:fileInfoLocal,who:()=>identity&&Date.now()<expiry?{...identity}:null})
}
const api=Object.freeze({create,safeSnapshot,changeRequest,changeReceipt,safeRead,fileInfo,rules});if(typeof module==='object')module.exports=api;else root.EchoesSharedServer=api;
})(globalThis);
