/* Parent-only capability: one active panel; tokens never cross the frame boundary. */
(function(root){'use strict';
function create({identity,read,logout,write,publicRead,upload,resumeUpload,business,salkimApprovalRequired=false,onNavigate=null,onBusy=()=>{}}){
 let active=null,pending=false;
 const operational=['projects','citizenship','protection_P07','protection_P08','protection_P09'],protectedSection=s=>/^protection_P0[789]$/.test(s);
 const editorial=['editorial_P21','editorial_P22','editorial_P23','editorial_P24','editorial_P25'];
 const civic=['civic_P31','civic_P32','civic_P33','civic_P34','civic_P35'];
 // Static hosts may redirect /page.html to /page or /index.html to /.
 // Only exact aliases of the server-approved path are permitted.
 function pathMatches(actual,expected){if(typeof actual!=='string'||typeof expected!=='string')return false;if(actual===expected)return true;if(!expected.endsWith('.html'))return false;if(actual===expected.slice(0,-5))return true;return expected.endsWith('/index.html')&&actual===expected.slice(0,-10)}

 function revoke(){active=null}
 function bind({section,channel=null,caller,path,origin=null,snapshot}){
  const actor=identity();
  if(pending||!actor||!['academy','broadcast','shared','commerce','creator','volunteers','delegation','salkim','module_delegation','section_admin','section_catalog','identity','home','about','institutional','producer_catalog',...civic,...operational,...editorial].includes(section)||!caller||snapshot?.actor!==actor||
   (section==='broadcast'&&(!['P16','P17','P19'].includes(channel)||!snapshot.channels?.includes(channel)))||(section==='shared'&&channel&&(!snapshot.scopes?.includes(channel)||!['editor','publisher'].includes(snapshot.role))))throw Error('panel_denied');
  active={section,channel,caller,path,origin,actor,snapshot,lastActive:Date.now()};
 }
 function connect(section,caller){
  const grant=active,writable=typeof write==='function';
  function valid(){try{return !!grant&&active===grant&&(!protectedSection(section)||Date.now()-grant.lastActive<300000)&&grant.section===section&&grant.caller===caller&&identity()===grant.actor&&pathMatches(caller.location.pathname,grant.path)&&(!grant.origin||caller.location.origin===grant.origin)}catch{return false}}
  if(!valid())throw Error('panel_denied');
  if(['commerce','creator','home','about','institutional','producer_catalog',...civic,...operational,...editorial].includes(section)){
   if(!business)throw Error('panel_denied');
   const methods=editorial.includes(section)?['snapshot','change','handoff','read']:civic.includes(section)?['snapshot','change','read']:protectedSection(section)?['snapshot','open','read','change','upload']:({projects:['membership','list','history','files','publicList','change','upload','download'],citizenship:['snapshot','change','uploadPdf','verificationDownload'],commerce:['snapshot','library','mutate','download','storefront'],producer_catalog:['snapshot','detail','history','change'],creator:['membership','list','mutate','files','downloadFile','validateFile','reserveFile','uploadAndConfirm'],home:['membership','homeCards','changeHomeCard','setHomeCardCover'],about:['membership','aboutSnapshots','changeAbout'],institutional:['institutionalMembership','institutionalSnapshots','institutionalHistory','changeInstitutional']})[section];
   const api={...(civic.includes(section)||protectedSection(section)||editorial.includes(section)?{channel:section.slice(-3)}:{}),identity:()=>valid()?{id:grant.actor}:null,logout:async()=>{if(!valid())throw Error('panel_revoked');await logout()}};
   for(const name of methods)api[name]=async(...args)=>{
    if(!valid()||pending)throw Error('panel_denied');grant.lastActive=Date.now();
    const locked=['mutate','reserveFile','uploadAndConfirm','download','downloadFile','changeHomeCard','setHomeCardCover','changeAbout','changeInstitutional','change','upload','uploadPdf','verificationDownload','handoff'].includes(name);
    if(locked){pending=true;onBusy(true)}
    try{const result=await business.invoke(section,name,structuredClone(args),grant.snapshot);if(!valid())throw Error('panel_revoked');return structuredClone(result)}
    catch(e){if(e.code==='module_revoked'&&active===grant)revoke();throw e}
    finally{if(locked){pending=false;onBusy(false)}}
   };
   return Object.freeze(api)
  }
  const scopedShared=section==='shared'&&!!grant.channel;
  async function identityState(){try{const v=await read('identity');if(!valid()||v.actor!==grant.actor||v.role!==grant.snapshot.role)throw Error('panel_revoked');return v}catch(e){if(active===grant)revoke();throw e}}
  function scopedSnapshot(value){if(!scopedShared)return value;if(!value.scopes?.includes(grant.channel)||!['editor','publisher'].includes(value.role))throw Error('panel_revoked');const categories=value.categories.filter(x=>x.channel===grant.channel),media=value.media.filter(x=>x.channel===grant.channel&&x.purpose==='content'),items=value.items.filter(x=>x.channel===grant.channel),ids=new Set([...categories,...media,...items].map(x=>x.id));return {...value,scopes:[grant.channel],categories,media,items,profile:null,requests:[],roles:[],events:value.events.filter(e=>ids.has(e.target))}}
  function reject(){throw Object.assign(Error('channel_denied'),{definite:true,confirmedRejected:true})}
  return Object.freeze({channel:grant.channel,identityPanel:section==='identity',salkimApprovalRequired:['delegation','volunteers'].includes(section)&&salkimApprovalRequired,writable,who:()=>valid()?{actor:grant.actor}:null,
   async snapshot(){if(!valid())throw Error('panel_revoked');const cached=grant.snapshot;if(section!=='identity')grant.snapshot=null;
    const value=section==='identity'?await identityState():cached??await read(section);
    if(!valid()||value?.actor!==grant.actor||(section==='broadcast'&&grant.channel&&!value.channels?.includes(grant.channel)))throw Error('panel_revoked');
    return structuredClone(scopedSnapshot(value))},
   async logout(){if(!valid())throw Error('panel_revoked');await logout()},
   ...(section==='salkim'&&typeof onNavigate==='function'?{async assignmentPanel(id){
    if(!valid()||pending||!['delegation','module_delegation','section_admin'].includes(id))throw Error('panel_denied');
    const s=await read('salkim');if(!valid()||s?.actor!==grant.actor||s.role!=='super_admin')throw Error('panel_denied');
    return onNavigate(id);
   }}:{}),
   async change(...args){
    if(!writable||!valid()||pending)throw Error('panel_denied');
    if(section==='broadcast'&&args[2]?.channel!==grant.channel)throw Object.assign(Error('channel_denied'),{definite:true});
    pending=true;if(section!=='identity')grant.snapshot=null;onBusy(true);
    try{if(section==='identity')await identityState();if(scopedShared){
      const [op,target,expected,request,values={}]=args;const current=scopedSnapshot(await read('shared'));if(!valid())throw Error('panel_revoked');
      if(!['category.create','category.archive','media.confirm','media.release','media.withdraw','content.create','content.save','content.submit','content.approve','content.return','content.reject','content.publish','content.withdraw','content.revise','content.archive'].includes(op))reject();
      if(['category.create','content.create'].includes(op)?values.channel!==grant.channel:!(current.categories.concat(current.media,current.items).some(x=>x.id===target)))reject();
      if(values.channel!==undefined&&values.channel!==grant.channel)reject();
      if(values.category!==undefined&&!current.categories.some(x=>x.id===values.category))reject();
      if(values.assets!==undefined&&(!Array.isArray(values.assets)||values.assets.some(id=>!current.media.some(m=>m.id===id))))reject();
    }const result=await write(section,...structuredClone(args));if(!valid())throw Error('panel_revoked');return structuredClone(result)}
    finally{pending=false;onBusy(false)}
   },
   async read(channel,language){if(section!=='shared'||!valid()||pending||!publicRead)throw Error('panel_denied');if(scopedShared&&channel!==grant.channel)reject();const value=await publicRead(channel,language);if(!valid())throw Error('panel_revoked');return structuredClone(value)},
   async upload(...args){
    if(!['shared','identity'].includes(section)||!writable||!valid()||pending||!upload)throw Error('panel_denied');if(scopedShared&&(args[2]!==grant.channel||args[3]!=='content')||section==='identity'&&(args[2]!==null||args[3]!=='avatar'))reject();
    pending=true;if(section!=='identity')grant.snapshot=null;onBusy(true);
    try{if(section==='identity')await identityState();const result=await upload(...structuredClone(args));if(!valid())throw Error('panel_revoked');return structuredClone(result)}finally{pending=false;onBusy(false)}
   },
   async resumeUpload(...args){
    if(!['shared','identity'].includes(section)||!writable||!valid()||pending||!resumeUpload)throw Error('panel_denied');
    pending=true;if(section!=='identity')grant.snapshot=null;onBusy(true);
    try{if(scopedShared||section==='identity'){const current=section==='identity'?await identityState():scopedSnapshot(await read('shared'));if(!valid()||!current.media.some(m=>m.id===args[1]&&(section!=='identity'||m.purpose==='avatar')))reject()}const result=await resumeUpload(...structuredClone(args));if(!valid())throw Error('panel_revoked');return structuredClone(result)}finally{pending=false;onBusy(false)}
   },
   clear(){},async verify(){throw Error('read_only')},async login(){throw Error('shared_session_only')}
  })
 }
 // Let the host choose the section; the embedded script need not infer it
 // from a URL rewritten by the hosting service. connect still performs every
 // active-grant, frame identity, actor, origin and exact-path check.
 function connectBound(caller){const grant=active;if(!grant||grant.caller!==caller)throw Error('panel_denied');return connect(grant.section,caller)}
 return Object.freeze({bind,revoke,connect,connectBound,busy:()=>pending})
}
const api=Object.freeze({create});if(typeof module==='object')module.exports=api;else root.EchoesPanelBridge=api;
})(globalThis);
