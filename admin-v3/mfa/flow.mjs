// Required MFA; final access is independently checked by the server.
const PROJECT = 'https://nlawhidxubnmoxtcxbiq.supabase.co';
const uuid = x => typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const result = r => { if (!r || r.error) throw Error('request_failed'); return r.data; };
const factorOK = f => uuid(f?.id) && f.factor_type === 'totp';
export function createEnrollment(db, emit = () => {}, entry = 'admin') {
  if (db?.supabaseUrl !== PROJECT || !db.auth?.mfa) throw Error('wrong_project');
  const stateRPC=entry==='creator'?'eoh_creator_editor_mfa_state':entry==='appointments'?'eoh_admin_v3_appointments_access_state':entry==='volunteers'?'eoh_admin_v3_volunteers_access_state':'eoh_admin_v3_access_state';
  const matchesWorkspace=a=>!['appointments','volunteers'].includes(entry)||a?.workspace===entry;
  let actor = null, generation = 0, running = false, dead = false;
  let state = { phase:'checking', factors:[], pending:null, busy:false, error:'' };
  const set = patch => { state = {...state, ...patch}; emit({...state, factors:state.factors.map(f=>({...f})), pending:state.pending&&{...state.pending}}); };
  const wipe = phase => set({phase,factors:[],pending:null,error:'',busy:false});
  const fence = g => { if (dead || g !== generation) throw Error('session_changed'); };
  function close(){dead=true; generation++; actor=null;wipe('closed');}
  async function identity(g){
    const id = result(await db.auth.getUser())?.user?.id;fence(g);
    if (!uuid(id) || (actor && actor !== id)) { close();throw Error('session_changed'); }
    actor=id;
    const access=result(await db.rpc(stateRPC));fence(g);
    if(access?.contract!==1||access.actor!==id||access.eligible!==true||!matchesWorkspace(access)){close();throw Error('not_eligible');}
    return id;
  }
  async function factors(g){
    const all=result(await db.auth.mfa.listFactors())?.all;fence(g);
    if(!Array.isArray(all))throw Error('factor_list_failed');
    return all;
  }
  async function inspect(g){
    await identity(g);
    const levels=result(await db.auth.mfa.getAuthenticatorAssuranceLevel());fence(g);
    const all=await factors(g);
    const verified=all.filter(f=>factorOK(f)&&f.status==='verified').map(f=>({id:f.id,label:String(f.friendly_name||'TOTP').slice(0,80)}));
    const waiting=all.filter(f=>factorOK(f)&&f.status==='unverified').map(f=>({id:f.id,label:String(f.friendly_name||'TOTP').slice(0,80)}));
    if(levels?.currentLevel==='aal2'&&levels?.nextLevel==='aal2'&&verified.length) {const a=result(await db.rpc(stateRPC));fence(g);if(a?.contract===1&&a.actor===actor&&a.authorized===true&&matchesWorkspace(a)){wipe('verified');return;}wipe('blocked');return;}
    if(levels?.currentLevel!=='aal1'){wipe('blocked');return;}
    if(verified.length&&levels.nextLevel==='aal2'){set({phase:'challenge',factors:verified,pending:null,error:''});return;}
    if(levels.nextLevel!=='aal1'||all.some(f=>f.status==='verified')){wipe('blocked');return;}
    if(waiting.length){set({phase:'orphan',factors:waiting,pending:null,error:''});return;}
    if(all.length){wipe('blocked');return;}
    set({phase:'enroll',factors:[],pending:null,error:''});
  }
  async function run(action,error='failed'){
    if(dead||running) return false;
    running=true;const g=generation;set({busy:true,error:''});
    try{await action(g);fence(g);return true;}
    catch{if(!dead&&g===generation)set({error});return false;}
    finally{running=false;if(!dead&&g===generation)set({busy:false});}
  }
  const start=()=>run(async g=>{wipe('checking');set({busy:true});await inspect(g);},'check_failed');
  const enroll=()=>state.phase!=='enroll'?false:run(async g=>{
    await identity(g);const all=await factors(g);
    if(all.length) {await inspect(g);return;}
    const e=result(await db.auth.mfa.enroll({factorType:'totp',friendlyName:'Echoes Admin V3'}));fence(g);
    if(!uuid(e?.id)||typeof e.totp?.secret!=='string'||!e.totp.secret)throw Error('invalid_enrollment');
    await identity(g);fence(g);
    set({phase:'setup',pending:{id:e.id,secret:e.totp.secret},factors:[]});
  },'enroll_failed');
  function verify(id,code){
    const allowed=(state.phase==='setup'&&state.pending?.id===id)||(state.phase==='challenge'&&state.factors.some(f=>f.id===id));
    if(!allowed||!/^\d{6}$/.test(code)||!uuid(id))return false;
    return run(async g=>{
      await identity(g);
      const all=await factors(g);
      const expected=state.phase==='setup'?'unverified':'verified';
      if(!all.some(f=>factorOK(f)&&f.id===id&&f.status===expected))throw Error('factor_changed');
      result(await db.auth.mfa.challengeAndVerify({factorId:id,code}));fence(g);
      // Never re-display a successfully verified secret; inspect same identity and assurance.
      set({phase:'checking',pending:null,factors:[]});
      await inspect(g);
      if(state.phase!=='verified'){wipe('blocked');throw Error('verify_unconfirmed');}
    },'verify_failed');
  }
  function cancel(id){
    const allowed=state.phase==='setup'&&state.pending?.id===id||state.phase==='orphan'&&state.factors.some(f=>f.id===id);
    if(!allowed||!uuid(id))return false;
    return run(async g=>{
      await identity(g);const all=await factors(g);
      if(!all.some(f=>factorOK(f)&&f.id===id&&f.status==='unverified'))throw Error('not_pending');
      result(await db.auth.mfa.unenroll({factorId:id}));fence(g);
      set({phase:'checking',pending:null,factors:[]});await inspect(g);
    },'cancel_failed');
  }
  return Object.freeze({start,enroll,verify,cancel,close,observeSession(id){if(actor&&id!==actor)close();},phase:()=>state.phase});
}

