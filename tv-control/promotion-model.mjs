// Promotion policy: planning only, not actual impressions or playout.
export const DEFAULT_POLICY=Object.freeze({secondsPerHour:180,institutional:50,department:30,sponsor:20});
export const INSTITUTIONAL_SERIES=Object.freeze(["Who We Are","Why We Exist","Digital Civilization Without Borders","Our Manifesto","The Children of Humanity","The Power of Belonging","Humanity Has No Borders","The Beauty of Being Human","Meet the Echoes Family","Building Tomorrow Together"]);
export function validatePolicy(p){
 if(!p||!Number.isInteger(p.secondsPerHour)||p.secondsPerHour<0||p.secondsPerHour>3600)throw Error("invalid_budget");
 const weights=[p.institutional,p.department,p.sponsor];
 if(weights.some(x=>!Number.isInteger(x)||x<0||x>100)||weights.reduce((a,b)=>a+b,0)!==100)throw Error("invalid_weights");
 return true;
}
export function planBreak({campaigns,policy=DEFAULT_POLICY,atMs,language,gapSeconds,usedSeconds=0,usedByKind={},airingsById={},emergency=false}){
 validatePolicy(policy);
 if(!Number.isSafeInteger(atMs)||!Number.isInteger(gapSeconds)||gapSeconds<0||!Number.isInteger(usedSeconds)||usedSeconds<0)throw Error("invalid_time");
 const kinds=["institutional","department","sponsor"];
 const counts=kinds.map(k=>usedByKind[k]??0);
 if(counts.some(n=>!Number.isSafeInteger(n)||n<0)||counts.reduce((a,b)=>a+b,0)>usedSeconds)throw Error("invalid_usage");
 const unknown=usedSeconds-counts.reduce((a,b)=>a+b,0);
 if(emergency)return [];
 let remaining=Math.max(0,Math.min(gapSeconds,policy.secondsPerHour-usedSeconds));
 const eligible=campaigns.filter(c=>c.state==="published"&&c.assetVerified===true&&c.rightsCleared===true&&c.safetyCleared===true&&c.startMs<=atMs&&atMs<c.endMs&&c.language===language&&["institutional","department","sponsor"].includes(c.kind)&&Number.isInteger(c.durationSeconds)&&c.durationSeconds>0&&Number.isInteger(c.priority)&&(!Object.hasOwn(c,"maxAiringsPerHour")||(Number.isSafeInteger(c.maxAiringsPerHour)&&c.maxAiringsPerHour>0))&&(c.kind!=="sponsor"||c.sponsorApproved===true));
 const budget={institutional:Math.floor(policy.secondsPerHour*policy.institutional/100),department:Math.floor(policy.secondsPerHour*policy.department/100),sponsor:Math.floor(policy.secondsPerHour*policy.sponsor/100)};
 if(eligible.some(c=>c.kind==="sponsor"))budget.sponsor=Math.max(0,budget.sponsor-Math.max(0,(usedByKind.institutional??0)-budget.institutional));
 if(!eligible.some(c=>c.kind==="sponsor")){budget.institutional+=Math.max(0,budget.sponsor-(usedByKind.sponsor??0)-unknown);budget.sponsor=0;}
 for(const k of kinds)budget[k]=Math.max(0,budget[k]-(usedByKind[k]??0)-unknown);
 const selected=[],seen=new Set();
 for(const kind of ["institutional","department","sponsor"]){
 for(const c of eligible.filter(c=>c.kind===kind).sort((a,b)=>b.priority-a.priority)){
 const aired=Object.hasOwn(airingsById,c.id)?airingsById[c.id]:0;
 if(!c.id||seen.has(c.id)||!Number.isSafeInteger(aired)||aired<0||aired>=(c.maxAiringsPerHour??Infinity)||c.durationSeconds>remaining||c.durationSeconds>budget[kind])continue;
 selected.push({id:c.id,kind,durationSeconds:c.durationSeconds});seen.add(c.id);remaining-=c.durationSeconds;budget[kind]-=c.durationSeconds;
 }}
 return selected;
}
