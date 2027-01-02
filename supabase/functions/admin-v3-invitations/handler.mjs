export const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export const emailOk=x=>typeof x==='string'&&x.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(x);
export const codeOk=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
export const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export const digest=async code=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))));
export function makeHandler(config,deps){
 const cors={'Access-Control-Allow-Origin':config.origin,'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
 const json=(status,body)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
 return async request=>{
  if(request.headers.get('origin')!==config.origin)return json(403,{error:'denied'});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(request.method!=='POST')return json(405,{error:'denied'});
  const auth=request.headers.get('authorization');if(!auth||!/^Bearer [A-Za-z0-9._~-]+$/.test(auth))return json(401,{error:'denied'});
  try{
   const raw=await request.text();if(raw.length>4096)return json(400,{error:'invalid'});
   let input;try{input=JSON.parse(raw)}catch{return json(400,{error:'invalid'})}
   if(!exact(input,['email','request','resend'])||!uuid(input.request)||!(input.resend===null||uuid(input.resend))||!emailOk(input.email))return json(400,{error:'invalid'});
   const email=input.email.trim().toLowerCase();if(config.testOnly&&!email.endsWith('@example.invalid'))return json(403,{error:'denied'});
   const session=await deps.authenticate(auth),actor=session?.actor;
   if(!uuid(actor)||!await session.allowed())return json(403,{error:'denied'});
   const code=hex(crypto.getRandomValues(new Uint8Array(32)));
   const r=await session.issue(email,input.request,input.resend,await digest(code));
   if(!r||r.contract!==2||r.issuer!==actor||r.request!==input.request||r.email!==email||r.id!==(input.resend??input.request)||!uuid(r.id)||typeof r.expires_at!=='string')throw Error('receipt');
   if(!await session.allowed())throw Error('session_lost');
   const link=new URL(config.acceptUrl);link.hash=new URLSearchParams({invite:r.id,code}).toString();
   return json(200,{contract:2,id:r.id,email,link:link.href,expires_at:r.expires_at});
  }catch{return json(409,{error:'review'})}
 };
}
