/* Parent-only bindings for existing isolated P04/P06 clients. No role grant or raw credential. */
(function(root){'use strict';
const sections=['projects','citizenship','protection_P07','protection_P08','protection_P09'],protectionChannel=s=>/^protection_P0[789]$/.test(s)?s.slice(-3):null;
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x),offset=x=>Number.isSafeInteger(x)&&x>=0&&x<=999999;
const deny=(code='module_access_denied')=>Object.assign(Error(code),{definite:true,confirmedRejected:true,code});
function create(broker,projects=root.EchoesProjectsServer,citizenship=root.EchoesCitizenshipServer,protection=root.EchoesProtection){
 const session=s=>({identity:broker.identity,request:(path,opts)=>broker.moduleRequest(s,path,opts)});
 function guard(){const me=broker.identity();if(!uuid(me))throw deny('module_revoked');return()=>{if(broker.identity()!==me)throw deny('module_revoked');return me}}
 async function attach(section){const check=guard();try{
  if(section==='projects'&&projects){const client=projects.create({sharedSession:session(section)}),member=await client.attach();if(member.id!==check()||!['owner','reviewer'].includes(member.role))throw deny();return {client,role:member.role,actor:member.id}}
  if(protectionChannel(section)&&protection){const channel=protectionChannel(section),client=protection.create({sharedSession:session('protection'),scope:channel}),data=await client.attach();if(data.actor!==check()||data.scopes.length!==1||data.scopes[0]!==channel||!['reporter','coordinator','worker','publisher'].includes(data.role))throw deny();return {client,actor:data.actor,role:data.role,channel,data}}
  if(section==='citizenship'&&citizenship){const client=citizenship.create({sharedSession:session(section)}),data=await client.attach();if(data.actor!==check()||!['applicant','reviewer'].includes(data.role))throw deny();return {client,role:data.role,actor:data.actor,data}}
 }catch(e){if(e.status===401||e.status===403||['membership_required','invalid_response','session_required','session_changed','denied','module_access_denied','module_revoked'].includes(e.message))throw deny('module_revoked');throw e}throw deny()}
 async function open(s){const a=await attach(s);return {actor:a.actor,role:a.role}}
 async function access(project){if(!uuid(project))throw deny();const rows=await broker.moduleRequest('projects','/rest/v1/eoh_stage_projects?select=project_id&project_id=eq.'+project+'&limit=1',{method:'GET'});
  if(!Array.isArray(rows)||rows.length!==1||Object.keys(rows[0]).length!==1||rows[0].project_id!==project)throw deny()}
 function citizenTarget(s,op,target){
  const isReviewer=s.role==='reviewer',allow=isReviewer?['application.approve','application.reject','application.return','profile.suspend','profile.reactivate','notice.create','notice.publish','notice.withdraw']:['application.create','application.save','application.submit','application.withdraw','profile.save','profile.directory','doc.release','doc.withdraw'];
  if(!allow.includes(op))throw deny();
  if(['application.create','notice.create'].includes(op)){if(target!==null)throw deny();return}
  if(!uuid(target))throw deny();
  let ok=false;
  if(op.startsWith('application.'))ok=isReviewer?s.queue.some(x=>x.application===target&&x.actor!==s.actor):s.application?.id===target;
  else if(op.startsWith('profile.'))ok=isReviewer?s.members.some(x=>x.actor===target&&x.actor!==s.actor):s.profile?.actor===target&&target===s.actor;
  else if(op.startsWith('notice.'))ok=s.notices.some(x=>x.id===target&&x.author===s.actor);
  else if(op.startsWith('doc.'))ok=s.docs.some(x=>x.id===target&&x.owner===s.actor);
  if(!ok)throw deny()
 }
 async function invoke(section,method,args,expected){
  const check=guard(),a=await attach(section),c=a.client;check();if(expected&&expected.role!==a.role)throw deny('module_revoked');
  let v;
  try{
   if(section==='projects'){
    const owner=a.role==='owner';
    if(method==='membership'&&args.length===0)v={id:a.actor,role:a.role};
    else if(method==='list'&&(args.length===0||args.length===1&&offset(args[0])))v=await c.list(...args);
    else if(method==='history'&&(args.length===1||args.length===2&&offset(args[1]))){await access(args[0]);v=await c.history(...args)}
    else if(method==='files'&&args.length===1){await access(args[0]);v=await c.files(args[0]);if(owner&&v.some(x=>x.owner_id!==a.actor)||!owner&&v.some(x=>x.state!=='confirmed'))throw deny()}
    else if(method==='publicList'&&args.length===1)v=await projects.createPublic({sharedSession:session(section)}).list(args[0]);
    else if(method==='change'&&args.length===6){
     const [op,project]=args,allowed=owner?['create','save','submit','revise','release']:['return','approve','publish','withdraw'];
     if(!allowed.includes(op))throw deny();if(op!=='create')await access(project);v=await c.change(...args);
    }else if(method==='upload'&&owner&&args.length===5){
     const [row,file]=args;if(!row||!uuid(row.project_id)||!uuid(row.id)||row.state!=='draft'||!(file instanceof Blob))throw deny();await access(row.project_id);v=await c.upload(...args);
    }else if(method==='download'&&args.length===1){
     const f=args[0];if(!f||!uuid(f.project_id)||!uuid(f.id))throw deny();await access(f.project_id);
     const actual=(await c.files(f.project_id)).find(x=>x.id===f.id&&x.state==='confirmed'&&(owner?x.owner_id===a.actor:true));if(!actual)throw deny();v=await c.download(actual);
    }else throw deny();
   }else if(protectionChannel(section)){
    const s=a.data,channel=a.channel,role=s.role;
    const operations={reporter:['case.create','case.save','case.submit','case.withdraw','file.confirm','file.release','file.withdraw'],coordinator:['case.assign','case.return','case.confirm','case.withdraw','case.close'],worker:['case.verify','proposal.create'],publisher:['proposal.approve','proposal.reject','proposal.publish','proposal.withdraw']};
    const visible=id=>uuid(id)&&s.cases.some(x=>x.id===id&&x.channel===channel);
    if(method==='snapshot'&&args.length===0)v=s;
    else if(method==='open'&&args.length===1&&role!=='publisher'&&visible(args[0]))v=await c.open(args[0]);
    else if(method==='read'&&args.length===1&&args[0]===channel&&channel!=='P07')v=await c.read(channel);
    else if(method==='change'&&(args.length===5||args.length===6)){
     const [op,target,version,req,data,caseId]=args;if(!operations[role].includes(op)||!data||typeof data!=='object')throw deny();
     if(op==='case.create'){if(data.channel!==channel||caseId!==undefined)throw deny()}
     else if(op.startsWith('file.')){
      if(!visible(caseId))throw deny();const opened=await c.open(caseId),f=opened.files.find(x=>x.id===target&&x.owner===a.actor);if(!f||op==='file.confirm'&&data.sha256!==f.sha256)throw deny();
     }else if(op.startsWith('case.')||op==='proposal.create'){
      if(!visible(target)||caseId!==undefined||op==='case.assign'&&!s.workers.some(w=>w.actor===data.worker&&w.scopes.includes(channel))||op==='proposal.create'&&channel==='P07')throw deny();
     }else if(caseId!==undefined||!s.proposals.some(p=>p.id===target&&p.channel===channel))throw deny();
     v=await c.change(op,target,version,req,data)
    }else if(method==='upload'&&role==='reporter'&&args.length===5&&visible(args[0]?.id)&&args[1] instanceof Blob){
     const row=await c.open(args[0].id);if(row.channel!==channel||!['draft','returned'].includes(row.state)||row.version!==args[0].version)throw deny();v=await c.upload(row,...args.slice(1))
    }else throw deny();
   }else if(section==='citizenship'){
    if(method==='snapshot'&&args.length===0)v=a.data;
    else if(method==='change'&&args.length===5){citizenTarget(a.data,args[0],args[1]);v=await c.change(...args)}
    else if(method==='uploadPdf'&&a.role==='applicant'&&args.length===6&&a.data.application?.id===args[0]&&['draft','returned'].includes(a.data.application.state)&&args[3] instanceof Blob)v=await c.uploadPdf(...args);
    else if(method==='verificationDownload'&&a.role==='applicant'&&args.length===1){const actual=a.data.docs.find(x=>x.id===args[0]?.id&&x.owner===a.actor);if(!actual)throw deny();await c.verificationDownload(actual);v=true}
    else throw deny()
   }else throw deny();
   check();return v
  }catch(e){if(e.status===401||e.message==='session_changed'||e.message==='session_required')throw deny('module_revoked');if(['invalid_request','invalid_content','invalid_file','invalid_attachment','invalid_translation','invalid_phase','membership_required'].includes(e.message)){e.definite=true;e.confirmedRejected=true}throw e}
 }
 return Object.freeze({open,invoke})
}
const api=Object.freeze({create,sections});if(typeof module==='object')module.exports=api;else root.EchoesOperational=api;
})(globalThis);
