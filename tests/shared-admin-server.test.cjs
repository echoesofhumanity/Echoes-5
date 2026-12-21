const {test}=require('node:test'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto'),api=require('../content-workspace/shared/server-client');
const A='f3600000-0000-4000-8000-000000000001',B='f3600000-0000-4000-8000-000000000002',F='f3600000-0000-4000-8000-000000000003',R='f3600000-0000-4000-8000-000000000004',R2='f3600000-0000-4000-8000-000000000005';
const base={actor:A,role:'editor',scopes:['P16'],categories:[],media:[],items:[],profile:null,requests:[],roles:[],events:[]};
const png=Uint8Array.from([137,80,78,71,13,10,26,10]),file=new Blob([png],{type:'image/png'});
function setup({snapshot=base,mutate,upload=false}={}){let state=structuredClone(snapshot),calls=[],reserve=null;const fake=async(url,init)=>{calls.push({url,init});let data;try{data=JSON.parse(init.body)}catch{};let result;
if(url.includes('grant_type=password'))result={access_token:'token'.repeat(12),expires_in:3600};
else if(url.endsWith('/auth/v1/user'))result={id:A};
else if(url.endsWith('shared_snapshot'))result=state;
else if(url.endsWith('shared_read'))result=[];
else if(url.endsWith('shared_change')){
 if(data.p_op==='media.reserve'){const d=data.p_data;reserve={id:F,owner:A,path:A+'/'+F+'.png',channel:d.channel,purpose:d.purpose,title:d.title,mime:d.mime,bytes:d.bytes,sha256:d.sha256,state:'reserved',version:1};state={...state,media:[reserve]};result={id:F,version:1,state:'reserved',path:reserve.path}}
 else if(data.p_op==='media.confirm'){result={id:F,version:2,state:'confirmed'};state={...state,media:[{...reserve,state:'confirmed',version:2}]}}
 else result={id:data.p_id||F,version:1,state:'draft'};
}
else if(url.includes('/storage/v1/object/')){assert.ok(upload);assert.equal(init.headers['x-upsert'],'false');assert.equal(init.headers['Content-Type'],'image/png');assert.equal(url,'https://ymxpbkviadypsvahrqwt.supabase.co/storage/v1/object/eoh-stage-shared-synthetic/'+A+'/'+F+'.png');result={Key:reserve.path}}
else if(url.includes('/logout'))result={};else throw Error('unexpected');
if(mutate)result=mutate(url,result);
return new Response(JSON.stringify(result),{status:200,headers:{'content-type':'application/json'}})};
const c=api.create({enabled:true,publishableKey:'sb_publishable_FAKE0123456789',fetch:fake,crypto:webcrypto});return {c,calls}}
test('source configuration disabled by default',()=>assert.throws(()=>api.create(),/disabled/));
test('no snapshot/change without authorized session',async()=>{const {c,calls}=setup();await assert.rejects(c.snapshot(),/session_required/);await assert.rejects(c.change('content.submit',F,1,R,{}),/invalid_request/);assert.equal(calls.length,0)});
test('login verifies auth identity and snapshot, logout clears memory',async()=>{const {c,calls}=setup();assert.deepEqual(await c.login('synthetic@example.invalid','test'),base);assert.equal(c.who().id,A);assert.equal(calls[0].init.headers.Authorization,undefined);assert.ok(calls[1].init.headers.Authorization.startsWith('Bearer '));assert.ok(calls.every(x=>x.init.credentials==='omit'&&x.init.redirect==='error'));await c.logout();assert.equal(c.who(),null)});
test('wrong snapshot identity clears session',async()=>{const {c}=setup({snapshot:{...base,actor:B}});await assert.rejects(c.login('x','x'),/invalid_response/);assert.equal(c.who(),null)});
test('foreign media and out-of-scope records rejected',()=>{assert.throws(()=>api.safeSnapshot({...base,media:[{id:F,owner:B}]},A));assert.throws(()=>api.safeSnapshot({...base,categories:[{id:F,channel:'P07',language:'en',label:'x',active:true,version:1}]},A))});
test('protected and handoff public reader denied without network',async()=>{const {c,calls}=setup();await assert.rejects(c.read('P17','en'),/channel/);await assert.rejects(c.read('P07','en'),/channel/);assert.equal(calls.length,0);assert.deepEqual(await c.read('P16','en'),[]);assert.equal(calls[0].init.headers.Authorization,undefined)});
test('exact op payload, stale request IDs are explicit, no URL injection',async()=>{const {c,calls}=setup();await c.login('x','x');const n=calls.length;await assert.rejects(c.change('content.submit',F,1,R,{path:'https://elsewhere'}),/invalid_request/);await assert.rejects(c.change('content.submit',F,1,'invalid',{}),/invalid_request/);assert.equal(calls.length,n);await c.change('content.submit',F,1,R,{});assert.deepEqual(JSON.parse(calls.at(-1).init.body),{p_op:'content.submit',p_id:F,p_expected:1,p_request:R,p_data:{}})});
test('file signature and limits checked locally',async()=>{const {c}=setup();await assert.rejects(c.fileInfo(new Blob(['abcd'],{type:'image/png'}),'content'));await assert.rejects(c.fileInfo(new Blob([new Uint8Array(262145)],{type:'image/png'}),'avatar'));const info=await c.fileInfo(file,'avatar');assert.equal(info.bytes,8);assert.match(info.sha256,/^[a-f0-9]{64}$/)});
test('upload reserves owner path, posts without overwrite, confirms declared metadata; no GET or signed URL',async()=>{const {c,calls}=setup({upload:true});await c.login('x','x');const result=await c.upload(file,'Synthetic','P16','content',true,R,R2);assert.equal(result.state,'confirmed');assert.equal(calls.filter(x=>x.url.includes('/storage/v1/')).length,1);assert.ok(!calls.some(x=>x.url.includes('/sign')));assert.equal(calls.at(-1).url.split('/').at(-1),'eoh_stage_shared_change')});
test('tampered reservation path rejected before object request',async()=>{const {c,calls}=setup({upload:true,mutate:(u,r)=>u.endsWith('shared_change')&&r.path?{...r,path:B+'/'+F+'.png'}:r});await c.login('x','x');await assert.rejects(c.upload(file,'Synthetic','P16','content',true,R,R2),/invalid_response/);assert.ok(!calls.some(x=>x.url.includes('/storage/v1/')))});
