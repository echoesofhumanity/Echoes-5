const test=require('node:test'),assert=require('node:assert/strict'),{create}=require('./broker'),B=require('./business'),Bridge=require('./panel-bridge'),S=require('./sections'),cms=require('../shared/server-client');
require('../../staging-commerce/client');require('../../staging-creator/client');
const actor='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222',foreign='33333333-3333-4333-8333-333333333333',request='44444444-4444-4444-8444-444444444444',confirm='55555555-5555-4555-8555-555555555555';
test('corporate editors reuse one login and exact scoped projections; other sections and raw paths denied',async()=>{
 const calls=[],members={home:{active:true,can_submit:false},about:{active:true,can_submit:false},institutional:{active:true,can_submit:false}};
 const b=create({key:'sb_publishable_test_only_123',allowWrites:true,transport:async(url,o)=>{calls.push({url,o});let value=[];if(url.includes('/token?'))value={access_token:'synthetic-token-test-123456789',expires_in:60};else if(url.endsWith('/user'))value={id:actor};else if(url.endsWith('section_editor_membership'))value=members[JSON.parse(o.body).p_section];return {ok:true,status:200,json:async()=>value}}});
 const business=B.create(b,globalThis.EchoesStagingCommerce,globalThis.EchoesStagingCreator);await b.login('x','x');
 for(const section of ['home','about','institutional'])assert.equal((await business.open(section)).actor,actor);
 assert.deepEqual(await business.invoke('home','homeCards',[]),[]);assert.deepEqual(await business.invoke('about','aboutSnapshots',[]),[]);
 await assert.rejects(business.invoke('home','membership',['about']));await assert.rejects(business.invoke('home','changeAbout',[]));
 await b.editorialRequest('institutional','/rest/v1/eoh_stage_institutional_snapshots?select=id,owner_id,page,language,fields,status,version&page=eq.vision&language=eq.tr&order=updated_at.desc,id.asc&limit=50&offset=0');
 await b.editorialRequest('institutional','/rest/v1/eoh_stage_institutional_events?select=action,resulting_version,created_at,current_record&snapshot_id=eq.'+id+'&order=resulting_version.desc&limit=10&offset=0');
 const n=calls.length;await assert.rejects(b.editorialRequest('home','/rest/v1/eoh_stage_about_snapshots?select=*'));await assert.rejects(b.editorialRequest('home','/rest/v1/rpc/eoh_stage_section_editor_membership',{method:'POST',body:JSON.stringify({p_section:'about'})}));await assert.rejects(b.editorialRequest('home','/rest/v1/rpc/eoh_stage_about_change',{method:'POST',body:'{}'}));assert.equal(calls.length,n);
 members.home={active:false,can_submit:false};await assert.rejects(business.invoke('home','homeCards',[]));assert.equal(calls.filter(x=>x.url.includes('/token?')).length,1);
});
test('corporate panel capability is frame bound and cannot expose another panel or token',async()=>{
 const f={location:{pathname:'/content-workspace/about/editor.html'}},business={invoke:async(s,m)=>({s,m})};
 const b=Bridge.create({identity:()=>actor,business,logout:async()=>{}});b.bind({section:'about',caller:f,path:f.location.pathname,snapshot:{actor}});
 const a=b.connect('about',f);assert.equal(a.homeCards,undefined);assert.equal(a.token,undefined);assert.deepEqual(await a.aboutSnapshots(),{s:'about',m:'aboutSnapshots'});assert.throws(()=>b.connect('home',f));b.revoke();await assert.rejects(a.aboutSnapshots());
});
test('fixed channel hides other channel, profile and events; foreign target, category, asset, read, upload and resume denied',async()=>{
 const snapshot={actor,role:'editor',scopes:['P10','P16'],categories:[{id,channel:'P10'},{id:foreign,channel:'P16'}],media:[],items:[],profile:{alias:'private'},requests:[{}],roles:[],events:[{target:id},{target:foreign}]};
 const f={location:{pathname:'/content-workspace/shared/shared.html'}},calls=[];
 const b=Bridge.create({identity:()=>actor,read:async()=>snapshot,write:async(...a)=>{calls.push(a);return {}},publicRead:async()=>[],upload:async()=>{calls.push('upload')},resumeUpload:async()=>{calls.push('resume')},logout:async()=>{}});
 b.bind({section:'shared',channel:'P10',caller:f,path:f.location.pathname,snapshot});const a=b.connect('shared',f);
 const s=await a.snapshot();assert.deepEqual(s.scopes,['P10']);assert.equal(s.categories.length,1);assert.equal(s.profile,null);assert.equal(s.events.length,1);assert.equal(s.requests.length,0);
 await assert.rejects(a.change('category.archive',foreign,1,request,{}));await assert.rejects(a.change('profile.save',null,0,request,{}));await assert.rejects(a.change('content.create',null,null,request,{channel:'P10',category:foreign,assets:[]}));await assert.rejects(a.change('content.create',null,null,request,{channel:'P10',category:id,assets:[foreign]}));
 await assert.rejects(a.read('P16','tr'));await assert.rejects(a.upload(null,'x','P16','content'));await assert.rejects(a.upload(null,'x',null,'avatar'));await assert.rejects(a.resumeUpload(null,foreign,confirm));assert.equal(calls.length,0);
 await a.change('content.create',null,null,request,{channel:'P10',category:id,assets:[]});assert.equal(calls.length,1);snapshot.scopes=['P16'];await assert.rejects(a.snapshot());await assert.rejects(a.change('category.archive',id,1,request,{}));
});
test('lost transfer response resumes exactly same reservation, rejects different file, no second slot or overwrite',async()=>{
 const file=new Blob(['SYNTHETIC TEST CONTENT'],{type:'text/plain'}),snapshot={actor,role:'editor',scopes:['P10'],categories:[],media:[],items:[],profile:null,requests:[],roles:[],events:[]};let stored=false,calls=[],confirmFail=true;
 const b=create({key:'sb_publishable_test_only_123',allowWrites:true,transport:async(url,o)=>{calls.push({url,o});let value={},status=200;if(url.includes('/token?'))value={access_token:'synthetic-token-test-123456789',expires_in:60};else if(url.endsWith('/user'))value={id:actor};else if(url.endsWith('_snapshot'))value=snapshot;else if(url.includes('/storage/')){assert.equal(o.headers['x-upsert'],'false');if(stored)status=409;else{stored=true;throw Error('transport_lost')}}else if(url.endsWith('_change')){const q=JSON.parse(o.body);if(q.p_op==='media.reserve'){const m={id,owner:actor,path:actor+'/'+id+'.txt',version:1,state:'reserved',...q.p_data};snapshot.media=[m];value={id,version:1,state:'reserved',path:m.path}}else if(q.p_op==='media.confirm'){if(confirmFail){status=503;confirmFail=false}else{assert.ok(stored);snapshot.media[0].state='confirmed';snapshot.media[0].version=2;value={id,version:2,state:'confirmed'}}}}return {ok:status===200,status,json:async()=>structuredClone(value)}}});
 await b.login('x','x');const s=S.create(b,null,null,{allowWrites:true,cms});await assert.rejects(s.upload(file,'test','P10','content',true,request,confirm),e=>e.message==='upload_pending_retry_same_file');
 const n=calls.filter(c=>c.url.includes('/storage/')).length;await assert.rejects(s.resumeUpload(new Blob(['different file'],{type:'text/plain'}),id,confirm),e=>e.definite===true);assert.equal(calls.filter(c=>c.url.includes('/storage/')).length,n);
 assert.equal((await s.resumeUpload(file,id,confirm)).state,'confirmed');assert.equal((await s.resumeUpload(file,id,confirm)).state,'confirmed');assert.equal(calls.filter(c=>c.url.endsWith('_change')&&JSON.parse(c.o.body).p_op==='media.reserve').length,1);
});
