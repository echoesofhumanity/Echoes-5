/* Strict synthetic module administration, separate from content and finance transactions. */
(function(root){'use strict';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const roles=Object.freeze({academy:['admin','instructor','student','registrar'],citizenship:['applicant','reviewer'],protection:['reporter','worker','publisher','coordinator'],projects:['owner','reviewer'],'civic.P32':['member','reviewer'],'civic.P33':['member','reviewer'],'civic.P34':['sender','agent']});
Object.values(roles).forEach(Object.freeze);
const all=[...Object.keys(roles),'commerce','creator'],scoped=m=>m==='protection'||m.startsWith('civic.'),bool=x=>typeof x==='boolean';
const civicScope=(m,s)=>typeof s==='string'&&(m==='civic.P34'?['general','partnership','media','academy'].includes(s):s==='board'||/^cluster-[a-z0-9][a-z0-9-]{0,39}$/.test(s));
const same=(a,b)=>a===b||Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>same(x,b[i]))||a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
const assert=(ok,msg='invalid_response')=>{if(!ok)throw Error(msg)};
function state(m,s){
 if(m==='commerce')return exact(s,['member','active','buy','review','wallet'])&&Object.values(s).every(bool);
 if(m==='creator')return exact(s,['editor','submit'])&&Object.values(s).every(bool);
 if(m.startsWith('civic.'))return exact(s,['grants'])&&Array.isArray(s.grants)&&s.grants.length<=50&&new Set(s.grants.map(g=>g.scope)).size===s.grants.length&&s.grants.every(g=>exact(g,['scope','role','active'])&&civicScope(m,g.scope)&&roles[m].includes(g.role)&&bool(g.active));
 if(!Object.hasOwn(roles,m))return false;
 const base=exact(s,m==='protection'?['role','active','blocked','scopes']:['role','active','blocked'])&&bool(s.active)&&bool(s.blocked)&&(s.role===null?!s.active:roles[m].includes(s.role));
 return base&&(m!=='protection'||Array.isArray(s.scopes)&&s.scopes.length<=3&&new Set(s.scopes).size===s.scopes.length&&s.scopes.every(x=>['P07','P08','P09'].includes(x))&&(!s.active||s.scopes.length>0));
}
function safeSnapshot(s,actor){
 assert(uuid(actor)&&exact(s,['actor','role','candidates','civic_scopes','events'])&&s.actor===actor&&s.role==='delegation_admin');
 assert(Array.isArray(s.candidates)&&s.candidates.length<=50&&new Set(s.candidates.map(c=>c.id)).size===s.candidates.length&&s.candidates.every(c=>exact(c,['id','label','modules'])&&uuid(c.id)&&c.id!==actor&&typeof c.label==='string'&&c.label.trim()&&c.label.length<=100&&exact(c.modules,all)&&all.every(m=>state(m,c.modules[m]))));
 assert(exact(s.civic_scopes,['P32','P33','P34'])&&Object.entries(s.civic_scopes).every(([k,v])=>Array.isArray(v)&&v.length<=50&&new Set(v).size===v.length&&v.every(x=>civicScope('civic.'+k,x))));
 assert(Array.isArray(s.events)&&s.events.length<=80&&s.events.every(e=>exact(e,['module','target','before','after','at'])&&Object.hasOwn(roles,e.module)&&uuid(e.target)&&state(e.module,e.before)&&state(e.module,e.after)&&Number.isFinite(Date.parse(e.at))));
 return s;
}
function changeRequest(m,target,request,expected,value){
 assert(Object.hasOwn(roles,m)&&uuid(target)&&uuid(request)&&state(m,expected)&&!expected.blocked,'invalid_request');
 assert(exact(value,scoped(m)?['role','scope']:['role'])&&[...roles[m],'none'].includes(value.role),'invalid_request');
 if(scoped(m))assert(value.role==='none'?value.scope==='':m==='protection'?['P07','P08','P09'].includes(value.scope):civicScope(m,value.scope),'invalid_request');
 return {p_module:m,p_target:target,p_request:request,p_expected:expected,p_value:value};
}
function receipt(x,m,target,request,expected,value){
 assert(exact(x,['module','target','request','before','after'])&&x.module===m&&x.target===target&&x.request===request&&same(x.before,expected)&&state(m,x.after)&&!same(x.before,x.after));
 let after=x.after;
 if(m.startsWith('civic.')){
   let old=expected.grants.map(g=>({...g,active:false}));if(value.role!=='none'){let found=old.find(g=>g.scope===value.scope);if(found)Object.assign(found,{role:value.role,active:true});else old.push({scope:value.scope,role:value.role,active:true});}
   old.sort((a,b)=>a.scope<b.scope?-1:a.scope>b.scope?1:0);assert(same(after,{grants:old}));
 }else {
   const want=value.role==='none'?{...expected,active:false}:{...expected,role:value.role,active:true,...(m==='protection'?{scopes:[value.scope]}:{})};assert(same(after,want));
 }
 return x;
}
const api=Object.freeze({roles,all,scoped,state,safeSnapshot,changeRequest,receipt});if(typeof module==='object')module.exports=api;else root.EchoesModuleDelegation=api;
})(globalThis);
