import {createClient} from "npm:@supabase/supabase-js@2.121.0";
import {makeHandler} from "./handler.mjs";
const url=Deno.env.get("SUPABASE_URL")||"";
const anon=Deno.env.get("SUPABASE_ANON_KEY")||"";
const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const project="https://nlawhidxubnmoxtcxbiq.supabase.co";
const prefix="eoh_admin_v3_invite_";
const config={origin:"https://echoesofhumanity.github.io",acceptUrl:"https://echoesofhumanity.github.io/Echoes-5/admin-v3/invite.html",testOnly:false};
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const data=(r:any)=>{if(!r||r.error)throw Error("request_failed");return r.data;};
Deno.serve(async request=>{
 if(url!==project||!anon||!secret)return new Response('unavailable',{status:503,headers:{'Cache-Control':'no-store'}});
 const admin=createClient(url,secret,options);
 const handler=makeHandler(config,{
  async authenticate(authorization:string){
   const caller=createClient(url,anon,{...options,global:{headers:{Authorization:authorization}}});
   const user=data(await caller.auth.getUser(authorization.slice(7)))?.user;
   const actor=user?.id;
   return {actor,async allowed(){try{const r=data(await caller.rpc(prefix+'admin_state'));return r?.contract===1&&r.actor===actor&&r.enabled===true}catch{return false}},
    async reserve(email:string,request:string,resend:string|null){return data(await caller.rpc(prefix+'reserve',{p_email:email,p_request:request,p_resend:resend}));}};
  },
  async generate(email:string){return data(await admin.auth.admin.generateLink({type:'invite',email}));},
  async recordIssue(id:string,request:string,issuer:string,target:string){return data(await admin.rpc(prefix+'record_issue',{p_id:id,p_request:request,p_issuer:issuer,p_target:target}));},
  async recordReview(id:string,request:string,issuer:string){return data(await admin.rpc(prefix+'record_review',{p_id:id,p_request:request,p_issuer:issuer}));}
 });
 return handler(request);
});
