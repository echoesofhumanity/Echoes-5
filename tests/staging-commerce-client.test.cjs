const test=require('node:test'),assert=require('node:assert/strict');require('../staging-commerce/client.js');
const key='sb_publishable_synthetic_test_key_only',uid='e1e10000-0000-4000-8000-000000000001',oid='e1e10000-0000-4000-8000-000000000002',rid='e1e10000-0000-4000-8000-000000000003';
const json=(data,status=200)=>({ok:status>=200&&status<300,status,json:async()=>data});
const snapshot={mode:'synthetic_only',balance_ec:100000,products:[],orders:[],ledger:[],review_queue:[]};
function setup(handler){const calls=[];const client=EchoesStagingCommerce.create({publishableKey:key,fetch:async(url,opts)=>{calls.push({url,opts});if(url.includes('/token?'))return json({access_token:'synthetic-only',expires_in:60});if(url.endsWith('/user'))return json({id:uid});if(url.endsWith('/eoh_stage_commerce_snapshot'))return json(snapshot);return handler(url,opts);}});return {client,calls};}
test('commerce client refuses secret keys and unauthenticated network operations',async()=>{assert.throws(()=>EchoesStagingCommerce.create({publishableKey:'sb_secret_disallowed'}));const {client,calls}=setup(()=>json({}));await assert.rejects(client.snapshot(),/oturumu/);assert.equal(calls.length,0);});
test('verified staging session preserves exact RPC retry identity with no authority fields or demo fallback',async()=>{
 const {client,calls}=setup(()=>json({mode:'synthetic_only',order_id:oid,version:1,status:'reserved'}));await client.login('synthetic@example.invalid','synthetic-only');const op={action:'reserve',orderId:null,expected:0,requestId:rid,data:{country:'TR',cart:[{variant_id:oid,quantity:1}]}};
 await client.mutate('checkout',op);await client.mutate('checkout',op);const writes=calls.filter(c=>c.url.endsWith('/eoh_stage_commerce_checkout'));assert.equal(writes.length,2);assert.equal(writes[0].opts.body,writes[1].opts.body);assert.deepEqual(Object.keys(JSON.parse(writes[0].opts.body)).sort(),['p_action','p_data','p_expected','p_order','p_request']);
 assert.ok(calls.every(c=>c.url.startsWith('https://ymxpbkviadypsvahrqwt.supabase.co/')));assert.ok(calls.every(c=>c.opts.credentials==='omit'&&c.opts.redirect==='error'));await assert.rejects(client.mutate('checkout',{...op,action:'delete'}),/Geçersiz/);
});
test('HTTP failure or malformed mutation response cannot be reported as success',async()=>{
 let fail=true;const {client}=setup(()=>fail?json({},403):json({status:'paid',balance_ec:100000}));await client.login('synthetic@example.invalid','synthetic-only');const op={action:'pay',orderId:oid,expected:1,requestId:rid};await assert.rejects(client.mutate('checkout',op),e=>e.confirmedRejected===true&&e.status===403);fail=false;await assert.rejects(client.mutate('checkout',op),/henüz doğrulanamadı/);
});
test('private commerce download verifies exact bytes and cannot fetch unrelated objects',async()=>{
 const blob=new Blob(['synthetic-only'],{type:'text/plain'}),sha=Buffer.from(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())).toString('hex');
 const {client,calls}=setup(()=>({ok:true,status:200,blob:async()=>blob}));await client.login('synthetic@example.invalid','synthetic-only');const item={line_id:oid,object_path:'fixtures/academy.txt',download_enabled:true,sha256:sha,size_bytes:blob.size};assert.equal((await client.download(item)).size,blob.size);
 await assert.rejects(client.download({...item,sha256:'0'.repeat(64)}),/özeti/);await assert.rejects(client.download({...item,object_path:'../private/real.txt'}),/Geçersiz/);
 const downloads=calls.filter(c=>c.url.includes('/functions/'));assert.equal(downloads.length,2);assert.ok(downloads.every(c=>c.opts.method==='POST'&&JSON.parse(c.opts.body).line_id===oid));assert.equal(calls.filter(c=>c.url.includes('/storage/')).length,0);
});
test('logout prevents a delayed login response from restoring the staging commerce session',async()=>{
 let release;const gate=new Promise(r=>release=r);let calls=0;const client=EchoesStagingCommerce.create({publishableKey:key,fetch:async()=>{calls++;return gate;}});
 const login=client.login('synthetic@example.invalid','synthetic-only'),rejected=assert.rejects(login,/Oturum değişti/);await client.logout();release(json({access_token:'obsolete',expires_in:60}));await rejected;await assert.rejects(client.snapshot(),/oturumu/);assert.equal(calls,1);
});
