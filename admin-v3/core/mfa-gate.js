(function(root){
'use strict';
const validId=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const unwrap=r=>{if(!r||r.error)throw Error('verification_failed');return r.data};
async function inspect(db){
 try{
  const session=unwrap(await db.auth.getSession())?.session;
  if(!session)return {phase:'login'};
  const id=unwrap(await db.auth.getUser())?.user?.id;
  if(!validId(id)||session.user?.id!==id)return {phase:'blocked'};
  let state=unwrap(await db.rpc('eoh_admin_v3_access_state')),workspace='legacy';
  if(state?.contract!==1||state.actor!==id||typeof state.eligible!=='boolean'||typeof state.authorized!=='boolean')return {phase:'blocked'};
  // Scope-only admission is a different, server-verified contract, not a global admin role.
  // Never fall back from an inconsistent/denied eligible legacy session.
  if(state.eligible===false&&state.authorized===false){
   state=unwrap(await db.rpc('eoh_admin_v3_appointments_access_state'));
   workspace='appointments';
   if(state?.contract!==1||state.actor!==id||typeof state.eligible!=='boolean'||state.workspace!=='appointments'||typeof state.authorized!=='boolean')return {phase:'blocked'};
   if(state.eligible===false&&state.authorized===false){
    state=unwrap(await db.rpc('eoh_admin_v3_volunteers_access_state'));
    workspace='volunteers';
    if(state?.contract!==1||state.actor!==id||state.workspace!=='volunteers'||state.eligible!==true||typeof state.authorized!=='boolean')return {phase:'blocked'};
   }
  }
  if(state.eligible!==true)return {phase:'blocked'};
  const levels=unwrap(await db.auth.mfa.getAuthenticatorAssuranceLevel());
  if(levels?.currentLevel==='aal1'&&state.authorized===false)return {phase:'mfa',actor:id,workspace};
  if(levels?.currentLevel==='aal2'&&state.authorized===true)return {phase:'ready',actor:id,workspace};
  return {phase:'blocked'};
 }catch{return {phase:'blocked'};}
}
const api=Object.freeze({inspect});
if(typeof module==='object')module.exports=api;else root.EchoesAdminMfaGate=api;
})(globalThis);

