// Promotion policy: planning only, not actual impressions or playout.
export const DEFAULT_POLICY=Object.freeze({secondsPerHour:180,institutional:50,department:30,sponsor:20});
export const INSTITUTIONAL_SERIES=Object.freeze(["Who We Are","Why We Exist","Digital Civilization Without Borders","Our Manifesto","The Children of Humanity","The Power of Belonging","Humanity Has No Borders","The Beauty of Being Human","Meet the Echoes Family","Building Tomorrow Together"]);
export function validatePolicy(p){
 if(!p||!Number.isInteger(p.secondsPerHour)||p.secondsPerHour<0||p.secondsPerHour>3600)throw Error("invalid_budget");
 const weights=[p.institutional,p.department,p.sponsor];
 if(weights.some(x=>!Number.isInteger(x)||x<0||x>100)||weights.reduce((a,b)=>a+b,0)!==100)throw Error("invalid_weights");
 return true;
}
export function planBreak({campaigns,policy=DEFAULT_POLICY,atMs,language,gapSeconds,usedSeconds=0,emergency=false}){
 validatePolicy(policy);
 if(!Number.isSafeInteger(atMs)||!Number.isInteger(gapSeconds)||gapSeconds<0||!Number.isInteger(usedSeconds)||usedSeconds<0)throw Error("invalid_time");
 if(emergency)return [];
 let remaining=Math.max(0,Math.min(gapSeconds,policy.secondsPerHour-usedSeconds));
 const eligible=campaigns.filter(c=>c.state==="published"&&c.assetVerified===true&&c.rightsCleared===true&&c.safetyCleared===true&&c.startMs<=atMs&&atMs<c.endMs&&c.language===language&&["institutional","department","sponsor"].includes(c.kind)&&Number.isInteger(c.durationSeconds)&&c.durationSeconds>0&&Number.isInteger(c.priority)&&(c.kind!=="sponsor"||c.sponsorApproved===true));
 const budget={institutional:Math.floor(policy.secondsPerHour*policy.institutional/100),department:Math.floor(policy.secondsPerHour*policy.department/100),sponsor:Math.floor(policy.secondsPerHour*policy.sponsor/100)};
 if(!eligible.some(c=>c.kind==="sponsor")){budget.institutional+=budget.sponsor;budget.sponsor=0;}
 const selected=[],seen=new Set();
 for(const kind of ["institutional","department","sponsor"]){
 for(const c of eligible.filter(c=>c.kind===kind).sort((a,b)=>b.priority-a.priority)){
 if(!c.id||seen.has(c.id)||c.durationSeconds>remaining||c.durationSeconds>budget[kind])continue;
 selected.push({id:c.id,kind,durationSeconds:c.durationSeconds});seen.add(c.id);remaining-=c.durationSeconds;budget[kind]-=c.durationSeconds;
 }}
 return selected;
}
