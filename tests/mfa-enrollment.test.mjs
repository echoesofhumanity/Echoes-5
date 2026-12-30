import test from 'node:test';import assert from 'node:assert/strict';import {createEnrollment} from '../admin-v3/mfa/flow.mjs';
const A='10000000-0000-0000-0000-000000000001', B='10000000-0000-0000-0000-000000000002', F='20000000-0000-0000-0000-000000000001', G='20000000-0000-0000-0000-000000000002';
const verified=(id=F)=>({id,factor_type:'totp',status:'verified',friendly_name:'Test'});
const pending=(id=F)=>({id,factor_type:'totp',status:'unverified'});
function harness(opts={}){
 let uid=A,role=opts.role??'super_admin',all=opts.all??[],current=opts.current??'aal1',next=opts.next??'aal1',last,events=[],fail=false;
 const ok=data=>({data,error:null}),calls=[];
 const db={supabaseUrl:'https://nlawhidxubnmoxtcxbiq.supabase.co',rpc:async(name)=>{assert.ok(['eoh_admin_v3_access_state','eoh_creator_editor_mfa_state','eoh_admin_v3_appointments_access_state','eoh_admin_v3_volunteers_access_state'].includes(name));const eligible=role!=='member';return ok({contract:1,actor:uid,eligible,authorized:eligible&&current==='aal2',...(name==='eoh_admin_v3_appointments_access_state'?{workspace:opts.wrongWorkspace?'legacy':'appointments'}:name==='eoh_admin_v3_volunteers_access_state'?{workspace:opts.wrongWorkspace?'appointments':'volunteers'}:{})});},auth:{getUser:async()=>ok({user:{id:uid}}),mfa:{
  getAuthenticatorAssuranceLevel:async()=>ok({currentLevel:current,nextLevel:next}),
  listFactors:async()=>ok({all:[...all]}),
  enroll:async()=>{calls.push('enroll');all=[pending()];return ok({id:F,totp:{secret:'SYNTHETIC-TEST-ONLY'}})},
  challengeAndVerify:async({factorId,code})=>{calls.push(['verify',factorId]);if(fail||code!=='123456')return {error:'bad'};all=all.map(f=>f.id===factorId?verified(f.id):f);current=next='aal2';return ok({})},
  unenroll:async({factorId})=>{calls.push(['cancel',factorId]);all=all.filter(f=>f.id!==factorId);return ok({})}
 }}};
 const flow=createEnrollment(db,s=>{last=s;events.push(s)},opts.entry||'admin');
 return {db,flow,calls,events,get s(){return last},setUid(id){uid=id},setRole(r){role=r},setAll(a){all=a},setFail(v){fail=v}};
}
test('reject a non-production client',()=>assert.throws(()=>createEnrollment({supabaseUrl:'https://staging.invalid'}),/wrong_project/));
test('unassigned account cannot enroll',async()=>{let h=harness({role:'member'});await h.flow.start();assert.equal(h.s.phase,'closed');assert.equal(await h.flow.enroll(),false);assert.deepEqual(h.calls,[])});
test('existing content admin can inspect without enrollment',async()=>{let h=harness({role:'content_admin'});await h.flow.start();assert.equal(h.s.phase,'enroll');assert.deepEqual(h.calls,[])});
test('new enrollment only after explicit action',async()=>{let h=harness();await h.flow.start();assert.equal(h.s.phase,'enroll');assert.deepEqual(h.calls,[]);await h.flow.enroll();assert.equal(h.s.phase,'setup');assert.equal(h.s.pending.id,F);assert.deepEqual(h.calls,['enroll'])});
test('valid code clears enrollment secret and confirms assurance',async()=>{let h=harness();await h.flow.start();await h.flow.enroll();await h.flow.verify(F,'123456');assert.equal(h.s.phase,'verified');assert.equal(h.s.pending,null);assert(!h.s.factors.length)});
test('bad code does not start another enrollment',async()=>{let h=harness();await h.flow.start();await h.flow.enroll();await h.flow.verify(F,'654321');assert.equal(h.s.phase,'setup');assert.equal(h.s.error,'verify_failed');assert.equal(h.calls.filter(x=>x==='enroll').length,1)});
test('malformed code and wrong factor do not call verification',async()=>{let h=harness();await h.flow.start();await h.flow.enroll();assert.equal(h.flow.verify(F,'abc'),false);assert.equal(h.flow.verify(G,'123456'),false);assert.deepEqual(h.calls,['enroll'])});
test('existing verified factor prompts challenge not enrollment',async()=>{let h=harness({all:[verified()],next:'aal2'});await h.flow.start();assert.equal(h.s.phase,'challenge');assert.equal(h.flow.enroll(),false);await h.flow.verify(F,'123456');assert.equal(h.s.phase,'verified');assert.deepEqual(h.calls,[['verify',F]])});
test('already AAL2 with verified TOTP does not change factors',async()=>{let h=harness({all:[verified()],current:'aal2',next:'aal2'});await h.flow.start();assert.equal(h.s.phase,'verified');assert.deepEqual(h.calls,[])});
test('orphan pending TOTP can be explicitly cancelled',async()=>{let h=harness({all:[pending()]});await h.flow.start();assert.equal(h.s.phase,'orphan');await h.flow.cancel(F);assert.equal(h.s.phase,'enroll');assert.deepEqual(h.calls,[['cancel',F]])});
test('never unenroll a verified factor even if pending changed',async()=>{let h=harness({all:[pending()]});await h.flow.start();h.setAll([verified()]);await h.flow.cancel(F);assert.equal(h.s.error,'cancel_failed');assert.deepEqual(h.calls,[])});
test('cancel only the pending factor created by this flow',async()=>{let h=harness();await h.flow.start();await h.flow.enroll();assert.equal(h.flow.cancel(G),false);await h.flow.cancel(F);assert.equal(h.s.pending,null);assert.deepEqual(h.calls,['enroll',['cancel',F]])});
test('identity changed before verify denies and wipes',async()=>{let h=harness();await h.flow.start();await h.flow.enroll();h.setUid(B);await h.flow.verify(F,'123456');assert.equal(h.s.phase,'closed');assert.equal(h.s.pending,null);assert.deepEqual(h.calls,['enroll'])});
test('observed other session wipes secret immediately',async()=>{let h=harness();await h.flow.start();await h.flow.enroll();h.flow.observeSession(B);assert.equal(h.s.phase,'closed');assert.equal(h.s.pending,null)});
test('role removed before enrollment denies operation',async()=>{let h=harness();await h.flow.start();h.setRole('member');await h.flow.enroll();assert.equal(h.s.phase,'closed');assert.deepEqual(h.calls,[])});
test('mismatched assurance fails closed',async()=>{let h=harness({current:'aal1',next:'aal2',all:[]});await h.flow.start();assert.equal(h.s.phase,'blocked');assert.deepEqual(h.calls,[])});
test('duplicate calls while busy cannot create two factors',async()=>{let h=harness();await h.flow.start();await Promise.all([h.flow.enroll(),h.flow.enroll()]);assert.equal(h.calls.filter(x=>x==='enroll').length,1)});
test('late response after close does not repopulate secret',async()=>{let h=harness();await h.flow.start();let resolve;h.db.auth.mfa.enroll=()=>new Promise(r=>resolve=r);const p=h.flow.enroll();while(!resolve)await new Promise(r=>setImmediate(r));h.flow.close();resolve({data:{id:F,totp:{secret:'NOT-TO-BE-DISPLAYED'}}});await p;assert.equal(h.s.phase,'closed');assert.equal(h.s.pending,null)});

