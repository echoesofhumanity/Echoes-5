/* Isolated shared-session adapters; server authorization remains authoritative. */
(function(root){'use strict';
function create(broker,academy,broadcast,{allowWrites=false,cms=null,volunteers=null,delegation=null,moduleDelegation=null,sectionScopes=null,salkim=null}={}){
let epoch=0;const unsubscribe=broker.onClear(()=>{epoch++});
function validator(section){const v=section==='academy'?academy:section==='broadcast'?broadcast:['shared','identity'].includes(section)?cms:section==='volunteers'?volunteers:section==='delegation'?delegation:section==='module_delegation'?moduleDelegation:section==='section_admin'?sectionScopes?.admin:section==='section_catalog'?sectionScopes?.manager:section==='salkim'?salkim:null;if(!v)throw Error('invalid_section');return v}
function guard(){const actor=broker.identity(),g=epoch;if(!actor)throw Error('session_required');return ()=>{if(g!==epoch||broker.identity()!==actor)throw Error('session_changed');return actor}}
async function read(section){const check=guard(),v=validator(section);const result=section==='salkim'?await broker.salkimSnapshot():section==='volunteers'&&typeof broker.volunteerSnapshot==='function'?await broker.volunteerSnapshot():await broker.rpc('eoh_stage_'+(section==='identity'?'shared':section)+'_snapshot');const snapshot=v.safeSnapshot(result,check(),section==='volunteers'&&broker.mfa?{scoped:true}:undefined);if(section==='salkim'&&snapshot.role==='none')throw Error('assignment_denied');if(section==='shared'&&snapshot.role==='identity_admin')throw Error('identity_management_deferred');if(section==='identity'){return {...snapshot,categories:[],items:[],media:snapshot.media.filter(m=>m.purpose==='avatar'),events:snapshot.events.filter(e=>e.op.startsWith('role.')||e.op==='identity.disable'||e.op==='profile.save'||snapshot.media.some(m=>m.purpose==='avatar'&&m.id===e.target))}}return snapshot}
const protectedPublication=['P23','P24','P25','P31','P35'],roleChannels=['P10','P11','P12','P16','P17','P19','P21','P23','P24','P25','P31','P35'],deny=()=>Object.assign(Error('operation_denied'),{definite:true,confirmedRejected:true});
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;

async function write(section,...args){
 if(allowWrites!==true)throw Error('read_only');
 const check=guard(),v=validator(section),frozenArgs=structuredClone(args);
 if(section==='salkim'){
  const [op,input]=frozenArgs,s=await read('salkim');check();
  let data;try{data=v.request(s,op,input)}catch(e){e.definite=true;throw e}
  const result=await broker.salkimChange(op,data);check();return v.receipt(s,op,input,result);
 }
 if(section==='identity'){
  const [op,target,expected,requestId,values={}]=frozenArgs,s=await read('identity'),me=check();
  if(op==='role.request'){
   if(!['member','editor'].includes(s.role)||!roleChannels.includes(values.channel)||s.scopes.includes(values.channel)||!text(values.reason,300)||s.requests.some(q=>q.channel===values.channel&&q.state==='pending'))throw deny();
  }else if(op==='role.decide'){
   const q=s.requests.find(q=>q.id===target&&q.owner!==me&&q.state==='pending'&&q.version===expected),r=s.roles.find(r=>r.actor===q?.owner&&r.active&&['member','editor'].includes(r.role));
   // Only initial editor enrollment here. Existing section transfers are handled by Super Admin scope.set.
   if(s.role!=='identity_admin'||!q||!r||!roleChannels.includes(q.channel)||typeof values.accept!=='boolean'||!text(values.note,300)||values.accept&&r.scopes.length!==0)throw deny();
  }else if(op==='role.revoke'||op==='identity.disable'){
   const r=s.roles.find(r=>r.actor===target&&r.actor!==me&&r.active&&['member','editor','publisher'].includes(r.role));if(s.role!=='identity_admin'||!r||op==='role.revoke'&&(r.role!=='editor'||!r.scopes.includes(values.channel)))throw deny();
  }else if(op==='profile.save'||['media.confirm','media.release','media.withdraw'].includes(op)){
   if(s.role==='identity_admin'||op==='profile.save'&&(expected!==(s.profile?.version||0)||values.avatar!==null&&!s.media.some(m=>m.id===values.avatar&&m.state==='confirmed'))||op!=='profile.save'&&!s.media.some(m=>m.id===target&&m.version===expected&&m.purpose==='avatar'))throw deny();
  }else throw deny();
  let payload;try{payload=v.changeRequest(op,target,expected,requestId,values)}catch(e){e.definite=true;throw e}
  const result=await broker.mutate('eoh_stage_shared_change',payload);return v.changeReceipt(result,check(),op,target,values);
 }
 if(section==='shared'){
  const [op,target,expected,requestId,values={}]=frozenArgs;
  const allowed=['category.create','category.archive','media.confirm','media.release','media.withdraw','content.create','content.save','content.submit','content.approve','content.return','content.reject','content.publish','content.withdraw','content.revise','content.archive','profile.save'];
  if(!allowed.includes(op))throw Object.assign(Error('operation_denied'),{definite:true});
  const snapshot=await read(section);check();
  const roleOps={publisher:['category.create','category.archive','content.approve','content.return','content.reject','content.publish','content.withdraw'],editor:['media.confirm','media.release','media.withdraw','content.create','content.save','content.submit','content.revise','content.archive'],member:[]};
  if(op!=='profile.save'&&!(roleOps[snapshot.role]||[]).includes(op)&&!(op.startsWith('media.')&&snapshot.media.some(m=>m.id===target&&m.purpose==='avatar')))throw Object.assign(Error('role_denied'),{definite:true});
  if(op==='content.publish'&&snapshot.items.some(x=>x.id===target&&protectedPublication.includes(x.channel)))throw deny();
  if(values.channel&&!snapshot.scopes.includes(values.channel))throw Object.assign(Error('channel_denied'),{definite:true});
  if(target&&!([...snapshot.categories,...snapshot.items,...snapshot.media].some(x=>x.id===target)))throw Object.assign(Error('target_denied'),{definite:true});
  let payload;try{payload=v.changeRequest(op,target,expected,requestId,values)}catch(e){e.definite=true;throw e}
  const result=await broker.mutate('eoh_stage_shared_change',payload);return v.changeReceipt(result,check(),op,target,values)
 }
 if(section==='section_admin'){
  const [f,target,request,expected,value]=frozenArgs;
  if(target===check())throw Object.assign(Error('self_denied'),{definite:true});
  let payload;try{payload=v.changeRequest(...frozenArgs)}catch(e){e.definite=true;throw e}
  const result=await broker.mutate('eoh_stage_section_admin_change',payload);check();
  return v.receipt(result,f,expected,value)
 }
 if(section==='section_catalog'){
  const [product,request,version,published]=frozenArgs;
  let payload;try{payload=v.changeRequest(...frozenArgs)}catch(e){e.definite=true;throw e}
  const result=await broker.mutate('eoh_stage_section_catalog_change',payload);check();
  return v.receipt(result,product,version,published)
 }
 if(section==='module_delegation'){
  const [m,target,request,expected,value]=frozenArgs;
  if(target===check())throw Object.assign(Error('self_denied'),{definite:true});
  let payload;try{payload=v.changeRequest(m,target,request,expected,value)}catch(e){e.definite=true;throw e}
  const result=await broker.mutate('eoh_stage_module_delegation_change',payload);check();
  return v.receipt(result,m,target,request,expected,value)
 }
 if(section==='delegation'){
  const [op,target,request,expected,value]=frozenArgs;
  if(target===check())throw Object.assign(Error('self_denied'),{definite:true});
  let payload;try{payload=v.changeRequest(op,target,request,expected,value)}catch(e){e.definite=true;throw e}
  const result=await broker.mutate('eoh_stage_delegation_change',payload);check();
  return v.receipt(result,op,target,request,expected,value)
 }
 if(section==='volunteers'){
  const [op,target,expected]=frozenArgs;
  // PDF transfer remains in its separate acceptance path, not the common broker.
  if(typeof op!=='string'||op.startsWith('doc.'))throw Object.assign(Error('operation_denied'),{definite:true});
  let payload;try{payload=v.changeRequest(...frozenArgs)}catch(e){e.definite=true;throw e}
  const result=await broker.mutate('eoh_stage_volunteers_change',payload);check();
  return v.changeReceipt(result,op,target,expected)
 }
 let data;try{data=v.changeRequest(...frozenArgs)}catch(e){e.definite=true;throw e}
 const result=await broker.mutate('eoh_stage_'+section+'_change',data);check();
 return section==='academy'?v.changeReceipt(result,frozenArgs[0],frozenArgs[1]):v.changeReceipt(result,frozenArgs[0],frozenArgs[2]);
}
async function publicRead(channel,language){
 const check=guard(),s=await read('shared');if(protectedPublication.includes(channel)||!s.scopes.includes(channel))throw Error('channel_denied');
 cms.safeRead([],channel,language);const result=await broker.cmsPublicRead({p_channel:channel,p_language:language});check();return cms.safeRead(result,channel,language)
}
async function upload(file,title,channel,purpose,rights,reserveId,confirmId){
 if(!allowWrites||!cms||!(file instanceof Blob)||rights!==true||!['content','avatar'].includes(purpose)||typeof title!=='string'||!title.trim()||title.length>120)throw Object.assign(Error('invalid_upload'),{definite:true});
 const check=guard(),s=await read('shared');
 if(purpose==='content'&&(s.role!=='editor'||!s.scopes.includes(channel))||purpose==='avatar'&&channel!==null)throw Object.assign(Error('role_denied'),{definite:true});
 let data;try{data={channel,purpose,title,...await cms.fileInfo(file,purpose),rights}}catch(e){e.definite=true;throw e}check();
 const payload=cms.changeRequest('media.reserve',null,null,reserveId,data);
 const result=await broker.mutate('eoh_stage_shared_change',payload),r=cms.changeReceipt(result,check(),'media.reserve',null,data);
 const next=await read('shared'),m=next.media.find(x=>x.id===r.id);
 if(!m||m.path!==r.path||m.channel!==channel||m.purpose!==purpose||m.bytes!==data.bytes||m.mime!==data.mime||m.sha256!==data.sha256)throw Error('invalid_response');
 if(m.state==='confirmed')return {id:m.id,version:m.version,state:m.state};
 if(m.state!=='reserved')throw Error('invalid_response');
 return transferReserved(file,m,confirmId,check)
}
async function transferReserved(file,m,confirmId,check){
 check();let transferError=null;
 try{await broker.cmsStore(m.path,file)}catch(e){if(e.status===401||e.status===403)throw e;transferError=e}
 check();
 try{return await write('shared','media.confirm',m.id,m.version,confirmId,{sha256:m.sha256})}
 catch(e){check();if(transferError&&![401,403].includes(e.status))throw Object.assign(Error('upload_pending_retry_same_file'),{definite:false});throw e}
}
async function resumeUpload(file,id,confirmId){
 if(!allowWrites||!cms||!(file instanceof Blob))throw Object.assign(Error('invalid_upload'),{definite:true});
 const check=guard(),s=await read('shared'),m=s.media.find(x=>x.id===id);
 if(!m||!['reserved','confirmed'].includes(m.state)||m.purpose==='content'&&(s.role!=='editor'||!s.scopes.includes(m.channel)))throw Object.assign(Error('role_denied'),{definite:true});
 let info;try{info=await cms.fileInfo(file,m.purpose)}catch(e){e.definite=true;throw e}
 if(info.mime!==m.mime||info.bytes!==m.bytes||info.sha256!==m.sha256)throw Object.assign(Error('same_file_required'),{definite:true});
 check();if(m.state==='confirmed')return {id:m.id,version:m.version,state:m.state};
 return transferReserved(file,m,confirmId,check)
}
return Object.freeze({read,write,publicRead,upload,resumeUpload,dispose:unsubscribe});
}
const api=Object.freeze({create});if(typeof module==='object')module.exports=api;else root.EchoesSharedSections=api;
})(globalThis);
