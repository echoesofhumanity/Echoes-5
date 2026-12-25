const test=require('node:test'),assert=require('node:assert/strict');
const brokerMod=require('./broker'),sectionsMod=require('./sections'),bridgeMod=require('./panel-bridge'),cms=require('../shared/server-client');
const {webcrypto}=require('node:crypto');if(!globalThis.crypto)globalThis.crypto=webcrypto;
const actor='11111111-1111-4111-8111-111111111111',target='22222222-2222-4222-8222-222222222222',req='33333333-3333-4333-8333-333333333333',req2='44444444-4444-4444-8444-444444444444';
function fixture(role='publisher'){
 let snapshot={actor,role,scopes:['P16'],categories:[],media:[],items:[],profile:null,requests:[],roles:[],events:[]},calls=[];
 const b=brokerMod.create({key:'sb_publishable_test_only_123',allowWrites:true,transport:async(url,options)=>{
  calls.push({url,options});let value={};
  if(url.includes('/token?'))value={access_token:'synthetic-token-not-real-123456',expires_in:60};
  else if(url.endsWith('/user'))value={id:actor};
  else if(url.endsWith('_snapshot'))value=structuredClone(snapshot);
  else if(url.endsWith('_read'))value=[];
  else if(url.endsWith('_change')){const d=JSON.parse(options.body);
   if(d.p_op==='media.reserve'){const m={id:target,owner:actor,path:actor+'/'+target+'.txt',version:1,state:'reserved',...d.p_data};snapshot.media=[m];value={id:target,version:1,state:'reserved',path:m.path}}
   else if(d.p_op==='media.confirm'){snapshot.media[0].state='confirmed';snapshot.media[0].version=2;value={id:target,version:2,state:'confirmed'}}
   else value={id:target,version:1,state:'active'};
  }
  return {ok:true,status:200,json:async()=>value}
 }});
 const s=sectionsMod.create(b,null,null,{allowWrites:true,cms});return {b,s,calls,snapshot}
}
test('publisher uses one login, authorized category, no role escalation/draft creation/cross-scope access',async()=>{
 const {b,s,calls}=fixture();await b.login('test@example.invalid','fake');assert.equal((await s.read('shared')).role,'publisher');
 assert.equal((await s.write('shared','category.create',null,null,req,{channel:'P16',language:'tr',label:'Synthetic'})).id,target);
 const writes=()=>calls.filter(x=>x.url.endsWith('_change')).length;assert.equal(writes(),1);
 await assert.rejects(s.write('shared','role.decide',target,1,req,{accept:true,note:''}));
 await assert.rejects(s.write('shared','content.create',null,null,req,{channel:'P16',category:target,language:'tr',title:'test',body:'test',assets:[],rights:true}));
 await assert.rejects(s.write('shared','category.create',null,null,req,{channel:'P19',language:'tr',label:'Synthetic'}));
 await assert.rejects(s.publicRead('P19','tr'));assert.deepEqual(await s.publicRead('P16','tr'),[]);
 assert.equal(writes(),1);assert.equal(calls.filter(x=>x.url.includes('/token?')).length,1);
});
test('editor uploads only to validated reservation with digest and no overwrite',async()=>{
 const {b,s,calls}=fixture('editor');await b.login('test@example.invalid','fake');
 const f=new Blob(['SYNTHETIC TEST CONTENT'],{type:'text/plain'});
 await assert.rejects(s.upload(f,'test','P19','content',true,req,req2));
 await assert.rejects(s.upload(f,'test','P16','content',false,req,req2));
 const r=await s.upload(f,'test','P16','content',true,req,req2);assert.equal(r.state,'confirmed');
 const call=calls.find(x=>x.url.includes('/storage/v1/object/'));assert.equal(call.url,'https://ymxpbkviadypsvahrqwt.supabase.co/storage/v1/object/eoh-stage-shared-synthetic/'+actor+'/'+target+'.txt');
 assert.equal(call.options.headers['x-upsert'],'false');assert.equal(call.options.headers['Content-Type'],'text/plain');assert.equal(call.options.body.size,f.size);
 assert.equal(calls.filter(x=>x.url.includes('/storage/')).length,1);
});
test('publisher cannot reserve content file; non-authorized invalid receipt and identity-admin blocked',async()=>{
 const a=fixture();await a.b.login('x','x');await assert.rejects(a.s.upload(new Blob(['test'],{type:'text/plain'}),'test','P16','content',true,req,req2));
 assert.equal(a.calls.filter(x=>x.url.endsWith('_change')).length,0);
 const x=fixture('identity_admin');await x.b.login('x','x');await assert.rejects(x.s.read('shared'));
 assert.throws(()=>cms.changeReceipt({id:target,version:1,state:'reserved',path:'wrong'},actor,'media.reserve',null,{mime:'text/plain'}));
});
test('embedded CMS grant is frame-bound and revoked on switch; other frames cannot upload or read',async()=>{
 const caller={location:{pathname:'/shared/shared.html'}};
 const br=bridgeMod.create({identity:()=>actor,read:async()=>({actor}),write:async()=>({id:target}),publicRead:async()=>[],upload:async()=>({id:target}),logout:async()=>{}});
 br.bind({section:'shared',caller,path:'/shared/shared.html',snapshot:{actor}});
 assert.throws(()=>br.connect('shared',{location:caller.location}));const api=br.connect('shared',caller);
 assert.equal((await api.snapshot()).actor,actor);assert.deepEqual(await api.read('P16','tr'),[]);assert.equal((await api.upload()).id,target);assert.equal(Object.hasOwn(api,'token'),false);
 br.revoke();await assert.rejects(api.upload());await assert.rejects(api.read('P16','tr'));
});