test('server denial despite local AAL2 stays blocked',async()=>{let h=harness({all:[verified()],current:'aal2',next:'aal2'});h.db.rpc=async()=>({data:{contract:1,actor:A,eligible:true,authorized:false}});await h.flow.start();assert.equal(h.s.phase,'blocked')});

test('scoped enrollment/challenge uses only scope contract and cannot become legacy admin',async()=>{const h=harness({entry:'appointments',all:[verified()],next:'aal2'});await h.flow.start();assert.equal(h.s.phase,'challenge');await h.flow.verify(F,'123456');assert.equal(h.s.phase,'verified');assert.deepEqual(h.calls,[['verify',F]]);});
test('wrong workspace scope MFA cannot enroll or verify',async()=>{const h=harness({entry:'appointments',wrongWorkspace:true});await h.flow.start();assert.equal(h.s.phase,'closed');assert.equal(await h.flow.enroll(),false);});

test('leader MFA challenge and final proof use only volunteer scope contract',async()=>{const h=harness({entry:'volunteers',all:[verified()],next:'aal2'});await h.flow.start();assert.equal(h.s.phase,'challenge');await h.flow.verify(F,'123456');assert.equal(h.s.phase,'verified');assert.deepEqual(h.calls,[['verify',F]])});
test('volunteer MFA denies a department-only workspace proof',async()=>{const h=harness({entry:'volunteers',wrongWorkspace:true});await h.flow.start();assert.equal(h.s.phase,'closed');assert.equal(await h.flow.enroll(),false)});
