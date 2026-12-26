/* Parent-only isolated civic adapter. Server RPCs remain authoritative. */
(function(root){'use strict';
const M=typeof module==='object'?require('./model'):root.CivicModel;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,uid=x=>typeof x==='string'&&UUID.test(x),ver=x=>Number.isInteger(x)&&x>=1,txt=(x,n)=>typeof x==='string'&&x.trim()&&Array.from(x).length<=n&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(x),exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k)),pub=c=>M.pubs.includes(c),channel=c=>M.channels.includes(c),deny=()=>Object.assign(Error('civic_scope_denied'),{definite:true,confirmedRejected:true}),need=x=>{if(!x)throw deny()},safe=x=>x?.synthetic===true&&x.delivery_enabled===false,roles=c=>c==='P34'?['sender','agent']:['member','reviewer'],role=(s,g,r)=>s.assignments.some(a=>a.scope===g&&a.role===r),linkOk=x=>typeof x==='string'&&x.length<=300&&/^https:\/\/[a-zA-Z0-9][a-zA-Z0-9.-]*[.][a-zA-Z]{2,}(\/[a-zA-Z0-9._~/%-]*)?$/.test(x);
function snapshot(raw,actor,c){
 need(channel(c)&&uid(actor)&&safe(raw)&&raw.actor===actor&&['assignments','public_channels','pool','publications','records'].every(k=>Array.isArray(raw[k])));
 need(raw.public_channels.every(pub)&&raw.assignments.every(a=>['P32','P33','P34'].includes(a?.channel)&&M.scope(a.channel,a.scope)&&roles(a.channel).includes(a.role)));
 const assignments=raw.assignments.filter(a=>a.channel===c).map(({channel,scope,role})=>({channel,scope,role})),public_channels=raw.public_channels.filter(x=>x===c);
 need(pub(c)?public_channels.length===1:assignments.length>0);
 const s={actor,synthetic:true,delivery_enabled:false,assignments,public_channels,pool:[],publications:[],records:[]};
 if(pub(c)){
  s.pool=raw.pool.filter(x=>x?.channel===c).map(x=>{need(uid(x.item)&&ver(x.item_version)&&txt(x.title,120)&&M.langs.includes(x.language));return {item:x.item,channel:c,item_version:x.item_version,title:x.title,language:x.language}});
  s.publications=raw.publications.filter(x=>x?.channel===c).map(x=>{need(uid(x.item)&&ver(x.item_version)&&ver(x.version)&&['approved','withdrawn'].includes(x.state)&&typeof x.eligible==='boolean'&&M.validPub(c,x.kind,x.metadata));return {item:x.item,channel:c,item_version:x.item_version,kind:x.kind,metadata:structuredClone(x.metadata),state:x.state,version:x.version,eligible:x.eligible}});
 }else{
  s.records=raw.records.filter(x=>x?.channel===c).map(x=>{need(uid(x.id)&&ver(x.version)&&M.scope(c,x.scope)&&M.langs.includes(x.language)&&txt(x.title,120)&&txt(x.body,1800)&&typeof x.mine==='boolean'&&x.attachment_ready===false&&!('owner'in x)&&!('reviewer'in x)&&['submitted','approved','returned','rejected','withdrawn','received','closed'].includes(x.state)&&M.validRecord(c,x.kind,x.metadata)&&(x.review_note===null||txt(x.review_note,300)));
   const visible=c==='P34'?x.mine&&role(s,x.scope,'sender')||role(s,x.scope,'agent'):x.mine&&role(s,x.scope,'member')||role(s,x.scope,'reviewer')||x.state==='approved'&&role(s,x.scope,'member');need(visible);
   return {id:x.id,channel:c,scope:x.scope,language:x.language,kind:x.kind,title:x.title,body:x.body,metadata:structuredClone(x.metadata),state:x.state,version:x.version,mine:x.mine,review_note:x.review_note,attachment_ready:false};
  });
 }
 return s;
}
function request(s,c,op,req,d){
 need(uid(req)&&d?.channel===c&&channel(c)&&d&&typeof d==='object');
 if(op==='publication.save'){need(pub(c)&&s.public_channels.includes(c)&&exact(d,['channel','item','item_version','expected','kind','metadata'])&&uid(d.item)&&ver(d.item_version)&&Number.isInteger(d.expected)&&d.expected>=0&&M.validPub(c,d.kind,d.metadata)&&s.pool.some(i=>i.item===d.item&&i.item_version===d.item_version))}
 else if(op==='publication.withdraw'){need(pub(c)&&s.public_channels.includes(c)&&exact(d,['channel','item','expected'])&&uid(d.item)&&ver(d.expected)&&s.publications.some(p=>p.item===d.item))}
 else if(op==='record.submit'||op==='record.revise'){
  need(!pub(c)&&M.scope(c,d.scope)&&role(s,d.scope,c==='P34'?'sender':'member')&&exact(d,['channel','scope','kind','language','title','body','metadata',...(op==='record.revise'?['id','expected']:[])])&&M.langs.includes(d.language)&&txt(d.title,120)&&txt(d.body,1800)&&M.validRecord(c,d.kind,d.metadata));
  if(op==='record.revise')need(c!=='P34'&&uid(d.id)&&ver(d.expected)&&s.records.some(x=>x.id===d.id&&x.scope===d.scope&&x.mine));
 }else if(op==='record.review'){
  need(!pub(c)&&exact(d,['channel','scope','id','expected','action','note'])&&M.scope(c,d.scope)&&role(s,d.scope,c==='P34'?'agent':'reviewer')&&uid(d.id)&&ver(d.expected)&&txt(d.note,300)&&(c==='P34'?['received','closed']:['approved','returned','rejected','withdrawn']).includes(d.action)&&s.records.some(x=>x.id===d.id&&x.scope===d.scope&&!x.mine));
 }else throw deny();
 need(JSON.stringify(d).length<=18000);return {p_op:op,p_request:req,p_data:structuredClone(d)};
}
function receipt(x,op,d){
 const state=op==='publication.save'?'approved':op==='publication.withdraw'?'withdrawn':op==='record.review'?d.action:'submitted',expected=op==='record.submit'?1:d.expected+1;
 need(exact(x,['channel','target','version','state','synthetic','delivery_enabled'])&&safe(x)&&x.channel===d.channel&&uid(x.target)&&x.version===expected&&x.state===state&&(op==='record.submit'||x.target===(d.item||d.id)));
 return x;
}
function publicRead(rows,c,l){need(pub(c)&&M.langs.includes(l)&&Array.isArray(rows));return rows.map(x=>{need(exact(x,['id','title','language','body','kind','link','version','synthetic','delivery_enabled'])&&safe(x)&&uid(x.id)&&txt(x.title,120)&&txt(x.body,1800)&&x.language===l&&M.kinds[c].includes(x.kind)&&ver(x.version)&&(c==='P31'||x.kind==='notice'?x.link===null:linkOk(x.link)));return structuredClone(x)})}
const api=Object.freeze({channels:M.channels,snapshot,request,receipt,publicRead});if(typeof module==='object')module.exports=api;else root.EchoesCivicContract=api;
})(globalThis);
