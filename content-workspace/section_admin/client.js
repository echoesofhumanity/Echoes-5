(function(root){'use strict';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const exact=(x,k)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const ok=(v)=>{if(!v)throw Error('invalid_response')};
const bounded=(x,n)=>typeof x==='string'&&x.length>0&&x.length<=n;
const valid=(f,x)=>exact(x,['section','role'])&&((x.section==='none'&&x.role==='none')||(f==='commerce'&&['market','collection'].includes(x.section)&&x.role==='manager')||(f==='editor'&&['creator','home','about','institutional'].includes(x.section)&&['author','reviewer'].includes(x.role)));
function state(f,x){return exact(x,['section','role','revision'])&&Number.isSafeInteger(x.revision)&&x.revision>=0&&((x.section==='legacy'&&x.role==='legacy'&&x.revision===0)||valid(f,{section:x.section,role:x.role}))}
const admin={
 safeSnapshot(s,a){ok(exact(s,['actor','role','candidates'])&&uuid(a)&&s.actor===a&&s.role==='delegation_admin'&&Array.isArray(s.candidates)&&s.candidates.length<=50&&new Set(s.candidates.map(c=>c.id)).size===s.candidates.length&&s.candidates.every(c=>exact(c,['id','label','commerce','editor'])&&uuid(c.id)&&c.id!==a&&bounded(c.label,100)&&state('commerce',c.commerce)&&state('editor',c.editor)));return s},
 changeRequest(f,target,request,expected,value){ok(['commerce','editor'].includes(f)&&uuid(target)&&uuid(request)&&state(f,expected)&&valid(f,value));return {p_family:f,p_target:target,p_request:request,p_expected:expected,p_value:value}},
 receipt(result,f,expected,value){ok(state(f,result)&&result.section===value.section&&result.role===value.role&&result.revision===expected.revision+1);return result}
};
const manager={
 safeSnapshot(s,a){ok(exact(s,['actor','role','section','products','lines'])&&uuid(a)&&s.actor===a&&s.role==='manager'&&['market','collection'].includes(s.section)&&Array.isArray(s.products)&&s.products.length<=500&&new Set(s.products.map(p=>p.id)).size===s.products.length&&s.products.every(p=>exact(p,['id','title','channel','published','version'])&&uuid(p.id)&&bounded(p.title,300)&&(s.section==='collection'?p.channel==='collection':['market','academy','media'].includes(p.channel))&&typeof p.published==='boolean'&&Number.isSafeInteger(p.version)&&p.version>=0)&&Array.isArray(s.lines)&&s.lines.length<=100&&s.lines.every(l=>exact(l,['id','title','quantity','fulfilment','refunded'])&&uuid(l.id)&&bounded(l.title,300)&&Number.isSafeInteger(l.quantity)&&l.quantity>0&&l.quantity<=99&&['reserved','preparing','packed','shipped','delivered','access_ready','revoked','cancelled'].includes(l.fulfilment)&&typeof l.refunded==='boolean'));return s},
 changeRequest(product,request,version,published){ok(uuid(product)&&uuid(request)&&Number.isSafeInteger(version)&&version>=0&&typeof published==='boolean');return {p_product:product,p_request:request,p_version:version,p_published:published}},
 receipt(r,p,v,w){ok(exact(r,['id','version','published'])&&r.id===p&&r.version===v+1&&r.published===w);return r}
};
const api=Object.freeze({admin:Object.freeze(admin),manager:Object.freeze(manager)});if(typeof module==='object')module.exports=api;else root.EchoesSectionScopes=api;
})(globalThis);
