const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const emailOk=x=>typeof x==='string'&&x.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(x);
const tokenOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{32,256}$/.test(x);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
// Dependency injection keeps privileged code testable without real accounts or service keys.
export function makeHandler(config, deps){
 const cors={'Access-Control-Allow-Origin':config.origin,'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
 const json=(status,body)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
 return async request=>{
  if(request.headers.get('origin')!==config.origin)return json(403,{error:'denied'});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(request.method!=='POST')return json(405,{error:'denied'});
  const auth=request.headers.get('authorization');
  if(!auth||!/^Bearer [A-Za-z0-9._~-]+$/.test(auth))return json(401,{error:'denied'});
  let reservation=null,actor=null;
  try{
   const raw=await request.text();if(raw.length>4096)return json(400,{error:'invalid'});
   let input;try{input=JSON.parse(raw)}catch{return json(400,{error:'invalid'})}
   if(!exact(input,['email','request','resend'])||!uuid(input.request)||!(input.resend===null||uuid(input.resend))||!emailOk(input.email))return json(400,{error:'invalid'});
   const email=input.email.trim().toLowerCase();
   if(config.testOnly&&!email.endsWith('@example.invalid'))return json(403,{error:'denied'});
   const session=await deps.authenticate(auth);actor=session?.actor;
   if(!uuid(actor)||!await session.allowed())return json(403,{error:'denied'});
   reservation=await session.reserve(email,input.request,input.resend);
   if(!reservation||reservation.contract!==1||reservation.issuer!==actor||reservation.request!==input.request||reservation.email!==email||!uuid(reservation.id)||!(reservation.target===null||uuid(reservation.target)))throw Error('reservation');
   // Only the Auth Admin API creates the account. No custom password or email confirmation.
   const generated=await deps.generate(email);
   const user=generated?.user,props=generated?.properties;
   if(!uuid(user?.id)||user.email?.toLowerCase()!==email||user.email_confirmed_at||
      (reservation.target!==null&&user.id!==reservation.target)||props?.verification_type!=='invite'||!tokenOk(props.hashed_token))throw Error('unexpected_auth_response');
   if(!await deps.recordIssue(reservation.id,input.request,actor,user.id))throw Error('receipt');
   // Independently re-check that the original inviter still has a live authorized session.
   if(!await session.allowed())throw Error('session_lost');
   const link=new URL(config.acceptUrl);link.hash=new URLSearchParams({invite:reservation.id,token_hash:props.hashed_token}).toString();
   return json(200,{contract:1,id:reservation.id,email,link:link.href});
  }catch{
   // Unknown Auth/transport outcome: never blindly create or resend. Keep a review receipt.
   if(reservation&&uuid(reservation.id)&&uuid(reservation.request)&&uuid(actor)){
    try{await deps.recordReview(reservation.id,reservation.request,actor)}catch{}
   }
   return json(409,{error:'review'});
  }
 };
}
