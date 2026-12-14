import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler} from '../supabase/functions/eoh-stage-commerce-download/handler.mjs';
const url='https://ymxpbkviadypsvahrqwt.supabase.co',line='23646a07-4f2a-4ae9-a2b1-30e994dd6b9f';
const item={line_id:line,object_path:'fixtures/academy.txt',sha256:'66b7263cfdab51718f69a94fab7b4f4f971b313febb3033b96e4ce2270b1aa9f',size_bytes:51,download_enabled:true};
const content='ECHOES SYNTHETIC COMMERCE ACADEMY\nNo real content.\n';
const request=(body={line_id:line},auth=true)=>new Request(url,{method:'POST',headers:{apikey:'synthetic-publishable',...(auth?{Authorization:'Bearer synthetic.jwt.only'}:{})},body:JSON.stringify(body)});
function setup(libraries=[item],storage=content){let checks=0;const calls=[];const handler=createHandler({url,serviceKey:'synthetic-server-secret',fetch:async(u,o)=>{calls.push({u,o});if(u.endsWith('/user'))return Response.json({id:'synthetic-user'});if(u.includes('/rpc/')){const items=typeof libraries==='function'?libraries(++checks):libraries;return Response.json({mode:'synthetic_only',items});}return new Response(storage);}});return{handler,calls};}
test('private bytes require identity and current ownership; caller cannot supply paths',async()=>{
 const {handler,calls}=setup();assert.equal((await handler(request({},false))).status,401);assert.equal((await handler(request({line_id:line,path:'../other'}))).status,400);assert.equal(calls.length,0);
 const denied=setup([]);assert.equal((await denied.handler(request())).status,403);assert.equal(denied.calls.some(c=>c.u.includes('/storage/')),false);
});
test('each POST rechecks entitlement despite a previously successful download',async()=>{
 let active=true;const {handler,calls}=setup(()=>active?[item]:[]);const first=await handler(request());assert.equal(first.status,200);assert.equal(await first.text(),content);assert.match(first.headers.get('cache-control'),/no-store/);active=false;assert.equal((await handler(request())).status,403);
 assert.equal(calls.filter(c=>c.u.includes('/storage/')).length,1);assert.ok(calls.filter(c=>c.u.includes('/rpc/')).every(c=>c.o.headers.Authorization==='Bearer synthetic.jwt.only'));assert.ok(calls.filter(c=>!c.u.includes('/storage/')).every(c=>c.o.headers.apikey!=='synthetic-server-secret'));
});
test('refund during fetch and corrupt/oversize bytes never release a file',async()=>{
 assert.equal((await setup(n=>n===1?[item]:[]).handler(request())).status,403);
 assert.equal((await setup([item],content.replace('ACADEMY','ACADEMZ')).handler(request())).status,502);
 assert.equal((await setup([item],content+'extra').handler(request())).status,502);
});
test('production origins and invalid Auth sessions fail closed',async()=>{
 const production=createHandler({url:'https://production.invalid',serviceKey:'synthetic',fetch:()=>{throw Error('must not fetch');}});assert.equal((await production(request())).status,503);
 const invalid=createHandler({url,serviceKey:'synthetic',fetch:async()=>new Response(null,{status:401})});assert.equal((await invalid(request())).status,401);
});
