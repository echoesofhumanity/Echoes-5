const test=require('node:test'),a=require('node:assert/strict'),B=require('./broker'),A=require('./sections'),P=require('./panel-bridge'),C=require('../../admin-v3/assignments/client'),L=require('../../admin-v3/assignments/locale');
const actor='11111111-1111-4111-8111-111111111111',lead='22222222-2222-4222-8222-222222222222',sup='33333333-3333-4333-8333-333333333333',id='44444444-4444-4444-8444-444444444444',cluster='55555555-5555-4555-8555-555555555555';
const p={id,department:'radio',operation:'create',cluster_id:cluster,title:'Radio team',proposed_lead:lead,proposer:actor,expected_version:0,state:'pending',submitted_at:'2026-12-29T12:00:00Z',reviewer:null,reviewed_at:null,reason:null};
const catalogSrc=require('node:fs').readFileSync(require('node:path').join(__dirname,'../../security/admin-v3-integration/central-appointments.stage.sql'),'utf8');
const catalog=[...catalogSrc.matchAll(/\('([a-z_]+)','([^']+)',array\[([^\]]+)\],(true|false)\)/g)].map(x=>({code:x[1],label:x[2],areas:[...x[3].matchAll(/'P[0-9]{2}'/g)].map(y=>y[0].slice(1,-1)),assignable:x[4]==='true'}));
const central={catalog,accounts:[{actor,label:'Test proposer',eligible:true},{actor:lead,label:'Test lead',eligible:true}],assignments:[],events:[]};
const department={central:null,actor,role:'department_admin',departments:['radio'],candidates:[{actor:lead,department:'radio',label:'Test lead'}],people:[],proposals:[],clusters:[]};
const review={central,actor:sup,role:'super_admin',departments:[],candidates:[],people:[{actor,label:'Test proposer'},{actor:lead,label:'Test lead'}],proposals:[p],clusters:[]};
const input={id,department:'radio',operation:'create',cluster,title:'Radio team',lead,version:0},proof={contract:1,eligible:true,authorized:true};
function setup({serverProof=proof,serverActor=actor,clock=()=>0,delay=null,view=department,readOnly=false}={}){
 let phase='signed-out',logins=0,outs=0,calls=[];
 const provider={state:()=>({phase}),login:async()=>{logins++;phase='challenge'},enroll:async()=>{phase='enrollment'},verify:async()=>{if(delay)await delay;phase='ready'},cancel:async()=>{phase='challenge'},signOut:async()=>{outs++;phase='signed-out'},getVerifiedSession:async()=>({access_token:'synthetic-mfa-token-long-enough',expires_at:60,user:{id:actor}})};
 const broker=B.create({key:'sb_publishable_synthetic_test_123',mfaAuth:provider,allowWrites:!readOnly,now:clock,transport:async(url,o)=>{calls.push({url,o});let v={};if(url.endsWith('/user'))v={id:serverActor};if(url.endsWith('admin_mfa_state'))v=serverProof;if(url.endsWith('salkim_snapshot'))v=view;if(url.endsWith('salkim_submit'))v=p;return {ok:true,status:200,json:async()=>structuredClone(v)}}});
 return {broker,calls,provider,counts:()=>({logins,outs}),ready:async()=>{await broker.login('test@example.invalid','fake');return broker.mfa.verify('synthetic-factor','123456')}};
}
test('one provided login, no identity/network panels before MFA, verified session adopted via server',async()=>{const x=setup(),b=x.broker;a.equal(await b.login('test@example.invalid','fake'),null);a.equal(b.identity(),null);await a.rejects(b.rpc('eoh_stage_shared_snapshot'));await a.rejects(b.salkimSnapshot());a.equal(x.calls.length,0);a.equal(await b.mfa.verify('synthetic-factor','123456'),actor);a.equal(b.identity(),actor);a.equal(x.counts().logins,1);a.ok(x.calls.every(c=>!c.url.includes('/token?')));a.equal(await b.salkimSnapshot().then(s=>s.actor),actor);a.equal(Object.hasOwn(b.mfa,'getVerifiedSession'),false)});
test('server denial, wrong session actor, forged confirmation fail closed',async()=>{for(const cfg of [{serverProof:{...proof,authorized:false}},{serverActor:lead},{serverProof:{contract:1,eligible:true,authorized:'true'}}]){const x=setup(cfg);await a.rejects(x.ready());a.equal(x.broker.identity(),null);await a.rejects(x.broker.salkimSnapshot());a.equal(x.counts().outs,1)}});
test('logout during verification cannot activate a stale session',async()=>{let finish;const wait=new Promise(r=>finish=r),x=setup({delay:wait});await x.broker.login('test@example.invalid','fake');const v=x.broker.mfa.verify('id','123456');await x.broker.logout();finish();await a.rejects(v);a.equal(x.broker.identity(),null);a.equal(x.calls.length,0)});
test('MFA session expiration and sign-out revoke broker',async()=>{let clock=0;const x=setup({clock:()=>clock});await x.ready();clock=60000;a.equal(x.broker.identity(),null);await a.rejects(x.broker.salkimSnapshot());a.ok(x.counts().outs>0);const y=setup();await y.ready();await y.broker.logout();a.equal(y.broker.identity(),null)});
test('legacy direct lead grant and reassignment blocked in protected mode, scope set retained',async()=>{const x=setup();await x.ready();let n=x.calls.length;for(const op of ['lead.set','cluster.assign'])await a.rejects(x.broker.mutate('eoh_stage_delegation_change',{p_op:op}));await a.rejects(x.broker.mutate('eoh_stage_volunteers_change',{p_op:'cluster.create'}));a.equal(x.calls.length,n);await x.broker.mutate('eoh_stage_delegation_change',{p_op:'scope.set'});a.equal(x.calls.length,n+1)});
test('legacy broker cannot invoke new assignment endpoints',async()=>{const b=B.create({key:'sb_publishable_synthetic_test_123'});await a.rejects(b.salkimSnapshot());await a.rejects(b.salkimChange('submit',{}))});
test('strict role and scope projection; cross-department data and injected fields rejected',()=>{a.equal(C.safeSnapshot(department,actor).role,'department_admin');a.equal(C.safeSnapshot(review,sup).role,'super_admin');a.throws(()=>C.safeSnapshot({...department,candidates:[{actor:lead,department:'tv',label:'Wrong'}]},actor));a.throws(()=>C.safeSnapshot({...department,token:'x'},actor));a.throws(()=>C.safeSnapshot({...department,proposals:[{...p,department:'tv'}]},actor));a.throws(()=>C.safeSnapshot({...review,actor},sup))});
test('department submits scoped candidate only; cannot approve, super admin cannot propose',()=>{a.equal(C.request(department,'submit',input).p_lead,lead);a.throws(()=>C.request(department,'submit',{...input,department:'tv'}));a.throws(()=>C.request(department,'submit',{...input,lead:actor}));a.throws(()=>C.request(review,'submit',input));a.throws(()=>C.request({...department,proposals:[p]},'decide',{id,decision:'approved',reason:null}));a.equal(C.request(review,'decide',{id,decision:'approved',reason:null}).p_decision,'approved');a.throws(()=>C.request(review,'decide',{id,decision:'rejected',reason:null}));a.equal(C.request({...department,proposals:[p]},'decide',{id,decision:'withdrawn',reason:null}).p_decision,'withdrawn')});
test('submission receipt cannot fabricate approval or unrelated candidate; review binds original proposal',()=>{a.equal(C.receipt(department,'submit',input,p).state,'pending');a.throws(()=>C.receipt(department,'submit',input,{...p,department:'tv'}));const v={id,decision:'approved',reason:null},out={...p,state:'approved',reviewer:sup,reviewed_at:'2026-12-29T12:01:00Z'};a.equal(C.receipt(review,'decide',v,out).state,'approved');a.throws(()=>C.receipt(review,'decide',v,{...out,proposed_lead:actor}))});
test('existing parent bridge accepts only bound panel; scoped proposal RPC, logout revocation, no token methods',async()=>{const x=setup();await x.ready();const sec=A.create(x.broker,null,null,{salkim:C,allowWrites:true}),bridge=P.create({identity:x.broker.identity,read:sec.read,write:sec.write,logout:x.broker.logout,salkimApprovalRequired:true});const frame={location:{pathname:'/admin-v3/assignments/shared.html',origin:'https://test.invalid'}},fake={location:frame.location};
 const s=await sec.read('salkim');bridge.bind({section:'salkim',caller:frame,path:frame.location.pathname,origin:frame.location.origin,snapshot:s});a.throws(()=>bridge.connect('salkim',fake));const api=bridge.connect('salkim',frame);a.equal((await api.snapshot()).role,'department_admin');a.equal((await api.change('submit',input)).state,'pending');a.equal(x.calls.at(-1).url.endsWith('salkim_submit'),true);a.equal(Object.hasOwn(api,'mfa'),false);await api.logout();await a.rejects(api.snapshot())});
test('read-only mode disallows assignments; locale keys and Arabic available',async()=>{const x=setup({readOnly:true});await x.ready();await a.rejects(x.broker.salkimChange('submit',{}));a.equal(Object.keys(L).length,9);for(const lang of Object.values(L))a.deepEqual(Object.keys(lang),Object.keys(L.tr));a.notEqual(L.ar.title,L.tr.title)});

test('local clear cannot resume an old ready MFA provider session',async()=>{const x=setup();await x.ready();x.broker.clear();await a.rejects(x.broker.mfa.verify('id','123456'));a.equal(x.broker.identity(),null)});

const centralInput={kind:'department_admin',department:'media',target:actor,active:true,expected:0,request:id,reason:'Synthetic appointment'};
const event={request_id:id,actor:sup,kind:'department_admin',department:'media',target:actor,expected:0,requested_active:true,reason:'Synthetic appointment',before_state:{active:false,version:0},after_state:{active:true,version:1},at:'2026-12-29T12:00:00Z'};
test('central catalog covers all 38 functions, central-only is not assignable, strict projection',()=>{
 a.equal(catalog.length,24);a.equal(new Set(catalog.flatMap(x=>x.areas)).size,38);
 a.equal(C.safeSnapshot(review,sup).central.catalog.length,24);
 a.throws(()=>C.safeSnapshot({...review,central:{...central,catalog:catalog.map(x=>x.code==='central_admin'?{...x,assignable:true}:x)}},sup));
 a.throws(()=>C.safeSnapshot({...department,central},actor));a.throws(()=>C.safeSnapshot({...review,central:{...central,accounts:[{...central.accounts[0],email:'private@example.invalid'}]}},sup));
});
test('super admin central grant requires exact scope, independent eligible account, reason and current version',()=>{
 a.equal(C.request(review,'central',centralInput).p_kind,'department_admin');
 for(const input of [{...centralInput,department:'central_admin'},{...centralInput,target:sup},{...centralInput,reason:''},{...centralInput,expected:1},{...centralInput,kind:'financial_reviewer'}])a.throws(()=>C.request(review,'central',input));
 a.throws(()=>C.request(department,'central',centralInput));
 const already={...review,central:{...central,assignments:[{kind:'department_admin',actor,department:'radio',active:true,version:1}]}};
 a.throws(()=>C.request(already,'central',centralInput));
 const revoked={...centralInput,department:'radio',active:false,expected:1};a.equal(C.request(already,'central',revoked).p_active,false);
});
test('central receipt binds audit ID, actor, target, version and reason',()=>{
 a.equal(C.receipt(review,'central',centralInput,event).after_state.version,1);
 for(const result of [{...event,actor:actor},{...event,target:lead},{...event,reason:'changed'},{...event,after_state:{active:true,version:2}}])a.throws(()=>C.receipt(review,'central',centralInput,result));
});
test('central candidate and cluster suspend/resume validations are separate; cannot orphan an active leader',()=>{
 const approved={...p,state:'approved',reviewer:sup,reviewed_at:'2026-12-29T12:01:00Z'};
 const cl={id:cluster,department:'radio',title:'Radio team',leader:lead,version:1,approved_proposal:id,active:true};
 const roster={...review,proposals:[approved],clusters:[cl],central:{...central,assignments:[{kind:'candidate',department:'radio',actor:lead,active:true,version:1}]}};
 const revoke={...centralInput,kind:'candidate',department:'radio',target:lead,active:false,expected:1};a.throws(()=>C.request(roster,'central',revoke));
 const susp={...centralInput,kind:'cluster_status',department:'radio',target:cluster,active:false,expected:1};a.equal(C.request(roster,'central',susp).p_active,false);
 const paused={...roster,clusters:[{...cl,active:false,version:2}]};a.equal(C.request(paused,'central',{...susp,active:true,expected:2}).p_active,true);
 a.throws(()=>C.request({...paused,central:{...paused.central,assignments:[{...paused.central.assignments[0],active:false}]}},'central',{...susp,active:true,expected:2}));
 const replacement={...department,clusters:[{...cl,leader:sup,active:false,version:2}]};a.equal(C.request(replacement,'submit',{...input,operation:'replace',version:2}).p_op,'replace');
});
test('central actions use the same broker parent RPC, not a second sign-in or arbitrary API',async()=>{
 const x=setup();await x.ready();await x.broker.salkimChange('central',{p_request:id});a.equal(x.calls.at(-1).url.endsWith('/eoh_stage_central_appointment_change'),true);await a.rejects(x.broker.salkimChange('unknown',{}));a.equal(x.counts().logins,1);
 const calls=[],fake={identity:()=>sup,onClear:()=>()=>{},salkimSnapshot:async()=>review,salkimChange:async(op,data)=>{calls.push({op,data});return event}};
 const sec=A.create(fake,null,null,{salkim:C,allowWrites:true});a.equal((await sec.write('salkim','central',centralInput)).after_state.active,true);a.deepEqual(calls,[{op:'central',data:C.request(review,'central',centralInput)}]);
});
test('central cross-panel navigation only from fresh independently authorized super-admin in bound iframe',async()=>{
 let current=review,opened=[];const f={location:{pathname:'/admin-v3/assignments/shared.html',origin:'https://test.invalid'}},bridge=P.create({identity:()=>sup,read:async()=>current,logout:async()=>{},onNavigate:async id=>opened.push(id)});
 bridge.bind({section:'salkim',caller:f,path:f.location.pathname,origin:f.location.origin,snapshot:review});const api=bridge.connect('salkim',f);
 await a.rejects(api.assignmentPanel('https://test.invalid'));await api.assignmentPanel('delegation');a.deepEqual(opened,['delegation']);current={...review,role:'none'};await a.rejects(api.assignmentPanel('module_delegation'));bridge.revoke();await a.rejects(api.assignmentPanel('section_admin'));
});
test('central interface has nine complete locales and a protected Admin V3 entry',()=>{
 const U=require('../../admin-v3/assignments/central-ui'),fs=require('node:fs'),path=require('node:path');a.equal(Object.keys(U.dictionaries).length,9);for(const lang of Object.values(U.dictionaries))a.deepEqual(Object.keys(lang),Object.keys(U.dictionaries.tr));a.notEqual(U.words('ar').title,U.words('tr').title);
 const html=fs.readFileSync(path.join(__dirname,'../../admin-v3/central.html'),'utf8');a.ok(html.includes('admin-v3-isolated.html'));a.ok(!html.includes('supabase-config.js'));
});
