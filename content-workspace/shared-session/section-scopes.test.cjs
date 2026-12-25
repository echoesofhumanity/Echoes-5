const test=require('node:test'),assert=require('node:assert/strict'),S=require('../section_admin/client'),B=require('./broker'),A=require('./sections'),P=require('./panel-bridge');
const actor='11111111-1111-4111-8111-111111111111',target='22222222-2222-4222-8222-222222222222',request='33333333-3333-4333-8333-333333333333',id='44444444-4444-4444-8444-444444444444';
const legacy={section:'legacy',role:'legacy',revision:0},market={section:'market',role:'manager'},product={id,title:'Synthetic digital',channel:'academy',published:true,version:0};
const admin={actor,role:'delegation_admin',candidates:[{id:target,label:'Test',commerce:legacy,editor:legacy}]},catalog={actor,role:'manager',section:'market',products:[product],lines:[]};
test('admin exact candidate and department/role validation',()=>{
 assert.deepEqual(S.admin.safeSnapshot(admin,actor),admin);assert.throws(()=>S.admin.safeSnapshot({...admin,candidates:[{...admin.candidates[0],id:actor}]},actor));
 assert.throws(()=>S.admin.changeRequest('commerce',target,request,legacy,{section:'market',role:'reviewer'}));assert.throws(()=>S.admin.changeRequest('editor',target,request,legacy,market));
 assert.equal(S.admin.changeRequest('commerce',target,request,legacy,market).p_target,target);
 assert.throws(()=>S.admin.receipt({...market,revision:2},'commerce',legacy,market));
});
test('manager snapshot rejects mixed catalogs and secret fields',()=>{
 assert.deepEqual(S.manager.safeSnapshot(catalog,actor),catalog);assert.throws(()=>S.manager.safeSnapshot({...catalog,products:[{...product,channel:'collection'}]},actor));assert.throws(()=>S.manager.safeSnapshot({...catalog,products:[{...product,seller_id:target}]},actor));
 assert.throws(()=>S.manager.receipt({id,version:1,published:true},id,0,false));
});
test('adapter validates and checks session on writes',async()=>{
 const calls=[];const broker={identity:()=>actor,onClear:()=>()=>{},rpc:async n=>n.endsWith('admin_snapshot')?admin:catalog,mutate:async(n,p)=>{calls.push(n);return n.includes('admin')?{...market,revision:1}:{id,version:1,published:false}}};
 const a=A.create(broker,null,null,{allowWrites:true,sectionScopes:S});assert.equal((await a.read('section_admin')).role,'delegation_admin');assert.equal((await a.read('section_catalog')).section,'market');await assert.rejects(a.write('section_admin','commerce',actor,request,legacy,market));
 assert.equal((await a.write('section_admin','commerce',target,request,legacy,market)).revision,1);assert.equal((await a.write('section_catalog',id,request,0,false)).published,false);assert.equal(calls.length,2);
});
test('broker enables exact scoped RPCs only; producer membership cannot probe other sections',async()=>{
 const calls=[];const b=B.create({key:'sb_publishable_test_only_123',allowWrites:true,transport:async(u,o)=>{calls.push(u);return {ok:true,status:200,json:async()=>u.includes('/token?')?{access_token:'synthetic-token-test-123456789',expires_in:60}:u.endsWith('/user')?{id:actor}:{}}}});await b.login('x','x');
 await b.rpc('eoh_stage_section_catalog_snapshot');await b.mutate('eoh_stage_section_admin_change',{});await assert.rejects(b.rpc('eoh_stage_section_private_state'));
 await assert.rejects(b.businessRequest('/rest/v1/rpc/eoh_stage_section_editor_membership',{method:'POST',body:'{"p_section":"home"}'}));await b.businessRequest('/rest/v1/rpc/eoh_stage_section_editor_membership',{method:'POST',body:'{"p_section":"creator"}'});assert.equal(calls.length,5);
});
test('only bound frame can invoke section panel and switching revokes',async()=>{
 const frame={location:{pathname:'/section_admin/shared.html'}},p=P.create({identity:()=>actor,read:async()=>admin,write:async()=>({}),logout:async()=>{}});p.bind({section:'section_admin',caller:frame,path:frame.location.pathname,snapshot:admin});const api=p.connect('section_admin',frame);assert.equal((await api.snapshot()).role,'delegation_admin');assert.throws(()=>p.connect('section_catalog',frame));p.revoke();await assert.rejects(api.snapshot());
});
