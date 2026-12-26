/* Parent-only adapter; existing synthetic commerce and creator clients, one authenticated session. */
(function(root){'use strict';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const deny=()=>Object.assign(Error('business_access_denied'),{definite:true,confirmedRejected:true});
function create(broker,commerceFactory,creatorFactory){
 const operational=root.EchoesOperational?.create(broker),editorial=root.EchoesEditorialCommon?.create(broker);
 const session={identity:broker.identity,request:broker.businessRequest},commerce=commerceFactory.create({sharedSession:session}),creator=creatorFactory.create({sharedSession:session});
 const corpMethods={home:['membership','homeCards','changeHomeCard','setHomeCardCover'],about:['membership','aboutSnapshots','changeAbout'],institutional:['institutionalMembership','institutionalSnapshots','institutionalHistory','changeInstitutional']};
 const corpClients=Object.fromEntries(Object.keys(corpMethods).map(section=>[section,creatorFactory.create({sharedSession:{identity:broker.identity,request:(path,options)=>broker.editorialRequest(section,path,options)},homeCardsEnabled:section==='home',aboutEnabled:section==='about',institutionalEnabled:section==='institutional'})]));
 async function corporateMember(section){const check=guard(),m=await corpClients[section].membership(section);check();if(!m||typeof m.active!=='boolean'||typeof m.can_submit!=='boolean'||(!m.active&&!m.can_submit))throw deny();return m}
 function guard(){const actor=broker.identity();if(!actor)throw deny();return ()=>{if(broker.identity()!==actor)throw deny();return actor}}
 async function member(){const check=guard(),m=await creator.membership();check();if(!m||typeof m.active!=='boolean'||typeof m.can_submit!=='boolean'||(!m.active&&!m.can_submit))throw deny();return m}
 function creatorRole(m){return m.can_submit?'creator':'editor'}
 async function rows(m){const actor=guard(),r=await creator.list();if(!Array.isArray(r)||r.length>50||r.some(x=>!uuid(x.id)||!uuid(x.creator_id)||x.synthetic_only!==true||!Number.isInteger(x.version)||x.version<1||typeof x.title!=='string'||typeof x.body!=='string'||!['submitted','in_review','revision_requested','approved','rejected','published','archived'].includes(x.status)))throw deny();const me=actor();return creatorRole(m)==='creator'?r.filter(x=>x.creator_id===me):r.filter(x=>x.creator_id!==me)}
 const producer=()=>{if(!root.EchoesProducerCatalog)throw deny();return root.EchoesProducerCatalog};
 async function producerState(){const check=guard(),s=await broker.rpc('eoh_stage_producer_snapshot');return producer().safeSnapshot(s,check())}
 const civic=()=>{if(!root.EchoesCivicContract)throw deny();return root.EchoesCivicContract};
 const civicChannel=s=>/^civic_P3[1-5]$/.test(s)?s.slice(-3):null;
 async function civicState(c){const check=guard(),raw=await broker.rpc('eoh_stage_civic_snapshot');return civic().snapshot(raw,check(),c)}
 async function open(section){const check=guard();if(root.EchoesEditorialCommon?.sections.includes(section)){const value=await editorial.open(section);check();return value}if(root.EchoesOperational?.sections.includes(section)){const value=await operational.open(section);check();return value}if(civicChannel(section)){const data=await civicState(civicChannel(section));return {actor:check(),role:'Bölüm yetkisi doğrulandı',data}}if(section==='producer_catalog'){const data=await producerState();return {actor:check(),role:data.author?'Üretici':'Bağımsız inceleyici',data}}if(Object.hasOwn(corpMethods,section)){const m=await corporateMember(section);return {actor:check(),role:m.can_submit?'İçerik yazarı':'Bağımsız onaycı',membership:m}}if(section==='commerce'){const state=await commerce.snapshot();await commerce.library();return {actor:check(),role:state.can_review?'Bağımsız inceleyici':'Alıcı',state}}
 if(section==='creator'){const m=await member();return {actor:check(),role:creatorRole(m)==='creator'?'Üretici':'Editör',membership:m}}throw deny()}
 async function invoke(section,method,args,grant){
 const check=guard();if(root.EchoesEditorialCommon?.sections.includes(section)){const value=await editorial.invoke(section,method,args);check();return value}if(root.EchoesOperational?.sections.includes(section)){const value=await operational.invoke(section,method,args,grant);check();return value}
 if(civicChannel(section)){
  const c=civicChannel(section),v=civic(),state=await civicState(c);check();
  if(method==='snapshot'&&args.length===0)return state;
  if(method==='change'&&args.length===3){const [op,req,d]=args,payload=v.request(state,c,op,req,d);const result=await broker.mutate('eoh_stage_civic_change',payload);check();return v.receipt(result,op,d)}
  if(method==='read'&&args.length===2&&args[0]===c&&['P31','P35'].includes(c)){const result=await broker.civicPublicRead({p_channel:c,p_language:args[1]});check();return v.publicRead(result,c,args[1])}
  throw deny()
 }
 if(section==='producer_catalog'){
  const v=producer(),state=await producerState();check();
  if(method==='snapshot'&&args.length===0)return state;
  if((method==='detail'&&args.length===1)||(method==='history'&&args.length===2)){const row=state.records.find(x=>x.id===args[0]);if(!row)throw deny();const value=await broker.rpc('eoh_stage_producer_'+method,method==='detail'?{p_id:row.id}:{p_id:row.id,p_version:args[1]});check();return method==='detail'?v.safeDetail(value,row):v.safeHistory(value,row,args[1])}
  if(method==='change'&&args.length===5){const [op,id,version,req,values]=args,row=state.records.find(x=>x.id===id);
   if(op==='create'){if(!state.author)throw deny()}else if(!row){if(op!=='return'||!state.review.length)throw deny()}else if(['save','submit','revise','archive'].includes(op)?!row.own:row.own||!state.review.includes(row.section))throw deny();
   let payload;try{payload=v.request(...args);if(op==='save')v.data(row.section,values.data)}catch(e){e.definite=true;e.confirmedRejected=true;throw e}
   const result=await broker.mutate('eoh_stage_producer_change',payload);check();return v.receipt(result,id,version)
  }
  throw deny();
 }
 if(Object.hasOwn(corpMethods,section)){
  if(!corpMethods[section].includes(method))throw deny();
  const m=await corporateMember(section);check();
  if(method==='membership'){if(args.length!==1||args[0]!==section)throw deny();return m}
  if(method==='institutionalMembership'){if(args.length!==0)throw deny();return m}
  const result=await corpClients[section][method](...args);check();return result
 }
 if(section==='commerce'){
  let result;
  if(method==='snapshot'&&args.length===0)result=await commerce.snapshot();
  else if(method==='library'&&args.length===0)result=await commerce.library();
  else if(method==='storefront'&&args.length===1){const pid=args[0],v=producer();if(!v.uuid(pid)||!(await commerce.snapshot()).products.some(p=>p.product_id===pid))throw deny();result=v.storefront(await broker.rpc('eoh_stage_producer_storefront',{p_product:pid}),pid)}
  else if(method==='mutate'&&args.length===2)result=await commerce.mutate(...args);
  else if(method==='download'&&args.length===1){const item=args[0];const actual=(await commerce.library()).find(x=>x.line_id===item?.line_id);if(!actual||actual.download_enabled!==true)throw deny();result=await commerce.download(actual)}
  else throw deny();check();return result
 }
 if(section!=='creator')throw deny();
 const m=await member(),role=creatorRole(m),me=check();
 if(method==='membership'&&args.length===0)return {...m,role};
 if(method==='list'&&args.length===0)return rows(m);
 if(method==='validateFile'&&args.length===1&&role==='creator')return creator.validateFile(args[0]);
 if(method==='mutate'&&args.length===6){
  const [kind,action,id,version,requestId,data]=args;
  if(kind==='save'&&action==='submit'&&role==='creator'){if(data?.synthetic_confirmation!=='SYNTHETIC ONLY')throw deny()}
  else{const row=(await rows(m)).find(x=>x.id===id);if(!row)throw deny();
   if(role==='editor'&&(!['review','publish'].includes(kind)||row.creator_id===me)||role==='creator'&&(kind!=='save'||action!=='revise'||row.creator_id!==me))throw deny()}
  const result=await creator.mutate(kind,action,id,version,requestId,data);check();if(!result||!Number.isInteger(result.version)||result.version<1||typeof result.status!=='string')throw deny();return result
 }
 if(method==='files'&&args.length===1){if(!(await rows(m)).some(x=>x.id===args[0]))throw deny();const result=await creator.files(args[0]);check();return result}
 if(method==='downloadFile'&&args.length===1){const asked=args[0];if(!(await rows(m)).some(x=>x.id===asked?.submission_id))throw deny();const intent=(await creator.files(asked.submission_id)).find(x=>x.id===asked.id);if(!intent)throw deny();const result=await creator.downloadFile(intent);check();return result}
 if(role==='creator'&&method==='reserveFile'&&args.length===3){const [asked,file,request]=args,row=(await rows(m)).find(x=>x.id===asked?.id&&x.creator_id===me);if(!row||!['submitted','revision_requested'].includes(row.status))throw deny();const result=await creator.reserveFile(row,file,request);check();return result}
 if(role==='creator'&&method==='uploadAndConfirm'&&args.length===4){const [asked,intent,file,request]=args,row=(await rows(m)).find(x=>x.id===asked?.id&&x.creator_id===me);if(!row||!['submitted','revision_requested'].includes(row.status))throw deny();const actual=(await creator.files(row.id)).find(x=>x.id===intent?.id&&x.creator_id===me);if(!actual)throw deny();const result=await creator.uploadAndConfirm(row,actual,file,request);check();return result}
 throw deny()
 }
 return Object.freeze({open,invoke})
}
const api=Object.freeze({create});if(typeof module==='object')module.exports=api;else root.EchoesSharedBusiness=api;
})(globalThis);
