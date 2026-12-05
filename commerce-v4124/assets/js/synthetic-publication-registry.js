/* Local synthetic publication registry. Not production authorization. */
(function(root){"use strict";
const key="echoes.synthetic.publications.v1";
function create(storage,policy){
function read(){const raw=storage.getItem(key);if(!raw)return [];const rows=JSON.parse(raw);if(!Array.isArray(rows))throw Error("Invalid registry");return rows}
function save(state){if(!state||typeof state.ownerId!=="string"||!Number.isInteger(state.version))throw Error("Invalid state");const rows=read(),old=rows.find(x=>x.ownerId===state.ownerId);if(old&&old.version>=state.version)throw Error("Stale publication");const next=rows.filter(x=>x.ownerId!==state.ownerId);next.push(JSON.parse(JSON.stringify(state)));storage.setItem(key,JSON.stringify(next));return state}
function published(target){return read().filter(x=>x.placed&&policy.eligible(x)&&x.target===target).map(x=>({ownerId:x.ownerId,version:x.version,...x.productData,mode:"synthetic_only",checkout_enabled:false}))}
return Object.freeze({read,save,published})}
root.EchoesSyntheticPublicationRegistry=Object.freeze({create,key});
})(typeof window!=="undefined"?window:globalThis);