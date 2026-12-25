const test=require('node:test'), a=require('node:assert/strict');
const {create}=require('./broker'), Sections=require('./sections'), Academy=require('../academy/client'), Broadcast=require('../broadcast/client');
const actor='11111111-1111-4111-8111-111111111111', other='22222222-2222-4222-8222-222222222222';
const token='synthetic-fake-token-with-sufficient-length';
const academy=(role='admin',id=actor)=>({actor:id,role,instructors:[],content_pool:[],programs:[],links:[],enrollments:[],assignments:[],submissions:[],sessions:[],certificates:[]});
const broadcast=(id=actor)=>({actor:id,channels:['P16','P17','P19'],synthetic:true,live_enabled:false,pool:[],entries:[],plans:[]});
function setup(){
 let status=200, who=actor, time=0, loginCount=0, ac=academy(), bc=broadcast(), block, calls=[];
 const b=create({key:'sb_publishable_fake_test_1234',now:()=>time,transport:async(url,o)=>{
  calls.push({url,o}); let data={};let code=status;
  if(url.includes('/token?')) {loginCount++;data={access_token:token,expires_in:60};}
  else if(url.endsWith('/user'))data={id:who};
  else if(url.endsWith('_academy_snapshot'))data=ac;
  else if(url.endsWith('_broadcast_snapshot')){ if(block)await block; data=bc; }
  else if(url.includes('/logout'))code=204;
  return {ok:code>=200&&code<300,status:code,json:async()=>data};
 }});
 return {b,s:Sections.create(b,Academy,Broadcast),calls,login:()=>b.login('test@example.invalid','fake-password'),get count(){return loginCount},setStatus:v=>status=v,setActor:v=>who=v,setTime:v=>time=v,setAcademy:v=>ac=v,setBroadcast:v=>bc=v,block:v=>block=v};
}
test('anonymous cannot access and invalid section cannot send request',async()=>{const x=setup();await a.rejects(x.s.read('academy'));a.equal(x.calls.length,0);await x.login();await a.rejects(x.s.read('market'));a.equal(x.calls.length,2);});
test('one login, actual validators, Academy → broadcast → Academy',async()=>{const x=setup();await x.login();a.equal((await x.s.read('academy')).role,'admin');a.deepEqual((await x.s.read('broadcast')).channels,['P16','P17','P19']);await x.s.read('academy');a.equal(x.count,1);a.ok(x.calls.slice(1).every(c=>c.o.headers.Authorization==='Bearer '+token));});
test('403 keeps session, allows return to Academy',async()=>{const x=setup();x.setAcademy(academy('instructor'));await x.login();x.setStatus(403);await a.rejects(x.s.read('broadcast'));a.equal(x.b.identity(),actor);x.setStatus(200);a.equal((await x.s.read('academy')).role,'instructor');a.equal(x.count,1);});
test('401 clears session',async()=>{const x=setup();await x.login();x.setStatus(401);await a.rejects(x.s.read('academy'));a.equal(x.b.identity(),null);});
test('foreign identity in snapshot rejected',async()=>{const x=setup();await x.login();x.setAcademy(academy('admin',other));await a.rejects(x.s.read('academy'));x.setBroadcast(broadcast(other));await a.rejects(x.s.read('broadcast'));});
test('non-synthetic or live-enabled broadcast rejected',async()=>{const x=setup();await x.login();x.setBroadcast({...broadcast(),synthetic:false});await a.rejects(x.s.read('broadcast'));x.setBroadcast({...broadcast(),live_enabled:true});await a.rejects(x.s.read('broadcast'));});
test('logout rejects stale in-flight response and blocks subsequent requests',async()=>{const x=setup();await x.login();let resolve;x.block(new Promise(r=>resolve=r));const pending=x.s.read('broadcast');await x.b.logout();resolve();await a.rejects(pending);const n=x.calls.length;await a.rejects(x.s.read('academy'));a.equal(x.calls.length,n);});
test('expiry clears session before next request',async()=>{const x=setup();await x.login();x.setTime(60000);const n=x.calls.length;await a.rejects(x.s.read('academy'));a.equal(x.calls.length,n);a.equal(x.b.identity(),null);});
test('wrong origin, invalid key and write operation rejected',async()=>{a.throws(()=>create({origin:'https://example.invalid',key:'sb_publishable_fake_test_1234'}));a.throws(()=>create({key:'not-publishable'}));const x=setup();await x.login();const n=x.calls.length;await a.rejects(x.b.rpc('eoh_stage_broadcast_change'));a.equal(x.calls.length,n);});
