import {createClient} from "npm:@supabase/supabase-js@2.121.0";
import {makeHandler} from "./handler.mjs";
const url=Deno.env.get("SUPABASE_URL")||"";
const anon=Deno.env.get("SUPABASE_ANON_KEY")||"";
const project="https://nlawhidxubnmoxtcxbiq.supabase.co";
const prefix="eoh_admin_v3_invite_";
const config={origin:"https://echoesofhumanity.github.io",acceptUrl:"https://echoesofhumanity.github.io/Echoes-5/admin-v3/invite.html",testOnly:false};
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const data=(r:any)=>{if(!r||r.error)throw Error("request_failed");return r.data;};
Deno.serve(async request=>{
 if(url!==project||!anon)return new Response('unavailable',{status:503,headers:{'Cache-Control':'no-store'}});
 return makeHandler(config,{
  async authenticate(authorization:string){
   const caller=createClient(url,anon,{...options,global:{headers:{Authorization:authorization}}});
   const actor=data(await caller.auth.getUser(authorization.slice(7)))?.user?.id;
   return {actor,async allowed(){try{const r=data(await caller.rpc(prefix+'admin_state'));return r?.contract===2&&r.actor===actor&&r.enabled===true}catch{return false}},
    async issue(email:string,request:string,resend:string|null,digest:string){return data(await caller.rpc(prefix+'issue_pending',{p_email:email,p_request:request,p_resend:resend,p_digest:digest}));}};
  }
 })(request);
});
