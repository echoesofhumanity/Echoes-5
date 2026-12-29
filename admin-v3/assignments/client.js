/* Admin V3 central assignments: validate scoped server projections and exact actions. */
(function(root){'use strict';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const departments=Object.freeze(['radio','tv','academy','media','market','collection','citizenship','humanitarian','social','stories','literature','partners','nexus']);
const dept=x=>departments.includes(x), str=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x)), exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const requireOK=(x)=>{if(!x)throw Error('invalid_assignment_contract')};
const propKeys=['id','department','operation','cluster_id','title','proposed_lead','proposer','expected_version','state','submitted_at','reviewer','reviewed_at','reason'];
const okayProposal=p=>exact(p,propKeys)&&uuid(p.id)&&dept(p.department)&&['create','replace'].includes(p.operation)&&uuid(p.cluster_id)&&str(p.title,100)&&uuid(p.proposed_lead)&&uuid(p.proposer)&&p.proposed_lead!==p.proposer&&Number.isSafeInteger(p.expected_version)&&p.expected_version>=0&&(p.operation==='create'?p.expected_version===0:p.expected_version>0)&&['pending','approved','rejected','withdrawn'].includes(p.state)&&date(p.submitted_at)&&(p.reason===null||str(p.reason,500))&&(p.state==='pending'?p.reviewed_at===null&&p.reviewer===null:p.state==='withdrawn'?date(p.reviewed_at)&&p.reviewer===null:uuid(p.reviewer)&&p.reviewer!==p.proposer&&date(p.reviewed_at))&&(p.state!=='rejected'||str(p.reason,500));
const unique=(x,key)=>new Set(x.map(key)).size===x.length, array=x=>Array.isArray(x)&&x.length<=500;
function safeSnapshot(s,actor){
 requireOK(uuid(actor)&&exact(s,['actor','role','departments','candidates','people','proposals','clusters'])&&s.actor===actor&&['super_admin','department_admin','none'].includes(s.role));
 requireOK(array(s.departments)&&unique(s.departments,x=>x)&&s.departments.every(dept)&&(s.role==='department_admin'?s.departments.length>0:s.departments.length===0));
 const scope=d=>s.role==='super_admin'||s.departments.includes(d);
 requireOK(array(s.candidates)&&unique(s.candidates,x=>x.department+'/'+x.actor)&&s.candidates.every(x=>exact(x,['actor','department','label'])&&uuid(x.actor)&&x.actor!==actor&&dept(x.department)&&s.role==='department_admin'&&scope(x.department)&&str(x.label,100)));
 requireOK(array(s.proposals)&&unique(s.proposals,x=>x.id)&&s.proposals.every(x=>okayProposal(x)&&scope(x.department)));
 requireOK(array(s.clusters)&&unique(s.clusters,x=>x.id)&&s.clusters.every(x=>exact(x,['id','department','title','leader','version','approved_proposal','active'])&&uuid(x.id)&&dept(x.department)&&scope(x.department)&&str(x.title,100)&&uuid(x.leader)&&Number.isSafeInteger(x.version)&&x.version>0&&uuid(x.approved_proposal)&&typeof x.active==='boolean'));
 const visible=new Set(s.proposals.flatMap(p=>[p.proposer,p.proposed_lead,p.reviewer]).filter(Boolean));requireOK(array(s.people)&&unique(s.people,x=>x.actor)&&s.people.every(x=>exact(x,['actor','label'])&&uuid(x.actor)&&visible.has(x.actor)&&str(x.label,100)));if(s.role==='none')requireOK(!s.proposals.length&&!s.clusters.length&&!s.candidates.length&&!s.people.length);
 return s
}
function request(s,op,v){
 requireOK(s.role!=='none');
 if(op==='submit'){
  requireOK(s.role==='department_admin'&&exact(v,['id','department','operation','cluster','title','lead','version'])&&uuid(v.id)&&uuid(v.cluster)&&uuid(v.lead)&&v.lead!==s.actor&&s.departments.includes(v.department)&&s.candidates.some(c=>c.actor===v.lead&&c.department===v.department)&&str(v.title,100)&&['create','replace'].includes(v.operation)&&Number.isSafeInteger(v.version));
  const c=s.clusters.find(c=>c.id===v.cluster);
  requireOK(v.operation==='create'?!c&&v.version===0:!!c&&c.active&&c.department===v.department&&c.version===v.version&&c.title===v.title.trim()&&c.leader!==v.lead);
  requireOK(!s.proposals.some(p=>p.state==='pending'&&p.cluster_id===v.cluster&&p.id!==v.id));
  return {p_id:v.id,p_department:v.department,p_op:v.operation,p_cluster:v.cluster,p_title:v.title.trim(),p_lead:v.lead,p_version:v.version};
 }
 requireOK(op==='decide'&&exact(v,['id','decision','reason'])&&uuid(v.id)&&['approved','rejected','withdrawn'].includes(v.decision)&&(v.reason===null||str(v.reason,500))&&(v.decision!=='rejected'||str(v.reason,500)));
 const p=s.proposals.find(p=>p.id===v.id);
 requireOK(p&&p.state==='pending'&&(v.decision==='withdrawn'?s.role==='department_admin'&&p.proposer===s.actor:s.role==='super_admin'&&p.proposer!==s.actor&&p.proposed_lead!==s.actor));
 return {p_id:v.id,p_decision:v.decision,p_reason:v.reason===null?null:v.reason.trim()};
}
function receipt(s,op,input,output){
 requireOK(okayProposal(output)&&output.id===input.id);
 if(op==='submit')requireOK(output.state==='pending'&&output.proposer===s.actor&&output.department===input.department&&output.operation===input.operation&&output.cluster_id===input.cluster&&output.title===input.title.trim()&&output.proposed_lead===input.lead&&output.expected_version===input.version);
 else{const p=s.proposals.find(p=>p.id===input.id);requireOK(!!p&&['department','operation','cluster_id','title','proposed_lead','proposer','expected_version','submitted_at'].every(k=>p[k]===output[k])&&output.state===input.decision&&output.reason===(input.reason===null?null:input.reason.trim())&&(input.decision==='withdrawn'?output.reviewer===null:output.reviewer===s.actor));}
 return output
}
const api=Object.freeze({departments,safeSnapshot,request,receipt});if(typeof module==='object')module.exports=api;else root.EchoesSalkimAppointments=api;
})(globalThis);
