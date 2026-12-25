/* Parent-only capability: one active panel; tokens never cross the frame boundary. */
(function(root){'use strict';
function create({identity,read,logout,write,publicRead,upload,business,onBusy=()=>{}}){
 let active=null,pending=false;
 function revoke(){active=null}
 function bind({section,channel=null,caller,path,snapshot}){
  const actor=identity();
  if(pending||!actor||!['academy','broadcast','shared','commerce','creator','volunteers','delegation','module_delegation','section_admin','section_catalog'].includes(section)||!caller||snapshot?.actor!==actor||
   (section==='broadcast'&&(!['P16','P17','P19'].includes(channel)||!snapshot.channels?.includes(channel))))throw Error('panel_denied');
  active={section,channel,caller,path,actor,snapshot};
 }
 function connect(section,caller){
  const grant=active,writable=typeof write==='function';
  function valid(){try{return !!grant&&active===grant&&grant.section===section&&grant.caller===caller&&identity()===grant.actor&&caller.location.pathname===grant.path}catch{return false}}
  if(!valid())throw Error('panel_denied');
  if(['commerce','creator'].includes(section)){
   if(!business)throw Error('panel_denied');
   const methods=section==='commerce'?['snapshot','library','mutate','download']:['membership','list','mutate','files','downloadFile','validateFile','reserveFile','uploadAndConfirm'];
   const api={logout:async()=>{if(!valid())throw Error('panel_revoked');await logout()}};
   for(const name of methods)api[name]=async(...args)=>{
    if(!valid()||pending)throw Error('panel_denied');
    const locked=['mutate','reserveFile','uploadAndConfirm','download','downloadFile'].includes(name);
    if(locked){pending=true;onBusy(true)}
    try{const result=await business.invoke(section,name,structuredClone(args));if(!valid())throw Error('panel_revoked');return structuredClone(result)}
    finally{if(locked){pending=false;onBusy(false)}}
   };
   return Object.freeze(api)
  }
  return Object.freeze({channel:grant.channel,writable,who:()=>valid()?{actor:grant.actor}:null,
   async snapshot(){if(!valid())throw Error('panel_revoked');const cached=grant.snapshot;grant.snapshot=null;
    const value=cached??await read(section);
    if(!valid()||value?.actor!==grant.actor||(grant.channel&&!value.channels?.includes(grant.channel)))throw Error('panel_revoked');
    return structuredClone(value)},
   async logout(){if(!valid())throw Error('panel_revoked');await logout()},
   async change(...args){
    if(!writable||!valid()||pending)throw Error('panel_denied');
    if(section==='broadcast'&&args[2]?.channel!==grant.channel)throw Object.assign(Error('channel_denied'),{definite:true});
    pending=true;grant.snapshot=null;onBusy(true);
    try{const result=await write(section,...structuredClone(args));if(!valid())throw Error('panel_revoked');return structuredClone(result)}
    finally{pending=false;onBusy(false)}
   },
   async read(channel,language){if(section!=='shared'||!valid()||pending||!publicRead)throw Error('panel_denied');const value=await publicRead(channel,language);if(!valid())throw Error('panel_revoked');return structuredClone(value)},
   async upload(...args){
    if(section!=='shared'||!writable||!valid()||pending||!upload)throw Error('panel_denied');
    pending=true;grant.snapshot=null;onBusy(true);
    try{const result=await upload(...structuredClone(args));if(!valid())throw Error('panel_revoked');return structuredClone(result)}finally{pending=false;onBusy(false)}
   },
   clear(){},async verify(){throw Error('read_only')},async login(){throw Error('shared_session_only')}
  })
 }
 return Object.freeze({bind,revoke,connect,busy:()=>pending})
}
const api=Object.freeze({create});if(typeof module==='object')module.exports=api;else root.EchoesPanelBridge=api;
})(globalThis);
