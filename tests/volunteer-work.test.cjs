const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const V=require('../admin-v3/volunteers/client'),G=require('../admin-v3/core/mfa-gate');
const A='10000000-0000-0000-0000-000000000001',B='10000000-0000-0000-0000-000000000002',C='30000000-0000-0000-0000-000000000001',D='30000000-0000-0000-0000-000000000002',R='50000000-0000-0000-0000-000000000001',date='2026-12-30T18:00:00Z';
const base={actor:A,role:'lead',leads:[],clusters:[],applications:[],members:[],tasks:[],notices:[],docs:[],events:[]};
const cl={id:C,title:'Workshop',area:'education',state:'active',version:1,created_at:date,lead:A,managed:true,department:'academy'};
const intake={contract:1,workspace_available:true,intake_open:false,notice_revision:null,notices:null};
const good={...base,clusters:[cl]};
function mock({aal='aal2',legacy=false,dept=false,vol=true,mode='lead',snapshot=good}={}){
 const calls=[],ok=data=>({data,error:null});
 const state=(workspace,eligible)=>({contract:1,actor:A,eligible,authorized:eligible&&aal==='aal2',...(workspace?{workspace}:{})});
 const db={supabaseUrl:'https://nlawhidxubnmoxtcxbiq.supabase.co',auth:{getSession:async()=>ok({session:{user:{id:A}}}),getUser:async()=>ok({user:{id:A}}),mfa:{getAuthenticatorAssuranceLevel:async()=>ok({currentLevel:aal})}},rpc:async(name,args)=>{calls.push([name,args]);if(name==='eoh_admin_v3_access_state')return ok(state('',legacy));if(name==='eoh_admin_v3_appointments_access_state')return ok(state('appointments',dept));if(name==='eoh_admin_v3_volunteers_access_state')return ok(state('volunteers',vol));if(name==='eoh_admin_v3_volunteers_snapshot')return ok(snapshot);if(name==='eoh_admin_v3_volunteers_change')return ok({id:D,version:1,state:'draft',op:'notice.create'});throw Error('unexpected RPC')}};
 return {db,calls};
}
test('lead-only admission uses exact separate route, MFA before AAL2 success',async()=>{assert.deepEqual(await G.inspect(mock().db),{phase:'ready',actor:A,workspace:'volunteers'});assert.deepEqual(await G.inspect(mock({aal:'aal1'}).db),{phase:'mfa',actor:A,workspace:'volunteers'});assert.equal((await G.inspect(mock({vol:false}).db)).phase,'blocked')});
test('existing legacy and department roles keep precedence; do not query unrelated access',async()=>{const x=mock({legacy:true});assert.equal((await G.inspect(x.db)).workspace,'legacy');assert.equal(x.calls.length,1);const y=mock({dept:true});assert.equal((await G.inspect(y.db)).workspace,'appointments');assert.equal(y.calls.length,2)});
test('lead snapshots must contain only exact active approved scope and no document access',()=>{assert.equal(V.safeSnapshot(good,A,'lead').clusters[0].id,C);for(const row of [{...cl,lead:B},{...cl,managed:false},{...cl,state:'archived'},{...cl,department:'central_admin'}])assert.throws(()=>V.safeSnapshot({...good,clusters:[row]},A,'lead'));assert.throws(()=>V.safeSnapshot({...good,docs:[{}]},A,'lead'));assert.throws(()=>V.safeSnapshot({...good,role:'coordinator'},A,'lead'))});
test('applicant snapshot cannot reveal lead identity or managed flag',()=>{const c={...cl,managed:false};delete c.lead;const v={...base,role:'applicant',intake,clusters:[c]};assert.doesNotThrow(()=>V.safeSnapshot(v,A,'applicant'));assert.throws(()=>V.safeSnapshot({...v,clusters:[cl]},A,'applicant'));assert.throws(()=>V.safeSnapshot({...v,applications:[{id:D,actor:B}]},A,'applicant'))});
test('operation validator denies direct Salkım or file operations',()=>{for(const op of ['cluster.create','cluster.archive','doc.reserve','doc.publish'])assert.throws(()=>V.changeRequest(op,C,null,R,{}))});
test('same Supabase session, bound mode/actor, only exact current cluster may mutate',async()=>{const x=mock(),s=await V.open(x.db,'lead');const result=await s.change('notice.create',C,null,R,{title:'Welcome',body:'Hello',language:'tr'});assert.equal(result.id,D);const [name,args]=x.calls.at(-1);assert.equal(name,'eoh_admin_v3_volunteers_change');assert.equal(args.p_expected_actor,A);assert.equal(args.p_mode,'lead');assert.equal(args.p_id,C);await assert.rejects(s.change('notice.create',D,null,R,{title:'Welcome',body:'Hello',language:'tr'}));assert.equal(s.who(),null)});
test('scope denied or MFA absent cannot open leader session',async()=>{await assert.rejects(V.open(mock({aal:'aal1'}).db,'lead'));await assert.rejects(V.open(mock({vol:false}).db,'lead'))});
test('ordinary participant path is bound to own mode and requires no leader MFA',async()=>{const c={...cl,managed:false};delete c.lead;const x=mock({aal:'aal1',vol:false,snapshot:{...base,role:'applicant',intake,clusters:[c]}}),s=await V.open(x.db,'applicant');assert.equal(s.who().role,'applicant');assert.equal(x.calls.some(([n])=>n==='eoh_admin_v3_volunteers_access_state'),false);await assert.rejects(s.change('notice.create',C,null,R,{title:'No',body:'No',language:'tr'}))});
test('auth or role change invalidates session and no subsequent mutation is sent',async()=>{const x=mock(),s=await V.open(x.db,'lead');x.db.auth.getUser=async()=>({data:{user:{id:B}},error:null});await assert.rejects(s.change('notice.create',C,null,R,{title:'Welcome',body:'Hello',language:'tr'}));assert.equal(s.who(),null);assert.equal(x.calls.some(([n])=>n==='eoh_admin_v3_volunteers_change'),false)});
test('leader UI uses no stage config, legacy admin script, second login, or browser storage transfer',()=>{const root=path.join(__dirname,'../admin-v3'),html=fs.readFileSync(path.join(root,'volunteers.html'),'utf8'),files=['entry.js','client.js','ui.js','link.js'].map(p=>fs.readFileSync(path.join(root,'volunteers',p),'utf8')).join('\n');assert.doesNotMatch(html+files,/ymxpbkviadypsvahrqwt|eoh_stage_|admin\.js|signInWithPassword|storage\.from\(|uploadPdf/);assert.match(html,/id="workspace" hidden/);assert.match(files,/entry=volunteers/);assert.match(files,/listener[s]\.abort\(\)/);assert.equal(Object.keys(require('../admin-v3/volunteers/i18n')).length,9)});
test('SQL work projection is read-only canonical view with direct FK, no global role or file storage',()=>{const sql=fs.readFileSync(path.join(__dirname,'../security/admin-v3-integration/salkim-volunteer-work.REVIEW.sql'),'utf8');assert.match(sql,/create view eoh_admin_v3_volunteers_private\.clusters with \(security_invoker=true\)/);assert.match(sql,/references eoh_admin_v3_appointments_private\.clusters\(id\)/);assert.doesNotMatch(sql,/create table eoh_admin_v3_volunteers_private\.clusters|storage\.|insert into public\.admin_user_roles|set enabled\s*=\s*true/);assert.match(sql,/pg_advisory_xact_lock\(2026122919\)/)});
test('unknown transport outcome closes the session instead of permitting blind retry',async()=>{const x=mock(),s=await V.open(x.db,'lead'),old=x.db.rpc;x.db.rpc=async(n,p)=>n==='eoh_admin_v3_volunteers_change'?{data:null,error:{message:'fetch failed',code:''}}:old(n,p);await assert.rejects(s.change('notice.create',C,null,R,{title:'Welcome',body:'Hello',language:'tr'}));assert.equal(s.who(),null)});
const openIntake={...intake,intake_open:true,notice_revision:'fixture-v1',notices:Object.fromEntries(['en','tr','ru','de','es','fr','pt','zh','ar'].map(l=>[l,'Synthetic notice']))};
test('public intake gate returns only exact non-personal release state; malformed or incomplete notices fail closed',()=>{
 assert.deepEqual(V.safeIntake(intake),intake);assert.deepEqual(V.safeIntake(openIntake),openIntake);
 for(const invalid of [{...openIntake,workspace_available:false},{...openIntake,notice_revision:null},{...openIntake,notices:{tr:'Only one'}},{...intake,actor:A},{...intake,notices:{tr:'Leak'}}]) assert.throws(()=>V.safeIntake(invalid));
});
test('applicant closed intake cannot send create; own mode cannot substitute data revision',async()=>{
 const c={...cl,managed:false};delete c.lead;
 const payload={alias:'Fixture',language:'tr',skills:'Education',availability:'One hour',consent:true,notice_revision:'fixture-v1'};
 for(const [gate,revision] of [[intake,'fixture-v1'],[openIntake,'old-revision']]){
  const x=mock({mode:'applicant',aal:'aal1',snapshot:{...base,role:'applicant',intake:gate,clusters:[c]}});
  const s=await V.open(x.db,'applicant');
  await assert.rejects(s.change('application.create',C,null,R,{...payload,notice_revision:revision}));
  assert.equal(x.calls.some(([name])=>name==='eoh_admin_v3_volunteers_change'),false);
 }
 assert.throws(()=>V.changeRequest('application.submit',C,1,R,{}));assert.doesNotThrow(()=>V.changeRequest('application.submit',C,1,R,{notice_revision:'fixture-v1'}));
});
test('portal entry uses existing account, no sign-up or legacy admin gateway, gated form and both links',()=>{
 const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'volunteer-application.html'),'utf8'),entry=fs.readFileSync(path.join(root,'volunteer/entry.js'),'utf8');
 assert.match(html,/id="login" hidden/);assert.match(html,/id="workspace" hidden/);assert.match(html,/assets\/js\/supabase-config.js/);
 assert.match(entry,/api\.availability\(db\)/);assert.match(entry,/api\.open\(db,'applicant'\)/);
 assert.doesNotMatch(html+entry,/signUp\(|admin-v3\/core|eoh_stage_|ymxpbkviadypsvahrqwt/);
 for(const name of ['hero','cta'])assert.match(fs.readFileSync(path.join(root,'sections/volunteers',name+'.html'),'utf8'),/href="volunteer-application.html"/);
});
