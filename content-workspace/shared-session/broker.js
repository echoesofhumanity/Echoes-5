/* Isolated staging session broker. One document, no persistent storage. */
(function(root){'use strict';
function create({origin='https://ymxpbkviadypsvahrqwt.supabase.co',key,transport=root.fetch,now=Date.now,allowWrites=false}={}){
if(origin!=='https://ymxpbkviadypsvahrqwt.supabase.co'||!/^sb_publishable_[\w-]{10,}$/.test(key||''))throw Error('disabled');
let token=null,actor=null,expiry=0,generation=0;const listeners=new Set();
function clear(){token=null;actor=null;expiry=0;generation++;for(const fn of listeners){try{fn()}catch{}}}
function active(){if(!token||now()>=expiry){clear();throw Error('session_required')}return generation}
async function call(path,{method='POST',data,bearer=null,raw,headers={},timeout=12000}={}){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeout);
 try{const r=await transport(origin+path,{method,headers:{apikey:key,Accept:'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{}),...(data!==undefined?{'Content-Type':'application/json'}:{}),...headers},body:data===undefined?raw:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:ctrl.signal});
 if(!r.ok){const e=Error('request_rejected');e.status=r.status;e.definite=r.status>=400&&r.status<500&&![408,429].includes(r.status);throw e}return r.status===204?null:await r.json()}finally{clearTimeout(timer)}
}
async function login(email,password){clear();const g=generation;try{const started=now();const t=await call('/auth/v1/token?grant_type=password',{data:{email,password}});if(g!==generation||typeof t?.access_token!=='string'||t.access_token.length<20||t.access_token.length>20000||!Number.isFinite(t.expires_in)||t.expires_in<=0)throw Error('invalid_session');const u=await call('/auth/v1/user',{method:'GET',bearer:t.access_token});if(g!==generation||now()>=started+t.expires_in*1000||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(u?.id||''))throw Error('invalid_identity');token=t.access_token;actor=u.id;expiry=started+t.expires_in*1000;return actor}catch(e){if(g===generation)clear();throw e}}
async function authorized(name,data){const g=active();try{const x=await call('/rest/v1/rpc/'+name,{data,bearer:token});if(g!==generation||now()>=expiry)throw Error('session_changed');return x}catch(e){if(g===generation&&e.status===401)clear();throw e}}
async function rpc(name,data={}){if(!/^eoh_stage_(academy|broadcast|shared)_snapshot$/.test(name))throw Error('invalid_rpc');return authorized(name,data)}
async function mutate(name,data){if(allowWrites!==true||!/^eoh_stage_(academy|broadcast|shared)_change$/.test(name))throw Error('invalid_rpc');return authorized(name,data)}
async function cmsPublicRead(data){const g=active();const result=await call('/rest/v1/rpc/eoh_stage_shared_read',{data});if(g!==generation||now()>=expiry)throw Error('session_changed');return result}
async function cmsStore(path,file){
 const g=active();
 if(allowWrites!==true||typeof path!=='string'||!path.startsWith(actor+'/')||!/^[-a-f0-9]{36}\/[-a-f0-9]{36}\.(png|jpg|webp|pdf|txt|mp3|mp4|vtt)$/.test(path)||!(file instanceof Blob)||file.size<4||file.size>1048576)throw Error('invalid_upload');
 try{await call('/storage/v1/object/eoh-stage-shared-synthetic/'+path,{bearer:token,raw:file,headers:{'Content-Type':file.type,'x-upsert':'false','Cache-Control':'no-store'},timeout:60000});if(g!==generation||now()>=expiry)throw Error('session_changed')}catch(e){if(g===generation&&e.status===401)clear();throw e}
}
async function logout(){const old=token;clear();if(old)await call('/auth/v1/logout?scope=local',{bearer:old})}
return Object.freeze({login,rpc,mutate,cmsPublicRead,cmsStore,logout,clear,identity:()=>{try{active();return actor}catch{return null}},onClear(fn){listeners.add(fn);return()=>listeners.delete(fn)}})}
const api=Object.freeze({create});if(typeof module==='object')module.exports=api;else root.EchoesSharedSession=api;
})(globalThis);
