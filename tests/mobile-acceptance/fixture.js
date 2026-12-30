/* Isolated, in-memory fixture for browser acceptance only. Never ship this adapter. */
(()=>{
const ids=Object.fromEntries(['super','department','lead','volunteer','other','replacement'].map((k,i)=>[k,'10000000-0000-0000-0000-'+String(i+1).padStart(12,'0')]));
const labels=Object.fromEntries(Object.entries(ids).map(([k,v])=>[v,'TEST '+k]));
const lgs=['en','tr','de','es','fr','pt','ru','zh','ar'];
let s;
function reset(){s={actor:null,aal:'aal1',workspace:false,intake:false,assignments:[],proposals:[],clusters:[],events:[],applications:[],members:[],tasks:[],notices:[],workEvents:[],calls:[]}}
reset();
const clone=x=>JSON.parse(JSON.stringify(x)), uid=()=>crypto.randomUUID(),now=()=>new Date().toISOString();
const ok=data=>({data:clone(data),error:null}),deny=()=>({data:null,error:{code:'42501',message:'QA scope denied'}});
const require=(v)=>{if(!v)throw Error('QA forbidden')};
const role=()=>s.actor===ids.super?'super_admin':s.assignments.some(x=>x.kind==='department_admin'&&x.actor===s.actor&&x.active)?'department_admin':'none';
const deps=()=>s.assignments.filter(x=>x.kind==='department_admin'&&x.actor===s.actor&&x.active).map(x=>x.department);
const managed=()=>s.clusters.filter(c=>c.active&&c.leader===s.actor);
const canLead=()=>s.workspace&&managed().length>0;
const vis=c=>role()==='super_admin'||deps().includes(c.department);
const notice=()=>({contract:1,workspace_available:s.workspace,intake_open:s.workspace&&s.intake,notice_revision:s.workspace&&s.intake?'fixture-v1':null,notices:s.workspace&&s.intake?Object.fromEntries(lgs.map(l=>[l,'<script>TEST — synthetic privacy notice only</script>'])):null});
const member=(c,a)=>s.members.some(m=>m.cluster===c&&m.actor===a&&m.state==='active')&&s.clusters.some(x=>x.id===c&&x.active);
function counts(c){return {linked:s.workspace,pending_applications:s.applications.filter(a=>a.cluster===c&&a.state==='submitted').length,active_members:s.members.filter(a=>a.cluster===c&&a.state==='active').length,open_tasks:s.tasks.filter(a=>a.cluster===c&&['assigned','in_progress','review'].includes(a.state)).length,completed_tasks:s.tasks.filter(a=>a.cluster===c&&a.state==='done').length}}
function central(){
 const r=role(),p=s.proposals.filter(vis),personIds=[...new Set(p.flatMap(x=>[x.proposer,x.proposed_lead,x.reviewer]).filter(Boolean))];
 return {actor:s.actor,role:r,departments:r==='department_admin'?deps():[],candidates:r==='department_admin'?s.assignments.filter(a=>a.active&&a.kind==='candidate'&&deps().includes(a.department)&&a.actor!==s.actor).map(a=>({actor:a.actor,department:a.department,label:labels[a.actor]})):[],people:personIds.map(actor=>({actor,label:labels[actor]})),proposals:p,clusters:s.clusters.filter(vis).map(c=>({...c,work:counts(c.id)})),central:r==='super_admin'?{catalog:window.QACatalog,accounts:Object.entries(labels).filter(([a])=>a!==s.actor).map(([actor,label])=>({actor,label,eligible:true})),assignments:s.assignments,events:s.events}:null}
}
function work(mode){
 require(s.workspace&&s.actor&&['lead','applicant'].includes(mode));
 const lead=mode==='lead',m=managed();
 if(lead)require(s.aal==='aal2'&&m.length);
 const scope=c=>lead&&m.some(x=>x.id===c);
 const owner=a=>a.actor===s.actor;
 const v={actor:s.actor,role:mode,leads:[],clusters:s.clusters.filter(c=>c.active&&(!lead||scope(c.id))).map(c=>({id:c.id,title:c.title,area:'education',state:'active',version:c.version,created_at:'2026-12-30T00:00:00Z',managed:lead,department:c.department,...(lead?{lead:c.leader}:{})})),applications:s.applications.filter(a=>lead?scope(a.cluster)&&a.state!=='draft':owner(a)),members:s.members.filter(a=>lead?scope(a.cluster):owner(a)),tasks:s.tasks.filter(t=>lead?scope(t.cluster):t.assignee===s.actor&&member(t.cluster,s.actor)),notices:s.notices.filter(n=>lead?scope(n.cluster):n.state==='published'&&member(n.cluster,s.actor)),docs:[],events:s.workEvents.filter(x=>lead?scope(x.cluster)&&!s.applications.some(a=>a.id===x.record_id&&a.state==='draft'):x.actor===s.actor)};
 if(!lead)v.intake=notice();return v;
}
function centralChange(a){
 require(role()==='super_admin'&&s.aal==='aal2');
 const r=a.p_kind==='cluster_status'?s.clusters.find(x=>x.id===a.p_target):s.assignments.find(x=>x.kind===a.p_kind&&x.actor===a.p_target&&x.department===a.p_department);
 const before_state={active:r?.active??false,version:r?.version??0},after_state={active:a.p_active,version:a.p_expected+1};
 require(before_state.version===a.p_expected&&before_state.active!==a.p_active);
 if(r)Object.assign(r,after_state);else s.assignments.push({kind:a.p_kind,department:a.p_department,actor:a.p_target,...after_state});
 const e={request_id:a.p_request,actor:s.actor,kind:a.p_kind,department:a.p_department,target:a.p_target,expected:a.p_expected,requested_active:a.p_active,reason:a.p_reason,before_state,after_state,at:now()};s.events.push(e);return e;
}
function proposal(a){
 require(role()==='department_admin'&&s.aal==='aal2'&&deps().includes(a.p_department)&&s.assignments.some(x=>x.kind==='candidate'&&x.active&&x.actor===a.p_lead&&x.department===a.p_department));
 const p={id:a.p_id,department:a.p_department,operation:a.p_op,cluster_id:a.p_cluster,title:a.p_title,proposed_lead:a.p_lead,proposer:s.actor,expected_version:a.p_version,state:'pending',submitted_at:now(),reviewer:null,reviewed_at:null,reason:null};s.proposals.push(p);return p;
}
function decide(a){
 const p=s.proposals.find(x=>x.id===a.p_id);require(p&&p.state==='pending'&&s.aal==='aal2');require(a.p_decision==='withdrawn'?role()==='department_admin'&&p.proposer===s.actor:role()==='super_admin'&&p.proposer!==s.actor&&p.proposed_lead!==s.actor);
 Object.assign(p,{state:a.p_decision,reviewer:a.p_decision==='withdrawn'?null:s.actor,reviewed_at:now(),reason:a.p_reason});
 if(p.state==='approved'){if(p.operation==='create')s.clusters.push({id:p.cluster_id,department:p.department,title:p.title,leader:p.proposed_lead,version:1,approved_proposal:p.id,active:true});else Object.assign(s.clusters.find(x=>x.id===p.cluster_id),{leader:p.proposed_lead,version:p.expected_version+1,approved_proposal:p.id})}
 return p;
}
function change(a){
 const op=a.p_op,d=a.p_data,v=work(a.p_mode),lead=a.p_mode==='lead';
 require(a.p_expected_actor===s.actor);
 const [kind,action]=op.split('.');
 const self=['application.create','application.save','application.submit','application.withdraw','task.start','task.finish'].includes(op);
 require(lead!==self);
 if(['application.create','application.save','application.submit'].includes(op))require(s.intake&&d.notice_revision==='fixture-v1');
 let table={application:s.applications,member:s.members,task:s.tasks,notice:s.notices}[kind],r=table.find(x=>x.id===a.p_id);
 if(action==='create'){
  const c=v.clusters.find(x=>x.id===a.p_id);require(c);
  r={id:uid(),cluster:c.id,version:1};
  if(kind==='application')Object.assign(r,{actor:s.actor,state:'draft',...d,review_note:'',created_at:now()});
  if(kind==='task'){require(lead&&member(c.id,d.assignee));Object.assign(r,{...d,state:'assigned',feedback:'',review_note:''})}
  if(kind==='notice')Object.assign(r,{...d,state:'draft'});
  table.push(r);
 }else{
  require(r&&r.version===a.p_expected&&v[{application:'applications',member:'members',task:'tasks',notice:'notices'}[kind]].some(x=>x.id===r.id));
  if(op==='application.save')Object.assign(r,d,{version:r.version+1});
  else{
   const map={'application.submit':'submitted','application.approve':'approved','application.reject':'rejected','application.return':'returned','application.withdraw':'withdrawn','member.activate':'active','member.revoke':'revoked','task.start':'in_progress','task.finish':'review','task.accept':'done','task.return':'in_progress','task.cancel':'cancelled','notice.publish':'published','notice.withdraw':'withdrawn'};
   if(op==='application.submit')require(r.consent&&r.notice_revision===d.notice_revision);
   r.state=map[op];r.version++;
   if(kind==='application'&&d.note)r.review_note=d.note;
   if(op==='application.approve')s.members.push({id:uid(),actor:r.actor,cluster:r.cluster,application:r.id,state:'orientation',version:1});
   if(op==='task.finish')r.feedback=d.note;
   if(op==='task.accept')r.review_note=d.note;
   if(op==='application.withdraw'){for(const m of s.members.filter(m=>m.application===r.id)){m.state='revoked';m.version++}}
  }
 }
 s.workEvents.push({id:uid(),actor:s.actor,cluster:r.cluster,operation:op,record_id:r.id,version:r.version,happened_at:now()});
 return {id:r.id,version:r.version,state:r.state,op};
}
function bind(w){
 const hooks=[];
 function session(){return s.actor?{user:{id:s.actor}}:null}
 function notify(e){for(const f of hooks)f(e,session())}
 return {supabaseUrl:'https://nlawhidxubnmoxtcxbiq.supabase.co',auth:{getSession:async()=>ok({session:session()}),getUser:async()=>s.actor?ok({user:{id:s.actor}}):deny(),signInWithPassword:async({email,password})=>{require(email==='volunteer@example.invalid'&&password==='fixture-only');s.actor=ids.volunteer;s.aal='aal1';notify('SIGNED_IN');return ok({session:session()})},signOut:async()=>{s.actor=null;notify('SIGNED_OUT');return ok({})},onAuthStateChange:f=>{hooks.push(f);return {data:{subscription:{unsubscribe(){}}}}},mfa:{getAuthenticatorAssuranceLevel:async()=>ok({currentLevel:s.aal,nextLevel:'aal2'}),listFactors:async()=>ok({all:[],totp:[]})}},
 rpc:async(n,a)=>{s.calls.push({name:n,op:a?.p_op,actor:s.actor});try{
  const status=(workspace,eligible)=>({contract:1,actor:s.actor,eligible,authorized:eligible&&s.aal==='aal2',...(workspace?{workspace}:{})});
  switch(n){
   case 'eoh_admin_v3_access_state':return ok(status('',s.actor===ids.super));
   case 'eoh_admin_v3_appointments_access_state':return ok(status('appointments',role()!=='none'));
   case 'eoh_admin_v3_volunteers_access_state':return ok(status('volunteers',canLead()));
   case 'eoh_admin_v3_appointments_capability':return ok({contract:1,actor:s.actor,enabled:role()!=='none'&&s.aal==='aal2',role:role()});
   case 'eoh_admin_v3_appointments_snapshot':require(role()!=='none'&&s.aal==='aal2');return ok(central());
   case 'eoh_admin_v3_appointments_change':return ok(centralChange(a));
   case 'eoh_admin_v3_salkim_submit':return ok(proposal(a));
   case 'eoh_admin_v3_salkim_decide':return ok(decide(a));
   case 'eoh_admin_v3_volunteers_intake_state':return ok(notice());
   case 'eoh_admin_v3_volunteers_snapshot':require(a.p_expected_actor===s.actor);return ok(work(a.p_mode));
   case 'eoh_admin_v3_volunteers_change':return ok(change(a));
   default:return deny()
  }
 }catch{return deny()}}}
}
window.EchoesMobileQA={ids,bind,reset,login:(k,aal='aal2')=>{s.actor=k?ids[k]:null;s.aal=aal},service:(workspace,intake)=>{s.workspace=workspace;s.intake=intake},inspect:()=>clone(s)};
})();
