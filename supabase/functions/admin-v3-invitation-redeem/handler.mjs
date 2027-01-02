import {uuid,emailOk,codeOk,exact,digest} from './issue-shared.mjs';
const providerToken=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{32,256}$/.test(x);
export function makeRedeemHandler(config,deps){
 const cors={'Access-Control-Allow-Origin':config.origin,'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
 const json=(status,body)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
 return async request=>{
  if(request.headers.get('origin')!==config.origin)return json(403,{error:'denied'});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(request.method!=='POST')return json(405,{error:'denied'});
  let claim=null;
  try{
   const raw=await request.text();if(raw.length>1024)return json(400,{error:'invalid'});
   let input;try{input=JSON.parse(raw)}catch{return json(400,{error:'invalid'})}
   if(!exact(input,['id','code'])||!uuid(input.id)||!codeOk(input.code))return json(400,{error:'invalid'});
   claim=await deps.claim(input.id,await digest(input.code));
   if(!claim||claim.contract!==2||claim.id!==input.id||!uuid(claim.issuer)||!uuid(claim.request)||!emailOk(claim.email))return json(409,{error:'unavailable'});
   if(config.testOnly&&!claim.email.endsWith('@example.invalid'))throw Error('test_boundary');
   const generated=await deps.generate(claim.email),user=generated?.user,props=generated?.properties;
   if(!uuid(user?.id)||user.email?.toLowerCase()!==claim.email||user.email_confirmed_at||props?.verification_type!=='invite'||!providerToken(props.hashed_token))throw Error('unexpected_auth_response');
   if(!await deps.recordIssue(claim.id,claim.request,claim.issuer,user.id))throw Error('receipt');
   return json(200,{contract:2,id:claim.id,actor:user.id,token_hash:props.hashed_token});
  }catch{
   if(claim&&uuid(claim.id)&&uuid(claim.request)&&uuid(claim.issuer)){try{await deps.recordReview(claim.id,claim.request,claim.issuer)}catch{}}
   return json(409,{error:'unavailable'});
  }
 };
}
