/* Strict adapter for isolated administrative assignments; no tokens or direct network. */
(function(root){'use strict';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const str=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const roles=['editor','publisher'],codes=['P10','P11','P12','P16','P17','P19','P21','P23','P24','P25','P31','P35'];
const sections=Object.freeze({academy:['P10','P11','P12'],P16:['P16'],P17:['P17'],P19:['P19'],P21:['P21'],P23:['P23'],P24:['P24'],P25:['P25'],P31:['P31'],P35:['P35'],none:[]});
Object.values(sections).forEach(Object.freeze);
const ops=['scope.set','lead.set','cluster.assign'],leads=['none','lead','lead_off','applicant','coordinator'];
const assert=(condition,key='invalid_response')=>{if(!condition)throw Error(key)};
const state=s=>exact(s,['role','scopes','lead','active_clusters'])&&roles.includes(s.role)&&Array.isArray(s.scopes)&&s.scopes.length<=12&&new Set(s.scopes).size===s.scopes.length&&s.scopes.every(x=>codes.includes(x))&&leads.includes(s.lead)&&Number.isSafeInteger(s.active_clusters)&&s.active_clusters>=0&&s.active_clusters<=12;
const clusterState=s=>exact(s,['lead','version'])&&uuid(s.lead)&&Number.isSafeInteger(s.version)&&s.version>0;
const same=(a,b)=>a===b||Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>same(x,b[i]))||a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
function changeRequest(op,target,request,expected,value){
 assert(ops.includes(op)&&uuid(target)&&uuid(request)&&((op==='cluster.assign')?clusterState(expected):state(expected)),'invalid_request');
 if(op==='scope.set')assert(exact(value,['role','section'])&&roles.includes(value.role)&&Object.hasOwn(sections,value.section)&&(value.section!=='none'||expected.role===value.role),'invalid_request');
 if(op==='lead.set')assert(exact(value,['active'])&&typeof value.active==='boolean'&&['none','lead','lead_off'].includes(expected.lead)&&(!value.active?expected.lead==='lead'&&expected.active_clusters===0:expected.lead!=='lead'),'invalid_request');
 if(op==='cluster.assign')assert(exact(value,['lead'])&&uuid(value.lead)&&value.lead!==expected.lead,'invalid_request');
 return {p_op:op,p_target:target,p_request:request,p_expected:expected,p_value:value};
}
function receipt(x,op,target,request,expected,value){
 assert(exact(x,['op','target','request','before','after'])&&x.op===op&&x.target===target&&x.request===request&&same(x.before,expected));
 const after=op==='scope.set'?{...expected,role:value.role,scopes:sections[value.section]}:op==='lead.set'?{...expected,lead:value.active?'lead':'lead_off'}:{lead:value.lead,version:expected.version+1};
 assert(same(x.after,after)&&!same(x.before,x.after));return x
}
function safeSnapshot(s,actor){
 assert(uuid(actor)&&exact(s,['actor','role','candidates','clusters','events'])&&s.actor===actor&&s.role==='delegation_admin');
 assert(Array.isArray(s.candidates)&&s.candidates.length<=50&&new Set(s.candidates.map(c=>c.id)).size===s.candidates.length&&s.candidates.every(c=>exact(c,['id','label','state'])&&uuid(c.id)&&c.id!==actor&&str(c.label,100)&&state(c.state)));
 assert(Array.isArray(s.clusters)&&s.clusters.length<=12&&new Set(s.clusters.map(c=>c.id)).size===s.clusters.length&&s.clusters.every(c=>exact(c,['id','title','lead','version'])&&uuid(c.id)&&str(c.title,100)&&clusterState({lead:c.lead,version:c.version})));
 assert(Array.isArray(s.events)&&s.events.length<=80&&s.events.every(e=>exact(e,['op','target','before','after','at'])&&ops.includes(e.op)&&uuid(e.target)&&typeof e.at==='string'&&Number.isFinite(Date.parse(e.at))&&(e.op==='cluster.assign'?clusterState(e.before)&&clusterState(e.after):state(e.before)&&state(e.after))));
 return s
}
const api=Object.freeze({sections,changeRequest,receipt,safeSnapshot});if(typeof module==='object')module.exports=api;else root.EchoesDelegation=api;
})(globalThis);
