// Pure live takeover decision model. No encoder, network or authorization side effects.
// All actor permissions and health observations must originate from trusted server services.
export function selectSource({liveRequested,liveHealthy,scheduledHealthy,fallbackHealthy}){
 if(liveRequested===true&&liveHealthy===true)return "live";
 if(scheduledHealthy===true)return "scheduled";
 if(fallbackHealthy===true)return "fallback";
 return "offline";
}
export function requestLive(state,action,actor,health){
 if(!actor?.id||!["publisher","admin"].includes(actor.role))throw Error("forbidden");
 if(!state||!Number.isSafeInteger(state.revision)||state.revision<0)throw Error("invalid_state");
 if(!["start","stop"].includes(action))throw Error("invalid_action");
 if(action==="start"&&health?.liveHealthy!==true)throw Error("ingest_not_ready");
 const liveRequested=action==="start";
 return {...state,revision:state.revision+1,liveRequested,requestedBy:actor.id,desiredSource:selectSource({...health,liveRequested})};
}
export function reconcile(state,health){
 if(!state)throw Error("invalid_state");
 return selectSource({...health,liveRequested:state.liveRequested});
}
