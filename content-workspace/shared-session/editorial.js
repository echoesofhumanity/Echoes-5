/* P21–P25: one active, bounded panel; server approval and publication remain authoritative. */
(function(root){'use strict';
const M=typeof module==='object'?require('../editorial/model'):root.EditorialModel;
const areas=['P21','P22','P23','P24','P25'],sections=areas.map(c=>'editorial_'+c);
const channel=a=>a==='P22'?'P21':a,langs=['en','tr','de','fr','es','pt','ru','zh','ar'];
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x),ver=x=>Number.isSafeInteger(x)&&x>0,zero=x=>Number.isSafeInteger(x)&&x>=0,str=(x,n)=>typeof x==='string'&&x.length<=n,exact=(o,ks)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k)),array=(a,n,f)=>Array.isArray(a)&&a.length<=n&&a.every(f),uniq=(a,key)=>new Set(a.map(key)).size===a.length;
const deny=(code='editorial_denied')=>Object.assign(Error(code),{code,definite:true,confirmedRejected:true}),need=(v,code)=>{if(!v)throw deny(code)},mime=x=>['image/png','image/jpeg','image/webp','text/plain','application/pdf','audio/mpeg','video/mp4','text/vtt'].includes(x),period=x=>typeof x==='string'&&/^20\d\d(?:-(?:0[1-9]|1[0-2]))?$/.test(x);
const safeAsset=a=>exact(a,['id','title','mime'])&&uuid(a.id)&&str(a.title,120)&&mime(a.mime);
const metadataKeys={P21:['title','caption','tags','cover','subtitle'],P23:['kind','author'],P24:['kind','author','format','access','cover'],P25:['nominee','reason']};
function metadata(c,v,d){
 return exact(d,['rights_basis','consent','credit','evidence',...metadataKeys[c]])&&M.rights.includes(d.rights_basis)&&M.consents.includes(d.consent)&&str(d.credit,200)&&str(d.evidence,300)&&
 (c==='P21'?M.platforms.includes(v)&&str(d.title,100)&&str(d.caption,1800)&&array(d.tags,10,t=>str(t,82))&&(d.cover===null||uuid(d.cover))&&(d.subtitle===null||uuid(d.subtitle)):
 v==='portal'&&(c==='P23'?M.kinds.P23.includes(d.kind)&&str(d.author,120):c==='P24'?M.kinds.P24.includes(d.kind)&&str(d.author,120)&&['text','pdf'].includes(d.format)&&['free','paid'].includes(d.access)&&(d.cover===null||uuid(d.cover)):str(d.nominee,120)&&str(d.reason,500)));
}
function snapshot(raw,me,a){
 const c=channel(a);need(exact(raw,['actor','channels','synthetic','delivery_enabled','pool','entries','slots','honours'])&&raw.actor===me&&raw.synthetic===true&&raw.delivery_enabled===false&&array(raw.channels,4,x=>M.channels.includes(x))&&raw.channels.includes(c),'module_revoked');
 need(array(raw.pool,60,x=>x&&raw.channels.includes(x.channel))&&array(raw.entries,360,x=>x&&x.record&&raw.channels.includes(x.record.channel))&&Array.isArray(raw.slots)&&Array.isArray(raw.honours),'module_revoked');
 const pool=raw.pool.filter(x=>x.channel===c),entries=raw.entries.filter(x=>x.record.channel===c);
 need(pool.every(x=>exact(x,['id','channel','item_version','title','language','assets'])&&uuid(x.id)&&ver(x.item_version)&&str(x.title,120)&&langs.includes(x.language)&&array(x.assets,6,safeAsset)&&uniq(x.assets,a=>a.id))&&uniq(pool,x=>x.id),'module_revoked');
 need(entries.every(x=>{
  const r=x.record,i=pool.find(p=>p.id===r.item);return exact(x,['record','current'])&&exact(r,['id','item','channel','item_version','variant','metadata','reviewer','version'])&&uuid(r.id)&&uuid(r.item)&&uuid(r.reviewer)&&ver(r.item_version)&&ver(r.version)&&metadata(c,r.variant,r.metadata)&&
   (x.current===null||x.current&&x.current.delivery_enabled===false&&x.current.id===r.id&&x.current.item===r.item&&x.current.channel===c&&x.current.version===r.version&&i?.item_version===r.item_version&&M.valid(i,r.variant,r.metadata));
 })&&uniq(entries,x=>x.record.id),'module_revoked');
 // Never expose the server's internal current-entry projection or reviewer ID to the frame.
 const safeEntries=entries.map(x=>{const {reviewer,...record}=x.record;return {record,current:x.current===null?null:true}});
 const slots=a==='P22'?raw.slots:[],honours=a==='P25'?raw.honours:[];
 need(array(slots,200,x=>exact(x,['id','entry','entry_version','platform','starts_at','state','version','eligible'])&&uuid(x.id)&&entries.some(e=>e.record.id===x.entry&&e.record.variant===x.platform)&&ver(x.entry_version)&&M.platforms.includes(x.platform)&&Number.isFinite(Date.parse(x.starts_at))&&['planned','cancelled'].includes(x.state)&&ver(x.version)&&typeof x.eligible==='boolean')&&uniq(slots,x=>x.id),'module_revoked');
 need(array(honours,100,x=>exact(x,['period','entry','entry_version','state','version','eligible'])&&period(x.period)&&entries.some(e=>e.record.id===x.entry)&&ver(x.entry_version)&&['selected','withdrawn'].includes(x.state)&&ver(x.version)&&typeof x.eligible==='boolean')&&uniq(honours,x=>x.period),'module_revoked');
 return {actor:me,channels:[c],synthetic:true,delivery_enabled:false,pool,entries:safeEntries,slots,honours};
}
function request(s,a,op,d,replay){
 const c=channel(a),entry=id=>s.entries.find(x=>x.record.id===id),current=(id,v)=>{const x=entry(id);return x&&x.current!==null&&(replay||x.record.version===v)},base=k=>exact(d,['channel',...k])&&d.channel===c;
 if(op==='entry.save'){
  need(a!=='P22'&&base(['item','item_version','variant','expected','metadata'])&&uuid(d.item)&&ver(d.item_version)&&zero(d.expected));
  const i=s.pool.find(x=>x.id===d.item),e=s.entries.find(x=>x.record.item===d.item&&x.record.variant===d.variant);
  need(i&&(replay||i.item_version===d.item_version&&(e?.record.version||0)===d.expected)&&M.valid(i,d.variant,d.metadata));return {target:e?.record.id,version:d.expected+1};
 }
 if(op==='slot.create'){
  need(a==='P22'&&base(['entry','entry_version','starts_at'])&&uuid(d.entry)&&ver(d.entry_version)&&current(d.entry,d.entry_version)&&typeof d.starts_at==='string'&&/^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(d.starts_at)&&Number.isFinite(Date.parse(d.starts_at)));
  need(replay||Date.parse(d.starts_at)>=Date.now()&&Date.parse(d.starts_at)<=Date.now()+366*86400000&&!s.slots.some(x=>x.state==='planned'&&Date.parse(x.starts_at)===Date.parse(d.starts_at)&&x.platform===entry(d.entry).record.variant));return {version:1};
 }
 if(op==='slot.cancel'){
  need(a==='P22'&&base(['id','expected'])&&uuid(d.id)&&ver(d.expected));const x=s.slots.find(x=>x.id===d.id);need(x&&(replay||x.version===d.expected&&x.state==='planned'));return {target:d.id,version:d.expected+1};
 }
 if(op==='honour.select'){
  need(a==='P25'&&base(['period','entry','entry_version','expected'])&&period(d.period)&&d.period<=new Date().toISOString().slice(0,d.period.length)&&uuid(d.entry)&&ver(d.entry_version)&&zero(d.expected)&&current(d.entry,d.entry_version));const x=s.honours.find(x=>x.period===d.period);need(replay||(x?.version||0)===d.expected&&x?.state!=='selected');return {target:d.period,version:d.expected+1};
 }
 if(op==='honour.withdraw'){
  need(a==='P25'&&base(['period','expected'])&&period(d.period)&&ver(d.expected));const x=s.honours.find(x=>x.period===d.period);need(x&&(replay||x.state==='selected'&&x.version===d.expected));return {target:d.period,version:d.expected+1};
 }
 throw deny();
}
function safeReader(rows,c,l){
 need(array(rows,100,r=>exact(r,['id','version','title','language','body','kind','author','credit','format','access','period','nominee','synthetic','delivery_enabled'])&&uuid(r.id)&&ver(r.version)&&r.language===l&&str(r.title,120)&&str(r.credit,200)&&r.synthetic===true&&r.delivery_enabled===false&&
 (c==='P23'?M.kinds.P23.includes(r.kind)&&str(r.author,120)&&r.format===null&&r.access===null&&r.period===null&&r.nominee===null&&str(r.body,1800):c==='P24'?M.kinds.P24.includes(r.kind)&&str(r.author,120)&&['text','pdf'].includes(r.format)&&['paid','free'].includes(r.access)&&r.period===null&&r.nominee===null&&(r.access==='paid'?r.body===null:str(r.body,1800)):r.kind===null&&r.author===null&&r.format===null&&r.access===null&&period(r.period)&&str(r.nominee,120)&&str(r.body,1800))),'unsafe_reader');return rows;
}
function safeHandoff(x,r,i){
 need(exact(x,['synthetic','delivery_enabled','platform','language','title','caption','tags','credit','assets','cover_prepared','subtitle_prepared'])&&x.synthetic===true&&x.delivery_enabled===false&&x.platform===r.variant&&x.language===i.language&&x.title===r.metadata.title&&x.caption===r.metadata.caption&&JSON.stringify(x.tags)===JSON.stringify(r.metadata.tags)&&x.credit===r.metadata.credit&&array(x.assets,6,a=>exact(a,['title','mime','size'])&&str(a.title,120)&&mime(a.mime)&&ver(a.size))&&typeof x.cover_prepared==='boolean'&&typeof x.subtitle_prepared==='boolean','unsafe_handoff');return x;
}
function create(broker){
 const sent=new Map();broker.onClear?.(()=>sent.clear());
 function guard(){const me=broker.identity();need(uuid(me),'module_revoked');return()=>{need(broker.identity()===me,'module_revoked');return me}}
 async function state(a){const check=guard();try{const r=await broker.moduleRequest('editorial','/rest/v1/rpc/eoh_stage_editorial_snapshot',{method:'POST',data:{}});return snapshot(r,check(),a)}catch(e){if([401,403].includes(e.status)||['session_required','session_changed'].includes(e.message))throw deny('module_revoked');throw e}}
 async function open(section){const a=section.slice(-3);need(areas.includes(a));const s=await state(a);return {actor:s.actor,role:'publisher',channel:a}}
 async function invoke(section,method,args){const a=section.slice(-3),c=channel(a);need(areas.includes(a));const check=guard(),s=await state(a);let result;
  if(method==='snapshot'&&args.length===0)return s;
  if(method==='change'&&args.length===3){
   const [op,req,d]=args;need(uuid(req));const key=JSON.stringify([check(),a,op,d]),prev=sent.get(req);need(!prev||prev===key);const expected=request(s,a,op,d,!!prev);if(sent.size>=64&&!prev)sent.delete(sent.keys().next().value);sent.set(req,key);
   result=await broker.moduleRequest('editorial','/rest/v1/rpc/eoh_stage_editorial_change',{method:'POST',data:{p_op:op,p_request:req,p_data:d}});
   need(exact(result,['channel','target','version','synthetic','delivery_enabled'])&&result.channel===c&&result.synthetic===true&&result.delivery_enabled===false&&result.version===expected.version&&(expected.target?result.target===expected.target:uuid(result.target)),'unsafe_receipt');
  }else if(method==='handoff'&&a==='P21'&&args.length===2){
   const [id,v]=args,e=s.entries.find(x=>x.record.id===id&&x.current!==null&&x.record.version===v);need(e);const i=s.pool.find(x=>x.id===e.record.item);
   result=safeHandoff(await broker.moduleRequest('editorial','/rest/v1/rpc/eoh_stage_editorial_handoff',{method:'POST',data:{p_entry:id,p_version:v}}),e.record,i)
  }else if(method==='read'&&args.length===2&&args[0]===a&&['P23','P24','P25'].includes(a)&&langs.includes(args[1])){
   result=safeReader(await broker.moduleRequest('editorial','/rest/v1/rpc/eoh_stage_editorial_read',{method:'POST',data:{p_channel:a,p_language:args[1]},auth:false}),a,args[1])
  }else throw deny();check();return result;
 }
 return Object.freeze({open,invoke});
}
const api=Object.freeze({create,sections,snapshot,safeReader});if(typeof module==='object')module.exports=api;else root.EchoesEditorialCommon=api;
})(globalThis);
