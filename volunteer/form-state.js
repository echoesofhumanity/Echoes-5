(function(root){'use strict';
// Same-tab unfinished forms only. A stored draft is NEVER authorization or a completed operation.
const PREFIX='echoes.admin.form.v1:',LANG='echoes.language',TTL=30*60*1000;
const languages=['en','tr','ru','de','es','fr','pt','zh','ar'],memory=new Map();
const actorOk=a=>typeof a==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(a);
const keyOk=k=>typeof k==='string'&&k.length>0&&k.length<=420&&/^[a-zA-Z0-9_:/.-]+$/.test(k);
const storage=()=>{try{return root.sessionStorage}catch{return null}};
const read=(key)=>{try{const v=storage()?.getItem(key);if(v!==null&&v!==undefined)return v}catch{}return memory.get(key)||null};
const remove=key=>{memory.delete(key);try{storage()?.removeItem(key)}catch{}};
function keys(){const a=new Set(memory.keys());try{const s=storage();for(let i=0;s&&i<s.length;i++)a.add(s.key(i))}catch{}return [...a].filter(k=>typeof k==='string'&&k.startsWith(PREFIX))}
function clear(){for(const k of keys())remove(k)}
function purge(actor){for(const k of keys()){try{const v=JSON.parse(read(k));if(!v||Date.now()-v.at>TTL||!k.startsWith(PREFIX+actor+':'))remove(k)}catch{remove(k)}}}
function sanitize(value){const out=Object.create(null);if(!value||typeof value!=='object'||Array.isArray(value))return out;
 for(const [k,v] of Object.entries(value)){if(!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(k)||/password|secret|token|otp|consent|orientation/i.test(k))continue;
  if(typeof v==='string'&&v.length<=2000)out[k]=v;else if(typeof v==='boolean')out[k]=v;
 }return out;}
function scope(actor,workspace){
 if(!actorOk(actor)||!keyOk(workspace))return null;purge(actor);
 const base=PREFIX+actor+':'+workspace+':', full=k=>keyOk(k)?base+k:null;
 return Object.freeze({
  get(k){const id=full(k);if(!id)return {};try{const v=JSON.parse(read(id));if(!v||!Number.isFinite(v.at)||v.at>Date.now()+1000||Date.now()-v.at>TTL){remove(id);return {}}return sanitize(v.values)}catch{remove(id);return {}}},
  put(k,values){const id=full(k);if(!id)return;const value=JSON.stringify({at:Date.now(),values:sanitize(values)});memory.set(id,value);try{storage()?.setItem(id,value)}catch{}},
  drop(k){const id=full(k);if(id)remove(id)}
 });
}
let volatileLang=null;
function getLanguage(fallback='en'){let l;try{l=root.sessionStorage?.getItem(LANG)}catch{}if(languages.includes(l))return l;try{l=root.localStorage?.getItem(LANG)}catch{}return languages.includes(l)?l:languages.includes(volatileLang)?volatileLang:languages.includes(fallback)?fallback:'en'}
function setLanguage(v){if(!languages.includes(v))return;volatileLang=v;try{root.localStorage?.setItem(LANG,v)}catch{}try{root.sessionStorage?.setItem(LANG,v)}catch{}}
const api=Object.freeze({scope,clear,getLanguage,setLanguage});
if(typeof module==='object')module.exports=api;else root.EchoesFormState=api;
})(globalThis);
