const test=require('node:test'),assert=require('node:assert/strict');require('../staging-creator/client.js');
const key='sb_publishable_synthetic_test_key_only',uid='e1e10000-0000-4000-8000-000000000001',sid='e1e10000-0000-4000-8000-000000000010';
const json=(body,status=200)=>({ok:status>=200&&status<300,status,json:async()=>body});
test('staging creator refuses secrets and makes no request without authenticated identity',async()=>{assert.throws(()=>EchoesStagingCreator.create({publishableKey:'sb_secret_invalid'}));let calls=0;const c=EchoesStagingCreator.create({publishableKey:key,fetch:async()=>{calls++;return json([]);}});await assert.rejects(c.list(),/oturumu/);assert.equal(calls,0);});
test('verified login, RPC retries and private reads remain bound to staging with no browser storage',async()=>{let calls=[];const c=EchoesStagingCreator.create({publishableKey:key,fetch:async(url,opts)=>{calls.push({url,opts});if(url.includes('/token?'))return json({access_token:'synthetic-session-token',expires_in:60});if(url.endsWith('/user'))return json({id:uid});if(url.includes('/rpc/'))return json({id:sid,status:'submitted',version:1});if(url.endsWith('/logout'))return {ok:true,status:204};return json([]);}});await c.login('synthetic@example.invalid','not-a-real-password');await c.list();const rid='e1e10000-0000-4000-8000-000000000011';await c.mutate('save','submit',sid,null,rid,{synthetic_confirmation:'SYNTHETIC ONLY'});await c.mutate('save','submit',sid,null,rid,{synthetic_confirmation:'SYNTHETIC ONLY'});const writes=calls.filter(c=>c.url.includes('/rpc/'));assert.equal(writes[0].opts.body,writes[1].opts.body);assert.ok(calls.every(c=>c.url.startsWith('https://ymxpbkviadypsvahrqwt.supabase.co/')));assert.ok(calls.every(c=>c.opts.credentials==='omit'&&c.opts.redirect==='error'));assert.equal(calls[0].opts.headers.Authorization,undefined);assert.equal(calls[1].opts.headers.Authorization,'Bearer synthetic-session-token');await assert.rejects(c.mutate('save','delete',sid,1,rid,{}),/Geçersiz/);await c.logout();await assert.rejects(c.list(),/oturumu/);});
test('bad identity and failed HTTP cannot become a successful session or empty list',async()=>{const c=EchoesStagingCreator.create({publishableKey:key,fetch:async url=>url.includes('/token?')?json({access_token:'synthetic',expires_in:60}):json({id:'invalid'})});await assert.rejects(c.login('x','x'),/Kimlik/);await assert.rejects(c.list(),/oturumu/);});

const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
test('logout cancels a delayed sign-in before it can restore credentials',async()=>{
 const gate=deferred();let calls=0;
 const c=EchoesStagingCreator.create({publishableKey:key,fetch:async()=>{calls++;return gate.promise;}});
 const login=c.login('synthetic@example.invalid','synthetic-only');
 const rejected=assert.rejects(login,/oturumu değişti/);
 await c.logout();gate.resolve(json({access_token:'obsolete',expires_in:60}));await rejected;
 await assert.rejects(c.list(),/oturumu/);assert.equal(calls,1);
});
test('late unauthorized response from an old session cannot clear a newer login',async()=>{
 const gate=deferred();let logins=0;const reads=[];
 const c=EchoesStagingCreator.create({publishableKey:key,fetch:async(url,opts)=>{
  if(url.includes('/token?'))return json({access_token:'session-'+(++logins),expires_in:60});
  if(url.endsWith('/user'))return json({id:uid});
  reads.push(opts.headers.Authorization);return reads.length===1?gate.promise:json([]);
 }});
 await c.login('first@example.invalid','synthetic-only');const old=c.list();const rejected=assert.rejects(old,/oturumu değişti/);
 await c.login('second@example.invalid','synthetic-only');gate.resolve(json({},401));await rejected;
 assert.deepEqual(await c.list(),[]);assert.equal(reads.at(-1),'Bearer session-2');
});
test('logout discards a private response whose body finishes afterward',async()=>{
 const gate=deferred(),reading=deferred();
 const c=EchoesStagingCreator.create({publishableKey:key,fetch:async url=>{
  if(url.includes('/token?'))return json({access_token:'synthetic-session',expires_in:60});
  if(url.endsWith('/user'))return json({id:uid});
  if(url.endsWith('/logout'))return {ok:true,status:204};
  return {ok:true,status:200,json:async()=>{reading.resolve();return gate.promise;}};
 }});
 await c.login('synthetic@example.invalid','synthetic-only');const list=c.list();const rejected=assert.rejects(list,/oturumu değişti/);
 await reading.promise;await c.logout();gate.resolve([{id:sid,title:'private synthetic result'}]);await rejected;
});
test('an older identity verification cannot replace the newer account',async()=>{
 const gate=deferred(),verifying=deferred();let count=0;const other='e1e10000-0000-4000-8000-000000000002';let memberUrl;
 const c=EchoesStagingCreator.create({publishableKey:key,fetch:async(url,opts)=>{
  if(url.includes('/token?'))return json({access_token:'session-'+(++count),expires_in:60});
  if(url.endsWith('/user')){if(opts.headers.Authorization==='Bearer session-1'){verifying.resolve();return gate.promise;}return json({id:other});}
  memberUrl=url;return json([{active:true,can_submit:false}]);
 }});
 const first=c.login('first@example.invalid','synthetic-only');const rejected=assert.rejects(first,/oturumu değişti/);await verifying.promise;
 await c.login('second@example.invalid','synthetic-only');gate.resolve(json({id:uid}));await rejected;
 await c.membership();assert.ok(memberUrl.includes('user_id=eq.'+other));
});
