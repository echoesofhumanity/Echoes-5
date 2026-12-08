// Pure TV editorial domain rules. Not an authentication or persistence layer.
// The server must independently enforce permissions and validate stored assets.
export const STATES=Object.freeze(["draft","submitted","approved","rejected","published","withdrawn"]);
export const KINDS=Object.freeze(["video","episode","music","art","entertainment","documentary"]);
export const LANGUAGES=Object.freeze(["en","tr","de","fr","es","pt","ru","zh","ar"]);
const transitions=Object.freeze({draft:{submit:"submitted"},submitted:{approve:"approved",reject:"rejected"},rejected:{revise:"draft"},approved:{publish:"published",revise:"draft"},published:{withdraw:"withdrawn"},withdrawn:{revise:"draft"}});
const roles={submit:["producer","editor","admin"],approve:["editor","admin"],reject:["editor","admin"],revise:["producer","editor","admin"],publish:["publisher","admin"],withdraw:["publisher","admin"]};
export function validateContent(item){
 const errors=[];
 if(!item||typeof item!=="object")return ["invalid_record"];
 if(typeof item.title!=="string"||!item.title.trim()||item.title.length>200)errors.push("title");
 if(!KINDS.includes(item.kind))errors.push("kind");
 if(!LANGUAGES.includes(item.language))errors.push("language");
 if(typeof item.categoryId!=="string"||!item.categoryId.trim())errors.push("category");
 if(typeof item.rights!=="string"||!item.rights.trim())errors.push("rights");
 if(item.kind==="episode"&&(!item.seriesId||!Number.isInteger(item.season)||item.season<1||!Number.isInteger(item.episode)||item.episode<1))errors.push("episode");
 return errors;
}
export function transition(item,action,actor,checks={}){
 if(!item||!actor||!actor.id||!roles[action]?.includes(actor.role))throw Error("forbidden");
 const next=transitions[item.state]?.[action];if(!next)throw Error("invalid_transition");
 if(["submit","approve","publish"].includes(action)&&validateContent(item).length)throw Error("invalid_content");
 if(["submit","approve","publish"].includes(action)&&checks.assetVerified!==true)throw Error("asset_not_verified");
 if(action==="submit"&&actor.role==="producer"&&item.ownerId!==actor.id)throw Error("forbidden");
 if(action==="revise"&&actor.role==="producer"&&item.ownerId!==actor.id)throw Error("forbidden");
 if(action==="approve"&&(actor.id===item.ownerId||checks.rightsCleared!==true||checks.safetyCleared!==true||checks.technicalCleared!==true))throw Error("review_required");
 if(action==="publish"&&(!item.approvedBy||item.approvedBy===item.ownerId||checks.rightsCleared!==true||checks.safetyCleared!==true||checks.technicalCleared!==true))throw Error("review_required");
 return {...item,state:next,approvedBy:action==="approve"?actor.id:next==="draft"?null:item.approvedBy||null};
}
