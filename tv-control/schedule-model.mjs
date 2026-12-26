// UTC scheduling rules; persistence, authorization and actual playout are server responsibilities.
export function buildSchedule(slots, catalog) {
 if(!Array.isArray(slots)||!(catalog instanceof Map))throw Error("invalid_input");
 const ids=new Set();
 const result=slots.map(s=>{
 if(!s||typeof s.id!=="string"||!s.id||ids.has(s.id))throw Error("invalid_slot");
 ids.add(s.id);
 const item=catalog.get(s.contentId);
 if(!item||item.state!=="published"||item.assetVerified!==true)throw Error("unavailable_content");
 if(!Number.isSafeInteger(s.startMs)||!Number.isSafeInteger(item.durationMs)||item.durationMs<=0)throw Error("invalid_time");
 const endMs=s.startMs+item.durationMs;
 if(!Number.isSafeInteger(endMs)||Math.abs(s.startMs)>8640000000000000||Math.abs(endMs)>8640000000000000)throw Error("invalid_time");
 return {id:s.id,contentId:s.contentId,startMs:s.startMs,endMs,title:item.title};
 }).sort((a,b)=>a.startMs-b.startMs);
 for(let i=1;i<result.length;i++)if(result[i].startMs<result[i-1].endMs)throw Error("schedule_overlap");
 return result;
}
export function nowNext(schedule,nowMs){
 if(!Number.isSafeInteger(nowMs))throw Error("invalid_time");
 return {plannedNow:schedule.find(s=>s.startMs<=nowMs&&nowMs<s.endMs)||null,plannedNext:schedule.find(s=>s.startMs>nowMs)||null};
}
export function guide(schedule,fromMs,toMs){
 if(!Number.isSafeInteger(fromMs)||!Number.isSafeInteger(toMs)||fromMs>=toMs)throw Error("invalid_range");
 return schedule.filter(s=>s.startMs<toMs&&s.endMs>fromMs);
}
export function repeatSlots(slot,count,intervalMs){
 if(!Number.isInteger(count)||count<1||count>366||!Number.isSafeInteger(intervalMs)||intervalMs<=0)throw Error("invalid_repeat");
 return Array.from({length:count},(_,i)=>({...slot,id:slot.id+":"+i,startMs:slot.startMs+i*intervalMs}));
}
export function localTime(ms,locale,timeZone){
 return new Intl.DateTimeFormat(locale,{timeZone,dateStyle:"medium",timeStyle:"short"}).format(new Date(ms));
}
