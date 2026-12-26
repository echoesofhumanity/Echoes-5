const test=require('node:test'),a=require('node:assert/strict'),Broker=require('./broker'),Bridge=require('./panel-bridge'),Editorial=require('./editorial');
require('../../staging-commerce/client');require('../../staging-creator/client');global.EchoesEditorialCommon=Editorial;const Business=require('./business');
const id=n=>String(n).padStart(8,'0')+'-1111-4111-8111-'+String(n).padStart(12,'0'),actor=id(1),other=id(2),req=id(8);
const meta={rights_basis:'creator-permission',credit:'TEST credit',consent:'anonymous-no-identifiers',evidence:'TEST evidence'};
const p21={...meta,title:'TEST social',caption:'TEST caption',tags:['#TEST'],cover:null,subtitle:null},p23={...meta,kind:'text',author:'TEST author'},p24={...meta,kind:'poem',author:'TEST author',format:'text',access:'paid',cover:null},p25={...meta,nominee:'TEST nominee',reason:'TEST reason'};
const channels=['P21','P23','P24','P25'];
function fixture(){
 const calls=[],pool=channels.map((channel,i)=>({id:id(10+i),channel,item_version:2,title:'TEST '+channel,language:'tr',assets:[]})),entries=pool.map((item,i)=>{
  const record={id:id(20+i),item:item.id,channel:item.channel,item_version:2,variant:i===0?'x':'portal',metadata:[p21,p23,p24,p25][i],reviewer:other,version:1};
  return {record,current:{...record,delivery_enabled:false,language:'tr',title:item.title,assets:[]}}
 });
 const state={actor,channels:[...channels],synthetic:true,delivery_enabled:false,pool,entries,slots:[],honours:[]};
 const rows={P23:[{id:id(11),version:2,title:'TEST story',language:'tr',body:'TEST text',kind:'text',author:'TEST author',credit:'TEST credit',format:null,access:null,period:null,nominee:null,synthetic:true,delivery_enabled:false}],P24:[{id:id(12),version:2,title:'TEST paid',language:'tr',body:null,kind:'poem',author:'TEST author',credit:'TEST credit',format:'text',access:'paid',period:null,nominee:null,synthetic:true,delivery_enabled:false}],P25:[]};
 const b=Broker.create({key:'sb_publishable_test_only_123',allowWrites:true,transport:async(url,o)=>{
  calls.push({url,o});let result,status=200;if(url.includes('/token?'))result={access_token:'synthetic-token-test-123456789',expires_in:120};
  else if(url.endsWith('/user'))result={id:actor};
  else if(url.endsWith('_snapshot'))result=state;
  else if(url.endsWith('_read'))result=rows[JSON.parse(o.body).p_channel];
  else if(url.endsWith('_handoff'))result={synthetic:true,delivery_enabled:false,platform:'x',language:'tr',title:p21.title,caption:p21.caption,tags:p21.tags,credit:p21.credit,assets:[],cover_prepared:false,subtitle_prepared:false};
  else if(url.endsWith('_change')){
   const {p_op,p_data:d}=JSON.parse(o.body);let target,version;
   if(p_op==='entry.save'){const x=state.entries.find(e=>e.record.item===d.item);target=x.record.id;version=d.expected+1;x.record={...x.record,metadata:d.metadata,version};x.current={...x.current,...x.record}}
   if(p_op==='slot.create'){target=id(40);version=1;state.slots=[{id:target,entry:d.entry,entry_version:d.entry_version,platform:'x',starts_at:d.starts_at,state:'planned',version,eligible:true}]}
   if(p_op==='slot.cancel'){target=d.id;version=d.expected+1;Object.assign(state.slots[0],{state:'cancelled',version,eligible:false})}
   if(p_op==='honour.select'){target=d.period;version=d.expected+1;state.honours=[{period:target,entry:d.entry,entry_version:d.entry_version,state:'selected',version,eligible:true}]}
   if(p_op==='honour.withdraw'){target=d.period;version=d.expected+1;Object.assign(state.honours[0],{state:'withdrawn',version,eligible:false})}
   result={channel:d.channel,target,version,synthetic:true,delivery_enabled:false};
  }else{status=403;result={}}
  return {ok:status<400,status,json:async()=>structuredClone(result)}
 }});
 const business=Business.create(b,global.EchoesStagingCommerce,global.EchoesStagingCreator);
 const br=Bridge.create({identity:b.identity,business,logout:b.logout});const path='/content-workspace/editorial/shared.html',caller={location:{pathname:path,origin:'https://test.invalid'}};
 async function bind(area){const section='editorial_'+area;const snapshot=await business.open(section);br.bind({section,caller,path,origin:caller.location.origin,snapshot});return br.connectBound(caller)}
 return {state,rows,calls,b,br,bind,caller,writes:()=>calls.filter(c=>c.url.endsWith('_change'))};
}
async function init(){const f=fixture();await f.b.login('test@example.invalid','TEST');return f}
test('editorial P21 metadata capture, safe handoff, all other channel records stripped',async()=>{const f=await init(),p=await f.bind('P21'),s=await p.snapshot();a.deepEqual(s.channels,['P21']);a.equal(s.pool.length,1);a.equal(s.entries.length,1);a.equal(Object.hasOwn(s.entries[0].record,'reviewer'),false);a.equal(Object.hasOwn(p,'token'),false);a.equal((await p.handoff(id(20),1)).delivery_enabled,false);
 const result=await p.change('entry.save',req,{channel:'P21',item:id(10),item_version:2,variant:'x',expected:1,metadata:p21});a.equal(result.version,2);a.equal(f.writes().length,1);a.equal(f.calls.filter(x=>x.url.includes('/token?')).length,1)
});
test('P22 calendar creates and cancels one slot only, rejects metadata and handoff',async()=>{const f=await init(),p=await f.bind('P22'),start=new Date(Date.now()+86400000).toISOString().slice(0,19)+'Z';a.equal(p.channel,'P22');const d={channel:'P21',entry:id(20),entry_version:1,starts_at:start};a.equal((await p.change('slot.create',req,d)).version,1);await a.rejects(p.change('slot.create',id(9),d));a.equal((await p.change('slot.cancel',id(9),{channel:'P21',id:id(40),expected:1})).version,2);await a.rejects(p.handoff(id(20),1));await a.rejects(p.change('entry.save',id(7),{channel:'P21',item:id(10),item_version:2,variant:'x',expected:1,metadata:p21}));a.equal(f.writes().length,2)});
test('P23 reader anonymous, P24 paid body refuses leak, P25 before selection empty',async()=>{const f=await init();let p=await f.bind('P23');a.equal((await p.read('P23','tr'))[0].body,'TEST text');await a.rejects(p.read('P24','tr'));a.equal(Object.hasOwn(f.calls.find(c=>c.url.endsWith('_read')).o.headers,'Authorization'),false);p=await f.bind('P24');a.equal((await p.read('P24','tr'))[0].body,null);f.rows.P24[0].body='TEST full paid text';await a.rejects(p.read('P24','tr'));p=await f.bind('P25');a.deepEqual(await p.read('P25','tr'),[])});
test('P25 monthly selection and withdrawal; cross-area and stale nomination blocked',async()=>{const f=await init(),p=await f.bind('P25'),per=new Date().toISOString().slice(0,7),d={channel:'P25',period:per,entry:id(23),entry_version:1,expected:0};await a.rejects(p.change('honour.select',req,{...d,entry:id(20)}));a.equal((await p.change('honour.select',req,d)).version,1);await a.rejects(p.change('honour.select',id(9),d));a.equal((await p.change('honour.withdraw',id(9),{channel:'P25',period:per,expected:1})).version,2);a.equal(f.writes().length,2)});
test('invalid rights, foreign source, wrong role/scope, arbitrary RPC and live delivery denied',async()=>{const f=await init(),p=await f.bind('P21'),d={channel:'P21',item:id(10),item_version:2,variant:'x',expected:1,metadata:p21};for(const x of [{...d,item:id(12)},{...d,metadata:{...p21,consent:'unknown'}},{...d,item_version:1},{...d,metadata:{...p21,external_token:'fake'}}])await a.rejects(p.change('entry.save',req,x));await a.rejects(p.change('publish.live',req,d));await a.rejects(f.b.moduleRequest('editorial','/rest/v1/rpc/eoh_stage_editorial_publish',{method:'POST',data:{}}));f.state.channels=['P23','P24','P25'];f.state.pool=f.state.pool.filter(x=>x.channel!=='P21');f.state.entries=f.state.entries.filter(x=>x.record.channel!=='P21');await a.rejects(p.change('entry.save',req,d));a.equal(p.identity(),null);a.equal(f.writes().length,0)});
test('frame switch revokes old grant, malicious projection and stale source fail closed',async()=>{const f=await init(),p=await f.bind('P21');f.state.entries[0].current=null;await a.rejects(p.handoff(id(20),1));const q=await f.bind('P24');await a.rejects(p.snapshot());f.state.delivery_enabled=true;await a.rejects(q.snapshot());a.equal(q.identity(),null)});
