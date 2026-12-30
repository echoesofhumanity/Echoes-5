const test=require('node:test'),assert=require('node:assert/strict'),{inspect}=require('../admin-v3/core/mfa-gate.js'),fs=require('node:fs'),path=require('node:path');
const A='10000000-0000-0000-0000-000000000001',B='10000000-0000-0000-0000-000000000002';
const ok=data=>({data,error:null});
function db(o={}){
 return {auth:{getSession:async()=>ok({session:o.noSession?null:{user:{id:A}}}),getUser:async()=>ok({user:{id:o.user??A}}),mfa:{getAuthenticatorAssuranceLevel:async()=>ok({currentLevel:o.aal??'aal2'})}},rpc:async(name)=>{assert.equal(name,'eoh_admin_v3_access_state');return o.rpcError?{error:'unavailable'}:ok(o.state??{contract:1,actor:A,eligible:true,authorized:true})}};
}
const cases=[
 ['no session',{noSession:true},'login'],
 ['verified admin',{},'ready'],
 ['password only',{aal:'aal1',state:{contract:1,actor:A,eligible:true,authorized:false}},'mfa'],
 ['local AAL2 not server-authorized',{state:{contract:1,actor:A,eligible:true,authorized:false}},'blocked'],
 ['non-admin',{state:{contract:1,actor:A,eligible:false,authorized:false}},'blocked'],
 ['RPC failure',{rpcError:true},'blocked'],
 ['wrong actor',{state:{contract:1,actor:B,eligible:true,authorized:true}},'blocked'],
 ['session identity mismatch',{user:B},'blocked'],
 ['invalid contract',{state:{contract:2,actor:A,eligible:true,authorized:true}},'blocked'],
 ['impossible AAL1 authorized',{aal:'aal1'},'blocked'],
 ['unknown assurance',{aal:'other'},'blocked'],
 ['malformed response',{state:{authorized:true}},'blocked']
];
for(const [name,opts,phase] of cases)test(name,async()=>assert.equal((await inspect(db(opts))).phase,phase));
const source=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('Dashboard default is hidden and reveal is after initialization',()=>{assert.match(source('admin-v3/index.html'),/html:not\(\[data-admin-authorized="true"\]\) \.admin-app\{display:none!important\}/);const x=source('admin-v3/admin.js');assert(x.indexOf('EchoesAdminAuth.reveal()')>x.indexOf('EchoesAdminDashboard.initialize()'))});
test('legacy entries have safe fixed canonical destinations',()=>{for(const f of ['admin/index.html','admin-v2/index.html','admin-v2/login.html'])assert.match(source(f),/url=\.\.\/admin-v3\/(index|login)\.html/)});
test('MFA return hidden by default',()=>assert.match(source('admin-v3/mfa.html'),/id="adminMfaBack"[^>]+ hidden/));
test('editor route independently checks server and AAL',()=>{const s=source('creator-editor.html');assert(s.indexOf("db.rpc('eoh_creator_editor_mfa_state')")<s.indexOf('gate.hidden=true;workspace.hidden=false;await load()'))});
