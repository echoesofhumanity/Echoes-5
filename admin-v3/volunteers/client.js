(function(root){'use strict';
const PROJECT='https://nlawhidxubnmoxtcxbiq.supabase.co';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const departments=['institutional','projects','volunteers','citizenship','humanitarian','academy','media','tv','radio','social','stories','literature','recognition','market','collection','creator','digital_economy','library','partners','governance','meetings','contact','nexus'];
const rules={
'application.create':['draft',['alias','language','skills','availability','consent','notice_revision']],'application.save':[['draft','returned'],['alias','language','skills','availability','consent','notice_revision']],'application.submit':['submitted',['notice_revision']],'application.approve':['approved',['note']],'application.reject':['rejected',['note']],'application.return':['returned',['note']],'application.withdraw':['withdrawn',[]],
'member.activate':['active',['orientation']],'member.revoke':['revoked',[]],
'task.create':['assigned',['assignee','title','description','area']],'task.start':['in_progress',[]],'task.finish':['review',['note']],'task.accept':['done',['note']],'task.return':['in_progress',['note']],'task.cancel':['cancelled',[]],
'notice.create':['draft',['title','body','language']],'notice.publish':['published',[]],'notice.withdraw':['withdrawn',[]]};
const creates=['application.create','task.create','notice.create'];
const assert=(condition,key='invalid_response')=>{if(!condition)throw Error(key)};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const isUUID=x=>typeof x==='string'&&uuid.test(x);
const isVersion=x=>Number.isSafeInteger(x)&&x>0;
const str=(x,n,empty=false)=>typeof x==='string'&&x.length<=n&&(empty||x.trim().length>0);
const lang=x=>['en','tr','ru','de','es','fr','pt','zh','ar'].includes(x);
const area=x=>['community','education','media','technology','research','translation'].includes(x);
const isState=(r,states)=>states.includes(r.state);
const list=(v,n,check)=>{assert(Array.isArray(v)&&v.length<=n&&v.every(check)&&new Set(v.map(r=>r.id??r)).size===v.length);return v};
function safeIntake(s){
 assert(exact(s,['contract','workspace_available','intake_open','notice_revision','notices'])&&s.contract===1&&typeof s.workspace_available==='boolean'&&typeof s.intake_open==='boolean');
 if(s.intake_open)assert(s.workspace_available&&str(s.notice_revision,100)&&exact(s.notices,['en','tr','ru','de','es','fr','pt','zh','ar'])&&Object.values(s.notices).every(v=>str(v,12000)));
 else assert(s.notice_revision===null&&s.notices===null);
 return s;
}
async function availability(db){assert(db?.supabaseUrl===PROJECT,'session_required');return safeIntake(unwrap(await db.rpc('eoh_admin_v3_volunteers_intake_state')))}
function safeSnapshot(s,me,mode){
 assert(exact(s,['actor','role','leads','clusters','applications','members','tasks','notices','docs','events',...(mode==='applicant'?['intake']:[])])&&s.actor===me&&['applicant','lead'].includes(mode)&&s.role===mode);
 if(mode==='applicant')assert(safeIntake(s.intake).workspace_available);
 assert(Array.isArray(s.leads)&&s.leads.length===0);
 const rec=r=>isUUID(r.id)&&isVersion(r.version);
 list(s.clusters,500,r=>exact(r,['id','title','area','state','version','created_at','managed','department',...(mode==='lead'?['lead']:[])])&&rec(r)&&str(r.title,100)&&area(r.area)&&r.state==='active'&&Number.isFinite(Date.parse(r.created_at))&&departments.includes(r.department)&&r.managed===(mode==='lead')&&(mode!=='lead'||r.lead===me));
 const manages=c=>mode==='lead'&&s.clusters.some(r=>r.id===c&&r.managed);
 // Own historic records may refer to archived clusters not in the active-only projection.
 const clusterRef=r=>rec(r)&&isUUID(r.cluster);
 list(s.applications,500,r=>exact(r,['id','actor','cluster','state','alias','language','skills','availability','consent','notice_revision','review_note','version','created_at'])&&clusterRef(r)&&isUUID(r.actor)&&str(r.alias,60)&&lang(r.language)&&str(r.skills,500)&&str(r.availability,180)&&typeof r.consent==='boolean'&&str(r.notice_revision,100)&&str(r.review_note,500,true)&&Number.isFinite(Date.parse(r.created_at))&&isState(r,['draft','submitted','returned','approved','rejected','withdrawn'])&&(mode==='applicant'?r.actor===me:r.state!=='draft'&&manages(r.cluster)));
 list(s.members,500,r=>exact(r,['id','actor','cluster','application','state','version'])&&clusterRef(r)&&isUUID(r.actor)&&isUUID(r.application)&&isState(r,['orientation','active','revoked'])&&(mode==='applicant'?r.actor===me:manages(r.cluster)));
 const member=c=>s.clusters.some(r=>r.id===c&&r.state==='active')&&s.members.some(m=>m.cluster===c&&m.actor===me&&m.state==='active');
 list(s.tasks,500,r=>exact(r,['id','cluster','assignee','title','description','area','state','feedback','review_note','version'])&&clusterRef(r)&&isUUID(r.assignee)&&str(r.title,120)&&str(r.description,800)&&area(r.area)&&str(r.feedback,500,true)&&str(r.review_note,500,true)&&isState(r,['assigned','in_progress','review','done','cancelled'])&&(manages(r.cluster)||(member(r.cluster)&&r.assignee===me)));
 list(s.notices,500,r=>exact(r,['id','cluster','title','body','language','state','version'])&&clusterRef(r)&&str(r.title,120)&&str(r.body,1000)&&lang(r.language)&&isState(r,['draft','published','withdrawn'])&&(manages(r.cluster)||(member(r.cluster)&&r.state==='published')));
 assert(Array.isArray(s.docs)&&s.docs.length===0);
 list(s.events,300,r=>exact(r,['id','actor','cluster','operation','record_id','version','happened_at'])&&clusterRef(r)&&isUUID(r.actor)&&isUUID(r.record_id)&&Object.hasOwn(rules,r.operation)&&Number.isFinite(Date.parse(r.happened_at))&&(mode==='applicant'?r.actor===me:manages(r.cluster)));
 return s;
}
function changeRequest(op,id,version,requestId,data={}){
  assert(Object.hasOwn(rules,op)&&isUUID(requestId),'invalid_request');
  const create=creates.includes(op);assert(isUUID(id),'invalid_request');assert(create?version===null:isVersion(version),'invalid_request');
  assert(exact(data,rules[op][1]),'invalid_request');
  for(const [key,value] of Object.entries(data)){if(['consent','orientation'].includes(key))assert(typeof value==='boolean','invalid_request');else if(key==='assignee')assert(isUUID(value),'invalid_request');else if(key==='language')assert(lang(value),'invalid_request');else if(key==='area')assert(area(value),'invalid_request');else assert(str(value,({title:120,alias:60,skills:500,availability:180,note:500,description:800,body:1000,notice_revision:100})[key]||0),'invalid_request')}
  return {p_op:op,p_id:id,p_expected:version,p_request:requestId,p_data:data};
}
function changeReceipt(r,op,id,version){
 const create=creates.includes(op);
  assert(exact(r,['id','version','state','op'])&&r.op===op&&isUUID(r.id)&&[rules[op][0]].flat().includes(r.state)&&r.version===(create?1:version+1)&&(create||r.id===id));return r;
}

const unwrap=r=>{if(!r||r.error){const e=Error(r?.error?.code==='42501'?'denied':'request_rejected');e.definite=['42501','22023','22P02','23502','23503','23505','23514','40001','54000'].includes(r?.error?.code);e.status=r?.error?.code==='42501'?403:e.definite?400:0;throw e}return r.data};
async function open(db,mode){
 assert(db?.supabaseUrl===PROJECT&&['lead','applicant'].includes(mode),'session_required');
 let actor=null,closed=false,generation=0,writing=false;
 const close=()=>{closed=true;actor=null;generation++};
 async function check(){
  if(closed)throw Error('session_required');const g=generation;
  const session=unwrap(await db.auth.getSession())?.session,id=unwrap(await db.auth.getUser())?.user?.id;
  assert(isUUID(id)&&session?.user?.id===id&&(!actor||actor===id)&&g===generation,'session_changed');
  if(mode==='lead'){
   const levels=unwrap(await db.auth.mfa.getAuthenticatorAssuranceLevel()),p=unwrap(await db.rpc('eoh_admin_v3_volunteers_access_state'));
   assert(levels?.currentLevel==='aal2'&&p?.contract===1&&p.actor===id&&p.workspace==='volunteers'&&p.eligible===true&&p.authorized===true&&g===generation,'denied');
  }
  actor=id;return g;
 }
 async function read(g){
  const v=unwrap(await db.rpc('eoh_admin_v3_volunteers_snapshot',{p_mode:mode,p_expected_actor:actor}));
  assert(!closed&&g===generation,'session_changed');return safeSnapshot(v,actor,mode);
 }
 try{await read(await check())}catch(e){close();throw e}
 return Object.freeze({who:()=>closed?null:{actor,role:mode},close,
  async snapshot(){try{return await read(await check())}catch(e){close();throw e}},
  async change(op,id,version,requestId,data={}){
   if(closed||writing)throw Error('session_required');const input=changeRequest(op,id,version,requestId,data);
   writing=true;
   try{
    const g=await check();
    const v=await read(g);
    const own=['application.create','application.save','application.submit','application.withdraw','task.start','task.finish'].includes(op);
    assert((mode==='applicant')===own,'denied');
    if(['application.create','application.save','application.submit'].includes(op))assert(v.intake?.intake_open&&data.notice_revision===v.intake.notice_revision,'denied');
    const managed=cid=>v.clusters.some(c=>c.id===cid&&c.managed===true);
    if(mode==='lead'){
     const target=['task.create','notice.create'].includes(op)?id:op.startsWith('application.')?v.applications.find(x=>x.id===id)?.cluster:op.startsWith('member.')?v.members.find(x=>x.id===id)?.cluster:op.startsWith('task.')?v.tasks.find(x=>x.id===id)?.cluster:v.notices.find(x=>x.id===id)?.cluster;
     assert(managed(target),'denied');
    }else if(op==='application.create')assert(v.clusters.some(c=>c.id===id),'denied');
    else if(op.startsWith('application.'))assert(v.applications.some(x=>x.id===id&&x.actor===actor),'denied');
    else assert(v.tasks.some(x=>x.id===id&&x.assignee===actor),'denied');
    assert(!closed&&g===generation,'session_changed');
    const r=unwrap(await db.rpc('eoh_admin_v3_volunteers_change',{...input,p_mode:mode,p_expected_actor:actor}));
    assert(!closed&&g===generation,'session_changed');return changeReceipt(r,op,id,version);
   }catch(e){if(!e.definite||e.status===403)close();throw e}finally{writing=false}
  },
  async logout(){close();unwrap(await db.auth.signOut());}
 });
}
const api=Object.freeze({open,availability,safeIntake,safeSnapshot,changeRequest,changeReceipt});
if(typeof module==='object')module.exports=api;else root.EchoesVolunteerServer=api;
})(globalThis);
