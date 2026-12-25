const test=require('node:test'),assert=require('node:assert/strict'),{create}=require('./broker'),B=require('./business'),Bridge=require('./panel-bridge');
require('../../staging-commerce/client');require('../../staging-creator/client');
const actor='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333',request='44444444-4444-4444-8444-444444444444';
function fixture({commerce=true,creator=true,producer=false}={}){
 const calls=[],state={mode:'synthetic_only',balance_ec:0,can_review:true,products:[],orders:[],ledger:[],review_queue:[]},member={active:creator&&!producer,can_submit:producer};
 const row={id,creator_id:producer?actor:other,title:'Synthetic',summary:'',body:'Synthetic only',language:'tr',status:'submitted',version:1,content_id:null,synthetic_only:true};
 const b=create({key:'sb_publishable_test_only_123',allowWrites:true,transport:async(url,opts)=>{calls.push({url,opts});let data={},status=200;
 if(url.includes('/token?'))data={access_token:'synthetic-token-test-123456789',expires_in:60};
 else if(url.endsWith('/user'))data={id:actor};
 else if(url.endsWith('commerce_snapshot')){if(!commerce)status=403;else data=state}
 else if(url.endsWith('commerce_library'))data={mode:'synthetic_only',items:[]};
 else if(url.endsWith('commerce_checkout'))data={mode:'synthetic_only',order_id:id,version:1,status:'reserved'};
 else if(url.includes('creator_editors?'))data=creator||producer?[member]:[];
 else if(url.includes('creator_submissions?'))data=[row];
 else if(url.endsWith('creator_review'))data={id,status:'in_review',version:2};
 else if(url.endsWith('creator_save'))data={id,status:'submitted',version:1};
 else if(url.includes('creator_files?'))data=[];
 return {ok:status===200,status,json:async()=>structuredClone(data)}
 }});
 return {b,calls,state,row,api:B.create(b,globalThis.EchoesStagingCommerce,globalThis.EchoesStagingCreator)}
}
test('one sign-in: existing commerce state and creator editorial membership, no second auth or token exposed',async()=>{
 const {b,api,calls}=fixture();await b.login('x','x');assert.equal((await api.open('commerce')).role,'Bağımsız inceleyici');assert.equal((await api.open('creator')).role,'Editör');assert.equal((await api.invoke('creator','list',[]))[0].id,id);
 assert.equal((await api.invoke('commerce','mutate',['checkout',{action:'reserve',orderId:null,expected:0,requestId:request,data:{country:'TR',cart:[{variant_id:id,quantity:1}]}}])).status,'reserved');
 assert.equal((await api.invoke('creator','mutate',['review','in_review',id,1,request,{}])).status,'in_review');
 assert.equal(calls.filter(x=>x.url.includes('/token?')).length,1);assert.ok(calls.every(x=>x.opts.credentials==='omit'&&x.opts.cache==='no-store'));
 assert.ok(calls.some(x=>x.url.includes('synthetic_only=eq.true')&&x.url.includes('creator_editors?')));
 await assert.rejects(api.invoke('creator','mutate',['save','submit',id,null,request,{synthetic_confirmation:'SYNTHETIC ONLY'}]));
});
test('missing commerce membership rejects that panel only; creator remains signed in',async()=>{
 const {b,api}=fixture({commerce:false});await b.login('x','x');await assert.rejects(api.open('commerce'),e=>e.status===403);assert.equal(b.identity(),actor);assert.equal((await api.open('creator')).role,'Editör');
});
test('producer cannot review and editor cannot submit or read unrelated files; arbitrary path rejected',async()=>{
 const {b,api,calls}=fixture({producer:true});await b.login('x','x');assert.equal((await api.open('creator')).role,'Üretici');await assert.rejects(api.invoke('creator','mutate',['review','in_review',id,1,request,{}]));await assert.rejects(api.invoke('creator','files',[other]));
 assert.equal(calls.filter(x=>x.url.endsWith('creator_review')).length,0);await assert.rejects(b.businessRequest('/rest/v1/rpc/eoh_stage_unknown',{method:'POST',body:'{}'}));await assert.rejects(b.businessRequest('/auth/v1/user'));
});
test('panel-specific methods, wrong frame denied, switch/logout revokes grants',async()=>{
 const {b,api}=fixture();await b.login('x','x');const f={location:{pathname:'/staging-commerce/shared.html'}};
 const bridge=Bridge.create({identity:b.identity,business:api,logout:b.logout});bridge.bind({section:'commerce',caller:f,path:f.location.pathname,snapshot:await api.open('commerce')});
 const c=bridge.connect('commerce',f);assert.equal(typeof c.snapshot,'function');assert.equal(c.list,undefined);assert.equal(c.token,undefined);assert.throws(()=>bridge.connect('commerce',{}));
 assert.equal((await c.snapshot()).mode,'synthetic_only');bridge.revoke();await assert.rejects(c.snapshot());
});
test('same owned reservation path only; writer switches denied without request',async()=>{
 const {b,calls}=fixture();await b.login('x','x');let before=calls.length;
 await assert.rejects(b.businessRequest('/storage/v1/object/eoh-stage-creator-synthetic/'+other+'/'+id+'/'+request,{method:'POST',body:new Blob(['test'],{type:'text/plain'})}));assert.equal(calls.length,before);
 await b.businessRequest('/storage/v1/object/eoh-stage-creator-synthetic/'+actor+'/'+id+'/'+request,{method:'POST',body:new Blob(['test'],{type:'text/plain'})});assert.equal(calls.at(-1).opts.headers['x-upsert'],'false');
});
