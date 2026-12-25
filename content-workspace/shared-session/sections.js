/* Isolated shared-session adapters; server authorization remains authoritative. */
(function(root){'use strict';
function create(broker,academy,broadcast,{allowWrites=false}={}){
let epoch=0;const unsubscribe=broker.onClear(()=>{epoch++});
function validator(section){const v=section==='academy'?academy:section==='broadcast'?broadcast:null;if(!v)throw Error('invalid_section');return v}
function guard(){const actor=broker.identity(),g=epoch;if(!actor)throw Error('session_required');return ()=>{if(g!==epoch||broker.identity()!==actor)throw Error('session_changed');return actor}}
async function read(section){const check=guard(),v=validator(section);const result=await broker.rpc('eoh_stage_'+section+'_snapshot');return v.safeSnapshot(result,check())}
async function write(section,...args){
 if(allowWrites!==true)throw Error('read_only');
 const check=guard(),v=validator(section),frozenArgs=structuredClone(args);
 let data;try{data=v.changeRequest(...frozenArgs)}catch(e){e.definite=true;throw e}
 const result=await broker.mutate('eoh_stage_'+section+'_change',data);check();
 return section==='academy'?v.changeReceipt(result,frozenArgs[0],frozenArgs[1]):v.changeReceipt(result,frozenArgs[0],frozenArgs[2]);
}
return Object.freeze({read,write,dispose:unsubscribe});
}
const api=Object.freeze({create});if(typeof module==='object')module.exports=api;else root.EchoesSharedSections=api;
})(globalThis);
