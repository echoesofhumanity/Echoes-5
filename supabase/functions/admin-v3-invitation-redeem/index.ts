import {createClient} from "npm:@supabase/supabase-js@2.121.0";
import {makeRedeemHandler} from "./handler.mjs";
const url=Deno.env.get("SUPABASE_URL")||"";
const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const project="https://nlawhidxubnmoxtcxbiq.supabase.co";
const prefix="eoh_admin_v3_invite_";
const config={origin:"https://echoesofhumanity.github.io",testOnly:false};
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const data=(r:any)=>{if(!r||r.error)throw Error("request_failed");return r.data;};
Deno.serve(async request=>{
 if(url!==project||!secret)return new Response('unavailable',{status:503,headers:{'Cache-Control':'no-store'}});
 const admin=createClient(url,secret,options);
 return makeRedeemHandler(config,{
  async claim(id:string,digest:string){return data(await admin.rpc(prefix+'claim',{p_id:id,p_digest:digest}));},
  async generate(email:string){return data(await admin.auth.admin.generateLink({type:'invite',email}));},
  async recordIssue(id:string,request:string,issuer:string,target:string){return data(await admin.rpc(prefix+'record_issue',{p_id:id,p_request:request,p_issuer:issuer,p_target:target}));},
  async recordReview(id:string,request:string,issuer:string){return data(await admin.rpc(prefix+'record_review',{p_id:id,p_request:request,p_issuer:issuer}));}
 })(request);
});
