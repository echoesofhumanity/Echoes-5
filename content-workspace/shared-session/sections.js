/* Isolated shared-session adapters; server authorization remains authoritative. */
(function(root){'use strict';
function create(broker,academy,broadcast){
let epoch=0;const unsubscribe=broker.onClear(()=>{epoch++});
async function read(section){
const actor=broker.identity(),g=epoch;if(!actor)throw Error('session_required');
const validator=section==='academy'?academy:section==='broadcast'?broadcast:null;
if(!validator)throw Error('invalid_section');
const result=await broker.rpc('eoh_stage_'+section+'_snapshot');
if(g!==epoch||broker.identity()!==actor)throw Error('session_changed');
return validator.safeSnapshot(result,actor);
}
async function changeAcademy(op,target,expected,requestId,data={}){
if(!academy.validPayload(op,data))throw Error('invalid_request');
await read('academy');
return broker.rpc('eoh_stage_academy_change',{p_op:op,p_id:target,p_expected:expected,p_request:requestId,p_data:data});
}
async function changeBroadcast(op,requestId,data){
if(!broadcast.valid(op,data))throw Error('invalid_request');
await read('broadcast');
return broker.rpc('eoh_stage_broadcast_change',{p_op:op,p_request:requestId,p_data:data});
}
return Object.freeze({read,changeAcademy,changeBroadcast,dispose:unsubscribe});
}
const api=Object.freeze({create});if(typeof module==='object')module.exports=api;else root.EchoesSharedSections=api;
})(globalThis);
