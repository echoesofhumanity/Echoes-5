const test=require('node:test'),assert=require('node:assert/strict'),{inspect}=require('../admin-v3/core/mfa-gate.js');
const A='10000000-0000-0000-0000-000000000001',B='10000000-0000-0000-0000-000000000002';
const legacy={contract:1,actor:A,eligible:false,authorized:false};
function fixture(override={}) {
 const opts={global:legacy,scope:{contract:1,actor:A,workspace:'appointments',eligible:true,authorized:true},aal:'aal2',...override};
 const calls=[],ok=data=>({data,error:null});
 return {calls,db:{auth:{getSession:async()=>ok({session:{user:{id:A}}}),getUser:async()=>ok({user:{id:A}}),mfa:{getAuthenticatorAssuranceLevel:async()=>ok({currentLevel:opts.aal})}},rpc:async name=>{calls.push(name);return name==='eoh_admin_v3_access_state'?ok(opts.global):opts.scopeError?{error:'off'}:ok(opts.scope)}}};
}
test('scope ready without global role, correct single destination',async()=>{const x=fixture();assert.deepEqual(await inspect(x.db),{phase:'ready',actor:A,workspace:'appointments'});assert.deepEqual(x.calls,['eoh_admin_v3_access_state','eoh_admin_v3_appointments_access_state']);});
test('scope AAL1 redirects to MFA without exposing workspace',async()=>{const x=fixture({aal:'aal1',scope:{contract:1,actor:A,workspace:'appointments',eligible:true,authorized:false}});assert.deepEqual(await inspect(x.db),{phase:'mfa',actor:A,workspace:'appointments'});});
test('scope revoked, bad actor/workspace, disabled RPC and AAL2 mismatch fail closed',async()=>{for(const o of [{scopeError:true},{scope:{contract:1,actor:B,workspace:'appointments',eligible:true,authorized:true}},{scope:{contract:1,actor:A,workspace:'legacy',eligible:true,authorized:true}},{scope:{contract:1,actor:A,workspace:'appointments',eligible:false,authorized:false}},{scope:{contract:1,actor:A,workspace:'appointments',eligible:true,authorized:false}},{aal:'aal1'}])assert.equal((await inspect(fixture(o).db)).phase,'blocked');});
test('legacy MFA path neither queries nor depends on scope backend',async()=>{const x=fixture({global:{contract:1,actor:A,eligible:true,authorized:true},scopeError:true});assert.equal((await inspect(x.db)).workspace,'legacy');assert.equal(x.calls.length,1);});
test('legacy eligible AAL2 rejected does not fall through to scoped admission',async()=>{const x=fixture({global:{contract:1,actor:A,eligible:true,authorized:false}});assert.equal((await inspect(x.db)).phase,'blocked');assert.equal(x.calls.length,1);});
