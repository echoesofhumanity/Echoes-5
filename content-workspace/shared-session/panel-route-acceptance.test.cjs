const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),Bridge=require('./panel-bridge');
const actor='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',origin='https://isolated.example',producer='/content-workspace/producer_catalog/shared.html';
const snapshot={actor,role:'Independent reviewer',data:{author:false,review:['collection'],records:[]}};
function fixture(){let session=actor;const calls=[];const bridge=Bridge.create({identity:()=>session,business:{invoke:async(section,method,args)=>{calls.push({section,method,args});return snapshot.data}},logout:async()=>{session=null},read:async()=>({actor})});return {bridge,calls,end:()=>{session=other}}}
function frame(p,o=origin){return {location:{pathname:p,origin:o}}}
test('bound producer panel connects after exact static-host .html rewrite and direct path',async()=>{
 for(const pathname of [producer,producer.slice(0,-5)]){
  const {bridge,calls}=fixture(),caller=frame(pathname);
  bridge.bind({section:'producer_catalog',caller,path:producer,origin,snapshot});
  const api=bridge.connectBound(caller);assert.deepEqual(await api.snapshot(),snapshot.data);assert.equal(api.identity().id,actor);
  assert.deepEqual(calls,[{section:'producer_catalog',method:'snapshot',args:[]}]);assert.equal(api.token,undefined);assert.equal(api.storefront,undefined);
 }
});
test('a canonical alias cannot cross section, frame, origin or path boundaries',()=>{
 const {bridge}=fixture(),caller=frame(producer.slice(0,-5));bridge.bind({section:'producer_catalog',caller,path:producer,origin,snapshot});
 assert.throws(()=>bridge.connect('commerce',caller));assert.throws(()=>bridge.connectBound(frame(caller.location.pathname)));
 for(const bad of ['/content-workspace/other/shared','/content-workspace/producer_catalog/shared-other','/content-workspace/producer_catalog/shared/extra',producer+'-copy']){
  caller.location.pathname=bad;assert.throws(()=>bridge.connectBound(caller));
 }
 caller.location.pathname=producer;caller.location.origin='https://other.example';assert.throws(()=>bridge.connectBound(caller));
});
test('bound API is revoked on navigation, identity change and explicit panel revocation',async()=>{
 const {bridge,end}=fixture(),caller=frame(producer.slice(0,-5));bridge.bind({section:'producer_catalog',caller,path:producer,origin,snapshot});
 const api=bridge.connectBound(caller);caller.location.pathname='/other';await assert.rejects(api.snapshot());caller.location.pathname=producer;end();await assert.rejects(api.snapshot());bridge.revoke();assert.throws(()=>bridge.connectBound(caller));
});
test('home index aliases and the real embedded client preserve the host-selected grant',()=>{
 const source=fs.readFileSync(path.join(__dirname,'panel-client.js'),'utf8');
 for(const pathname of ['/content-workspace/index.html','/content-workspace/index','/content-workspace/']){
  const {bridge}=fixture(),caller=frame(pathname);bridge.bind({section:'home',caller,path:'/content-workspace/index.html',origin,snapshot:{actor}});
  assert.equal(bridge.connectBound(caller).identity().id,actor);
  const api={identity:()=>({id:actor})};const child={};let received;
  child.parent={EchoesSharedPanel:{connectBound:x=>{received=x;return api},connect:()=>{throw Error('legacy called')}}};
  vm.runInNewContext(source,{window:child,location:{pathname}});assert.equal(child.EchoesEmbeddedSession,api);assert.equal(received,child);
 }
 const standalone={};standalone.parent=standalone;vm.runInNewContext(source,{window:standalone,location:{pathname:producer}});assert.equal(standalone.EchoesEmbeddedSession,null);
});
