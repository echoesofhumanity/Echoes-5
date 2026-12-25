const test=require('node:test'),a=require('node:assert/strict');
const Broker=require('./broker'),Sections=require('./sections'),Bridge=require('./panel-bridge'),Academy=require('../academy/client'),Broadcast=require('../broadcast/client');
const actor='11111111-1111-4111-8111-111111111111',item='22222222-2222-4222-8222-222222222222',teacher='33333333-3333-4333-8333-333333333333',req='44444444-4444-4444-8444-444444444444';
const data={catalog:item,catalog_version:1,instructor:teacher,weeks:8,capacity:12,prerequisites:'synthetic',start_date:'2027-01-01'};
const plan={channel:'P19',expected:0,slots:[],rotation:[]};
const academy={actor,role:'admin',instructors:[],content_pool:[],programs:[],links:[],enrollments:[],assignments:[],submissions:[],sessions:[],certificates:[]};
const broadcast={actor,channels:['P16','P17','P19'],synthetic:true,live_enabled:false,pool:[],entries:[],plans:[]};
function setup({allowWrites=true}={}){
 let override=null,code=200,gate=null,clock=0;const calls=[];
 const b=Broker.create({key:'sb_publishable_fake_test_1234',allowWrites,now:()=>clock,transport:async(url,o)=>{calls.push({url,o});let value={},status=200;
 if(url.includes('/token?'))value={access_token:'fake-session-token-with-sufficient-length',expires_in:60};
 else if(url.endsWith('/user'))value={id:actor};
 else if(url.endsWith('_academy_snapshot'))value=academy;
 else if(url.endsWith('_broadcast_snapshot'))value=broadcast;
 else if(url.endsWith('_academy_change')){status=code;value=override??{id:item,version:1,state:'draft'}}
 else if(url.endsWith('_broadcast_change')){status=code;value=override??{channel:'P19',id:null,version:1,synthetic:true,live_enabled:false}}
 else if(url.includes('/logout'))status=204;
 if(gate&&url.endsWith('_change'))await gate;
 return {status,ok:status>=200&&status<300,json:async()=>structuredClone(value)} }});
 const s=Sections.create(b,Academy,Broadcast,{allowWrites});
 const frame={location:{pathname:'/academy/shared.html'}},radio={location:{pathname:'/broadcast/shared.html'}},busy=[];
 const bridge=Bridge.create({identity:b.identity,read:s.read,write:allowWrites?s.write:undefined,logout:b.logout,onBusy:v=>busy.push(v)});
 const bind=type=>bridge.bind(type==='academy'?{section:type,caller:frame,path:frame.location.pathname,snapshot:academy}:{section:type,channel:'P19',caller:radio,path:radio.location.pathname,snapshot:broadcast});
 return {b,s,bridge,frame,radio,busy,calls,bind,sign:()=>b.login('test@example.invalid','fake'),setCode:v=>code=v,setReceipt:v=>override=v,setGate:v=>gate=v,setClock:v=>clock=v};
}
test('writes disabled by default and raw read interface cannot write',async()=>{let x=setup({allowWrites:false});await x.sign();await a.rejects(x.s.write('academy','program.create',null,null,req,data));await a.rejects(x.b.mutate('eoh_stage_academy_change',{}));a.equal(x.calls.length,2);x=setup();await x.sign();await a.rejects(x.b.rpc('eoh_stage_academy_change'));await a.rejects(x.b.mutate('unknown',{}));a.equal(x.calls.length,2)});
test('same verified session sends exact Academy request with receipt validation',async()=>{const x=setup();await x.sign();x.bind('academy');const y=x.bridge.connect('academy',x.frame);a.equal(y.writable,true);await y.snapshot();a.deepEqual(await y.change('program.create',null,null,req,data),{id:item,version:1,state:'draft'});const call=x.calls.at(-1);a.ok(call.url.endsWith('_academy_change'));a.deepEqual(JSON.parse(call.o.body),{p_op:'program.create',p_id:null,p_expected:null,p_request:req,p_data:data});a.ok(call.o.headers.Authorization.startsWith('Bearer '));a.equal(x.calls.filter(c=>c.url.includes('/token?')).length,1);a.deepEqual(x.busy,[true,false])});
test('invalid Academy fields, unexpected op, wrong expected version never reach DB',async()=>{const x=setup();await x.sign();for(const args of [['program.create',null,null,req,{...data,extra:true}],['unknown',null,null,req,{}],['program.open',item,0,req,{}]])await a.rejects(x.s.write('academy',...args));a.equal(x.calls.length,2)});
test('Radio cannot send a TV request; valid Radio plan passes exact data without live control',async()=>{const x=setup();await x.sign();x.bind('broadcast');const y=x.bridge.connect('broadcast',x.radio);await a.rejects(y.change('plan.save',req,{...plan,channel:'P17'}));a.equal(x.calls.length,2);const out=await y.change('plan.save',req,plan);a.equal(out.live_enabled,false);a.deepEqual(JSON.parse(x.calls.at(-1).o.body),{p_op:'plan.save',p_request:req,p_data:plan})});
test('receipt with wrong entity, wrong channel or live flag rejected',async()=>{const x=setup();await x.sign();x.setReceipt({id:teacher,version:1,state:'open'});await a.rejects(x.s.write('academy','program.open',item,1,req,{}));x.setReceipt({channel:'P17',id:null,version:1,synthetic:true,live_enabled:false});await a.rejects(x.s.write('broadcast','plan.save',req,plan));x.setReceipt({channel:'P19',id:null,version:1,synthetic:true,live_enabled:true});await a.rejects(x.s.write('broadcast','plan.save',req,plan))});
test('403 retains session and definite error, 401 closes session; 429 uncertain',async()=>{const x=setup();await x.sign();x.setCode(403);await a.rejects(x.s.write('broadcast','plan.save',req,plan),e=>e.definite===true);a.equal(x.b.identity(),actor);x.setCode(429);await a.rejects(x.s.write('broadcast','plan.save',req,plan),e=>e.definite===false);x.setCode(401);await a.rejects(x.s.write('broadcast','plan.save',req,plan));a.equal(x.b.identity(),null)});
test('pending mutation prevents panel swap and duplicate; logout revokes late response',async()=>{const x=setup();await x.sign();x.bind('broadcast');const y=x.bridge.connect('broadcast',x.radio);let release;x.setGate(new Promise(r=>release=r));const p=y.change('plan.save',req,plan);a.equal(x.bridge.busy(),true);await a.rejects(y.change('plan.save',req,plan));a.throws(()=>x.bind('academy'));await y.logout();release();await a.rejects(p);a.equal(x.bridge.busy(),false);a.equal(y.who(),null)});
test('expiry rejects before transmission',async()=>{const x=setup();await x.sign();x.setClock(60000);await a.rejects(x.s.write('broadcast','plan.save',req,plan));a.equal(x.calls.length,2)});
test('network requests retain no-store, omit cookies and bounded timeout',async()=>{const x=setup();await x.sign();await x.s.write('broadcast','plan.save',req,plan);a.ok(x.calls.every(c=>c.o.cache==='no-store'&&c.o.credentials==='omit'&&c.o.signal instanceof AbortSignal))});
