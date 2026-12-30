/* Admin V3 central assignments: validate scoped server projections and exact actions. */
(function(root){'use strict';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const departments=Object.freeze(['institutional','projects','volunteers','citizenship','humanitarian','academy','media','tv','radio','social','stories','literature','recognition','market','collection','creator','digital_economy','library','partners','governance','meetings','contact','nexus']);
const dept=x=>departments.includes(x), str=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x)), exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const requireOK=(x)=>{if(!x)throw Error('invalid_assignment_contract')};
const propKeys=['id','department','operation','cluster_id','title','proposed_lead','proposer','expected_version','state','submitted_at','reviewer','reviewed_at','reason'];
const okayProposal=p=>exact(p,propKeys)&&uuid(p.id)&&dept(p.department)&&['create','replace'].includes(p.operation)&&uuid(p.cluster_id)&&str(p.title,100)&&uuid(p.proposed_lead)&&uuid(p.proposer)&&p.proposed_lead!==p.proposer&&Number.isSafeInteger(p.expected_version)&&p.expected_version>=0&&(p.operation==='create'?p.expected_version===0:p.expected_version>0)&&['pending','approved','rejected','withdrawn'].includes(p.state)&&date(p.submitted_at)&&(p.reason===null||str(p.reason,500))&&(p.state==='pending'?p.reviewed_at===null&&p.reviewer===null:p.state==='withdrawn'?date(p.reviewed_at)&&p.reviewer===null:uuid(p.reviewer)&&p.reviewer!==p.proposer&&p.reviewer!==p.proposed_lead&&date(p.reviewed_at))&&(p.state!=='rejected'||str(p.reason,500));
const centralKinds=['department_admin','candidate','cluster_status'];
const stateKeys=['active','version'],validState=e=>exact(e,stateKeys)&&typeof e.active==='boolean'&&Number.isSafeInteger(e.version)&&e.version>=0&&(e.version>0||!e.active);
const eventKeys=['request_id','actor','kind','department','target','expected','requested_active','reason','before_state','after_state','at'];
const validEvent=e=>exact(e,eventKeys)&&uuid(e.request_id)&&uuid(e.actor)&&centralKinds.includes(e.kind)&&dept(e.department)&&uuid(e.target)&&Number.isSafeInteger(e.expected)&&e.expected>=0&&typeof e.requested_active==='boolean'&&str(e.reason,500)&&validState(e.before_state)&&validState(e.after_state)&&e.before_state.version===e.expected&&e.after_state.version===e.expected+1&&e.before_state.active!==e.after_state.active&&e.requested_active===e.after_state.active&&date(e.at);
const unique=(x,key)=>new Set(x.map(key)).size===x.length, array=x=>Array.isArray(x)&&x.length<=500;
function safeCentral(c,actor){
 requireOK(exact(c,['catalog','accounts','assignments','events'])&&Array.isArray(c.catalog)&&c.catalog.length===departments.length+1&&unique(c.catalog,x=>x.code));
 requireOK(c.catalog.every(d=>exact(d,['code','label','areas','assignable'])&&([...departments,'central_admin'].includes(d.code))&&str(d.label,100)&&Array.isArray(d.areas)&&d.areas.length>0&&d.areas.every(x=>/^P(?:0[1-9]|[12][0-9]|3[0-8])$/.test(x))&&typeof d.assignable==='boolean'&&d.assignable===(d.code!=='central_admin')));
 const areas=c.catalog.flatMap(d=>d.areas);requireOK(areas.length===38&&new Set(areas).size===38);
 requireOK(array(c.accounts)&&unique(c.accounts,x=>x.actor)&&c.accounts.every(x=>exact(x,['actor','label','eligible'])&&uuid(x.actor)&&x.actor!==actor&&str(x.label,100)&&typeof x.eligible==='boolean'));
 requireOK(array(c.assignments)&&unique(c.assignments,x=>x.kind+'/'+x.department+'/'+x.actor)&&c.assignments.every(x=>exact(x,['kind','department','actor','active','version'])&&['department_admin','candidate'].includes(x.kind)&&dept(x.department)&&c.accounts.some(y=>y.actor===x.actor)&&typeof x.active==='boolean'&&Number.isSafeInteger(x.version)&&x.version>0));
 requireOK(unique(c.assignments.filter(x=>x.kind==='department_admin'&&x.active),x=>x.actor));
 requireOK(array(c.events)&&c.events.length<=80&&unique(c.events,x=>x.request_id)&&c.events.every(validEvent));
 return c;
}
function safeSnapshot(s,actor){
 requireOK(uuid(actor)&&exact(s,['actor','role','departments','candidates','people','proposals','clusters','central'])&&s.actor===actor&&['super_admin','department_admin','none'].includes(s.role));
 requireOK(array(s.departments)&&unique(s.departments,x=>x)&&s.departments.every(dept)&&(s.role==='department_admin'?s.departments.length>0:s.departments.length===0));
 const scope=d=>s.role==='super_admin'||s.departments.includes(d);
 requireOK(array(s.candidates)&&unique(s.candidates,x=>x.department+'/'+x.actor)&&s.candidates.every(x=>exact(x,['actor','department','label'])&&uuid(x.actor)&&x.actor!==actor&&dept(x.department)&&s.role==='department_admin'&&scope(x.department)&&str(x.label,100)));
 requireOK(array(s.proposals)&&unique(s.proposals,x=>x.id)&&s.proposals.every(x=>okayProposal(x)&&scope(x.department)));
 requireOK(array(s.clusters)&&unique(s.clusters,x=>x.id)&&s.clusters.every(x=>exact(x,['id','department','title','leader','version','approved_proposal','active',...(Object.hasOwn(x,'work')?['work']:[])])&&uuid(x.id)&&dept(x.department)&&scope(x.department)&&str(x.title,100)&&uuid(x.leader)&&Number.isSafeInteger(x.version)&&x.version>0&&uuid(x.approved_proposal)&&typeof x.active==='boolean'&&(!Object.hasOwn(x,'work')||(exact(x.work,['linked','pending_applications','active_members','open_tasks','completed_tasks'])&&typeof x.work.linked==='boolean'&&['pending_applications','active_members','open_tasks','completed_tasks'].every(k=>Number.isSafeInteger(x.work[k])&&x.work[k]>=0)))));
 const visible=new Set(s.proposals.flatMap(p=>[p.proposer,p.proposed_lead,p.reviewer]).filter(Boolean));requireOK(array(s.people)&&unique(s.people,x=>x.actor)&&s.people.every(x=>exact(x,['actor','label'])&&uuid(x.actor)&&visible.has(x.actor)&&str(x.label,100)));if(s.role==='none')requireOK(!s.proposals.length&&!s.clusters.length&&!s.candidates.length&&!s.people.length);
 if(s.role==='super_admin')safeCentral(s.central,actor);else requireOK(s.central===null);
 return s
}
function request(s,op,v){
 requireOK(s.role!=='none');
 if(op==='central'){
  requireOK(s.role==='super_admin'&&s.central&&exact(v,['kind','department','target','active','expected','request','reason'])&&centralKinds.includes(v.kind)&&dept(v.department)&&s.central.catalog.some(d=>d.code===v.department&&d.assignable)&&uuid(v.target)&&v.target!==s.actor&&uuid(v.request)&&typeof v.active==='boolean'&&Number.isSafeInteger(v.expected)&&v.expected>=0&&str(v.reason,500));
  const c=s.central,snapshot=v.kind==='cluster_status'?s.clusters.find(x=>x.id===v.target&&x.department===v.department):c.assignments.find(x=>x.kind===v.kind&&x.actor===v.target&&x.department===v.department);
  requireOK((snapshot?.version||0)===v.expected&&(snapshot?.active||false)!==v.active);
  if(v.kind==='cluster_status'){requireOK(!!snapshot);if(v.active)requireOK(c.assignments.some(x=>x.kind==='candidate'&&x.department===v.department&&x.actor===snapshot.leader&&x.active)&&s.proposals.some(p=>p.id===snapshot.approved_proposal&&p.state==='approved'&&p.proposed_lead===snapshot.leader&&p.cluster_id===snapshot.id));}
  else{
   const account=c.accounts.find(x=>x.actor===v.target);requireOK(account&&(!v.active||account.eligible));
   if(v.active)requireOK(!c.assignments.some(x=>x.kind==='department_admin'&&x.actor===v.target&&x.department!==v.department&&x.active));
   if(v.kind==='department_admin'&&v.active)requireOK(!s.clusters.some(x=>x.leader===v.target&&x.department!==v.department&&x.active));
   if(v.kind==='candidate'&&!v.active)requireOK(!s.clusters.some(x=>x.leader===v.target&&x.department===v.department&&x.active));
  }
  return {p_kind:v.kind,p_department:v.department,p_target:v.target,p_active:v.active,p_expected:v.expected,p_request:v.request,p_reason:v.reason.trim()};
 }
 if(op==='submit'){
  requireOK(s.role==='department_admin'&&exact(v,['id','department','operation','cluster','title','lead','version'])&&uuid(v.id)&&uuid(v.cluster)&&uuid(v.lead)&&v.lead!==s.actor&&s.departments.includes(v.department)&&s.candidates.some(c=>c.actor===v.lead&&c.department===v.department)&&str(v.title,100)&&['create','replace'].includes(v.operation)&&Number.isSafeInteger(v.version));
  const c=s.clusters.find(c=>c.id===v.cluster);
  requireOK(v.operation==='create'?!c&&v.version===0:!!c&&c.department===v.department&&c.version===v.version&&c.title===v.title.trim()&&c.leader!==v.lead);
  requireOK(!s.proposals.some(p=>p.state==='pending'&&p.cluster_id===v.cluster&&p.id!==v.id));
  return {p_id:v.id,p_department:v.department,p_op:v.operation,p_cluster:v.cluster,p_title:v.title.trim(),p_lead:v.lead,p_version:v.version};
 }
 requireOK(op==='decide'&&exact(v,['id','decision','reason'])&&uuid(v.id)&&['approved','rejected','withdrawn'].includes(v.decision)&&(v.reason===null||str(v.reason,500))&&(v.decision!=='rejected'||str(v.reason,500)));
 const p=s.proposals.find(p=>p.id===v.id);
 requireOK(p&&p.state==='pending'&&(v.decision==='withdrawn'?s.role==='department_admin'&&p.proposer===s.actor:s.role==='super_admin'&&p.proposer!==s.actor&&p.proposed_lead!==s.actor));
 return {p_id:v.id,p_decision:v.decision,p_reason:v.reason===null?null:v.reason.trim()};
}
function receipt(s,op,input,output){
 if(op==='central'){
  requireOK(validEvent(output)&&output.request_id===input.request&&output.actor===s.actor&&output.kind===input.kind&&output.department===input.department&&output.target===input.target&&output.expected===input.expected&&output.requested_active===input.active&&output.reason===input.reason.trim());return output;
 }
 requireOK(okayProposal(output)&&output.id===input.id);
 if(op==='submit')requireOK(output.state==='pending'&&output.proposer===s.actor&&output.department===input.department&&output.operation===input.operation&&output.cluster_id===input.cluster&&output.title===input.title.trim()&&output.proposed_lead===input.lead&&output.expected_version===input.version);
 else{const p=s.proposals.find(p=>p.id===input.id);requireOK(!!p&&['department','operation','cluster_id','title','proposed_lead','proposer','expected_version','submitted_at'].every(k=>p[k]===output[k])&&output.state===input.decision&&output.reason===(input.reason===null?null:input.reason.trim())&&(input.decision==='withdrawn'?output.reviewer===null:output.reviewer===s.actor));}
 return output
}
const api=Object.freeze({departments,safeSnapshot,request,receipt});if(typeof module==='object')module.exports=api;else root.EchoesSalkimAppointments=api;
})(globalThis);
