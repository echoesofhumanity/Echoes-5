// Private parent-only bridge from the phone-accepted MFA flow to the existing session broker.
// No persistent token or second password login. Never expose getVerifiedSession to an iframe.
import {createMfaFlow} from '../../security/mfa-isolated/flow.mjs';
import {createStagingMfaAdapter} from '../../security/mfa-isolated/supabase-adapter.mjs';
export function createMfaProvider(client){
 let flow;
 async function probe(c){
  const {data,error}=await c.rpc('eoh_stage_admin_mfa_state');
  if(error||data?.contract!==1||typeof data.eligible!=='boolean'||typeof data.authorized!=='boolean')throw Error('security_check_unavailable');
  return data;
 }
 const adapter=createStagingMfaAdapter({client,eligible:async c=>(await probe(c)).eligible,authorize:async c=>(await probe(c)).authorized});
 flow=createMfaFlow(adapter);
 return Object.freeze({
  state:flow.getState,login:(email,password)=>flow.login({email,password}),enroll:flow.enroll,verify:flow.verify,cancel:flow.cancelEnrollment,signOut:flow.signOut,
  async getVerifiedSession(){
   if(flow.getState().phase!=='ready')throw Error('mfa_required');
   const {data,error}=await client.auth.getSession();
   if(error||!data?.session||flow.getState().phase!=='ready')throw Error('mfa_required');
   return data.session;
  }
 });
}
