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
return Object.freeze({read,dispose:unsubscribe});
}
const api=Object.freeze({create});if(typeof module==='object')module.exports=api;else root.EchoesSharedSections=api;
})(globalThis);
