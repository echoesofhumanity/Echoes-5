(function(root){'use strict';
// No credentials, sign-in, persistent state or staging endpoints. Use the existing Admin V3 client.
const URL='https://nlawhidxubnmoxtcxbiq.supabase.co';
const CAP='eoh_admin_v3_appointments_capability';
const SNAP='eoh_admin_v3_appointments_snapshot';
const OPS=Object.freeze({central:'eoh_admin_v3_appointments_change',submit:'eoh_admin_v3_salkim_submit',decide:'eoh_admin_v3_salkim_decide'});
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const unwrap=r=>{if(!r||r.error)throw Error('appointment_service_unavailable');return r.data};
async function open(db,contract){
 if(!db||db.supabaseUrl!==URL||!contract?.safeSnapshot||!contract?.request||!contract?.receipt)throw Error('appointment_service_unavailable');
 let actor=null,role=null,closed=false,writing=false,revis=0;
 const close=()=>{closed=true;actor=null;role=null;revis++};
 const check=async()=>{
  if(closed)throw Error('closed');const rev=revis;
  const id=unwrap(await db.auth.getUser())?.user?.id;
  if(!uuid(id)||actor&&actor!==id||closed||rev!==revis)throw Error('identity_changed');
  const a=unwrap(await db.auth.mfa.getAuthenticatorAssuranceLevel());
  if(a?.currentLevel!=='aal2'||closed||rev!==revis)throw Error('mfa_required');
  // This capability endpoint must independently check the live server session and the role.
  const p=unwrap(await db.rpc(CAP));
  if(!p||p.contract!==1||p.enabled!==true||p.actor!==id||!['super_admin','department_admin'].includes(p.role)||role&&p.role!==role||closed||rev!==revis)throw Error('appointment_access_denied');
  actor=id;role=p.role;return rev;
 };
 const snapshotChecked=async rev=>{
  const data=unwrap(await db.rpc(SNAP));
  if(closed||rev!==revis)throw Error('closed');
  const view=contract.safeSnapshot(data,actor);
  if(view.role!==role)throw Error('role_changed');
  return view;
 };
 try{await check()}catch(e){close();throw e}
 return Object.freeze({
  who:()=>closed?null:Object.freeze({actor,role}),
  get writable(){return !closed},
  close,
  async snapshot(){try{return await snapshotChecked(await check())}catch(e){close();throw e}},
  async change(op,input){
   if(closed||writing||!Object.hasOwn(OPS,op))throw Error('appointment_action_denied');
   writing=true;
   try{
    const rev=await check(),view=await snapshotChecked(rev),args=contract.request(view,op,input);
    // Do not retry mutations; the validated receipt and subsequent snapshot establish the outcome.
    if(closed||rev!==revis)throw Error('closed');
    const receipt=unwrap(await db.rpc(OPS[op],{...args,p_expected_actor:actor}));
    if(closed||rev!==revis)throw Error('closed');
    return contract.receipt(view,op,input,receipt);
   }catch(e){close();throw e}finally{writing=false}
  }
 });
}
const api=Object.freeze({open});if(typeof module==='object')module.exports=api;else root.EchoesProductionAppointmentSession=api;
})(globalThis);
