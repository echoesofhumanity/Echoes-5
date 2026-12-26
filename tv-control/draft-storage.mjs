// Device-only preparation. These records never grant access or publish media.
const DATABASE='echoes-tv-device-drafts-v1',STORE='drafts';
export const MAX_FILE=100*1024*1024,MAX_TOTAL=250*1024*1024;
let opening;
function database(){
 if(!globalThis.indexedDB)return Promise.reject(Error('storage'));
 if(!opening)opening=new Promise((resolve,reject)=>{const request=indexedDB.open(DATABASE,1);
 request.onupgradeneeded=()=>request.result.createObjectStore(STORE,{keyPath:'id'});
 request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();opening=null};resolve(db)};
 request.onerror=()=>{opening=null;reject(request.error)};
 request.onblocked=()=>{opening=null;reject(Error('storage'))};
 });return opening;
}
export async function drafts(){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),request=tx.objectStore(STORE).getAll();tx.oncomplete=()=>resolve(request.result.sort((a,b)=>b.updated-a.updated));tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
export async function saveDraft(record){
 if(!record||typeof record.id!=='string'||!record.id||!record.metadata||!record.files?.media?.blob||record.files.media.blob.size>MAX_FILE)throw Error('invalid');
 const db=await database();return new Promise((resolve,reject)=>{
 const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),all=store.getAll();let failure=null;
 all.onsuccess=()=>{const bytes=rows=>rows.reduce((n,r)=>n+Object.values(r.files).reduce((s,f)=>s+(f?.blob?.size||0),0),0);
 if(bytes([...all.result.filter(r=>r.id!==record.id),record])>MAX_TOTAL){failure=Error('quota');tx.abort();return}
 if(all.result.length>=200&&!all.result.some(r=>r.id===record.id)){failure=Error('quota');tx.abort();return}
 store.put(record)};
 tx.oncomplete=()=>resolve(record);tx.onerror=()=>reject(failure||tx.error);tx.onabort=()=>reject(failure||tx.error);
 });
}
