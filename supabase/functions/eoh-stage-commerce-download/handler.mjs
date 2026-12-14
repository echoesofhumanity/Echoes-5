// Staging only. Never return a Storage URL or accept a caller-supplied path.
const origin='https://ymxpbkviadypsvahrqwt.supabase.co';
const fixtures=Object.freeze({
 'fixtures/academy.txt':{size:51,sha:'66b7263cfdab51718f69a94fab7b4f4f971b313febb3033b96e4ce2270b1aa9f'},
 'fixtures/media.txt':{size:49,sha:'e4c5ced70560bdfbd1c9d7e20aecd26542db3f8ed71cf96c8032dd5630ea89c6'}
});
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Expires':'0','Vary':'Authorization','X-Content-Type-Options':'nosniff'};
export function createHandler({url,serviceKey,fetch:transport=fetch}){
 return async request=>{
  const reject=status=>new Response(null,{status,headers});
  if(request.method==='OPTIONS')return reject(204);
  if(request.method!=='POST')return reject(405);
  if(url!==origin||!serviceKey)return reject(503);
  const authorization=request.headers.get('Authorization');
  if(!/^Bearer [\w.-]+$/.test(authorization||'')||!request.headers.get('apikey'))return reject(401);
  if(Number(request.headers.get('content-length')||0)>1024)return reject(413);
  try{
   const body=await request.text();if(body.length>1024)return reject(413);
   const parsed=JSON.parse(body),line=parsed.line_id;
   if(Object.keys(parsed).length!==1||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(line||''))return reject(400);
   const userHeaders={apikey:request.headers.get('apikey'),Authorization:authorization};
   const call=(path,options)=>transport(origin+path,{...options,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
   const user=await call('/auth/v1/user',{headers:userHeaders});
   if(!user.ok||!(await user.json()).id)return reject(401);
   async function entitlement(){
    const response=await call('/rest/v1/rpc/eoh_stage_commerce_library',{method:'POST',headers:{...userHeaders,'Content-Type':'application/json'},body:'{}'});
    if(!response.ok)return null;const result=await response.json();
    if(result?.mode!=='synthetic_only'||!Array.isArray(result.items))return null;
    const item=result.items.find(i=>i.line_id===line),fixture=fixtures[item?.object_path];
    return fixture&&item.download_enabled===true&&item.sha256===fixture.sha&&item.size_bytes===fixture.size?item:null;
   }
   const item=await entitlement();if(!item)return reject(403);
   const response=await call('/storage/v1/object/eoh-stage-commerce-synthetic/'+item.object_path,{headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey}});
   if(!response.ok)return reject(502);
   // These two fixed fixtures are tiny. Bound the stream before buffering bytes.
   const reader=response.body.getReader(),chunks=[];let size=0;
   while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>item.size_bytes){await reader.cancel();return reject(502);}chunks.push(value);}
   if(size!==item.size_bytes)return reject(502);const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   if(sha!==item.sha256)return reject(502);
   // Check current rights again after the Storage fetch, before releasing bytes.
   const fresh=await entitlement();if(!fresh||fresh.object_path!==item.object_path)return reject(403);
   return new Response(bytes,{headers:{...headers,'Content-Type':'text/plain; charset=utf-8','Content-Disposition':'attachment; filename="'+item.object_path.split('/').pop()+'"'}});
  }catch{return reject(400);}
 };
}
