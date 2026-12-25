/* Parent-only capability: one active panel, no bearer tokens or writes. */
(function(root){'use strict';
function create({identity,read,logout}){
 let active=null;
 function revoke(){active=null}
 function bind({section,channel=null,caller,path,snapshot}){
  const actor=identity();
  if(!actor||!['academy','broadcast'].includes(section)||!caller||snapshot?.actor!==actor||
   (section==='broadcast'&&(!['P16','P17','P19'].includes(channel)||!snapshot.channels?.includes(channel))))throw Error('panel_denied');
  active={section,channel,caller,path,actor,snapshot};
 }
 function connect(section,caller){
  const grant=active;
  function valid(){try{return !!grant&&active===grant&&grant.section===section&&grant.caller===caller&&identity()===grant.actor&&caller.location.pathname===grant.path}catch{return false}}
  if(!valid())throw Error('panel_denied');
  return Object.freeze({channel:grant.channel,who:()=>valid()?{actor:grant.actor}:null,
   async snapshot(){if(!valid())throw Error('panel_revoked');const cached=grant.snapshot;grant.snapshot=null;
    const value=cached??await read(section);
    if(!valid()||value?.actor!==grant.actor||(grant.channel&&!value.channels?.includes(grant.channel)))throw Error('panel_revoked');
    return structuredClone(value)},
   async logout(){if(!valid())throw Error('panel_revoked');await logout()},
   clear(){},async change(){throw Error('read_only')},async verify(){throw Error('read_only')},async login(){throw Error('shared_session_only')}
  })
 }
 return Object.freeze({bind,revoke,connect})
}
const api=Object.freeze({create});if(typeof module==='object')module.exports=api;else root.EchoesPanelBridge=api;
})(globalThis);
