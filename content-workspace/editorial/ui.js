(function(){'use strict';
const M=EditorialModel,D=EditorialI18n.dict,$=id=>document.getElementById(id);let s=M.sample(),lang='en',area='P21';const tr=k=>D[lang][k]||k;
function el(tag,txt,cls){let n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n}
function btn(label,fn){let b=el('button',tr(label),'secondary');b.type='button';b.addEventListener('click',()=>run(fn));return b}
function field(form,key,opts=null,initial='',type='text',required=true){let label=el('label',tr(key)),input=opts?el('select'):el(type==='textarea'?'textarea':'input');input.name=key;if(!opts&&type!=='textarea')input.type=type;if(opts)for(const o of opts){let a=typeof o==='string'?[o,tr(o)]:o;let option=el('option',a[1]);option.value=a[0];input.append(option)}input.value=initial||input.value;input.required=required;label.append(input);form.append(label);return input}
function run(fn){try{fn();render();$('status').textContent=tr('done');$('status').className=''}catch(e){$('status').textContent=tr('invalid');$('status').className='error'}}
function formSubmit(form,label,fn){let b=el('button',tr(label));b.type='submit';form.append(b);form.addEventListener('submit',e=>{e.preventDefault();run(()=>fn(Object.fromEntries(new FormData(form))))})}
function editForm(parent){
const pool=s.pool.filter(i=>i.channel===area);if(!pool.length){parent.append(el('p',tr('empty')));return;}
const form=el('form'),grid=el('div',undefined,'fields');form.append(grid);parent.append(form);
const source=field(grid,'source',pool.map(i=>[i.id,i.title]),pool[0].id);const sel=()=>pool.find(i=>i.id===source.value);
const variant=area==='P21'?field(grid,'platform',M.platforms):null;
const dynamic=el('div',undefined,'fields');form.append(dynamic);
function populate(){dynamic.replaceChildren();const i=sel(),old=s.entries.find(e=>e.item===i.id&&e.variant===(variant?.value||'portal'))?.metadata||{};
const f=(k,opts=null,initial='',type='text',required=true)=>field(dynamic,k,opts,old[k]??initial,type,required);
f('rights',M.rights,old.rights_basis||M.rights[0]);f('consent',M.consents,old.consent||M.consents[1]);f('credit',null,'TEST Echoes');f('evidence',null,'TEST permission');
const assets=(m)=>[['',tr('none')],...i.assets.filter(a=>m.includes(a.mime)).map(a=>[a.id,a.title])];
if(area==='P21'){f('title',null,i.title);f('caption',null,'TEST caption','textarea');field(dynamic,'tags',null,(old.tags||['#Echoes']).join(' '),'text',false);f('cover',assets(M.images),'','text',false);f('subtitle',assets(['text/vtt']),'','text',false);}
if(area==='P23'){f('kind',M.kinds.P23);f('author',null,'TEST author');}
if(area==='P24'){f('kind',M.kinds.P24);f('author',null,'TEST author');f('format',['text','pdf']);f('access',['free','paid']);f('cover',assets(M.images),'','text',false);}
if(area==='P25'){f('nominee',null,'TEST nominee');f('reason',null,'TEST recognition','textarea');}}
source.onchange=populate;if(variant)variant.onchange=populate;populate();
formSubmit(form,'save',d=>{let i=sel(),v=variant?.value||'portal',e=s.entries.find(x=>x.item===i.id&&x.variant===v),m={rights_basis:d.rights,credit:d.credit,consent:d.consent,evidence:d.evidence};
if(area==='P21')Object.assign(m,{title:d.title,caption:d.caption,tags:d.tags.trim()?d.tags.trim().split(/\s+/):[],cover:d.cover||null,subtitle:d.subtitle||null});
if(area==='P23')Object.assign(m,{kind:d.kind,author:d.author});
if(area==='P24')Object.assign(m,{kind:d.kind,author:d.author,format:d.format,access:d.access,cover:d.cover||null});
if(area==='P25')Object.assign(m,{nominee:d.nominee,reason:d.reason});
M.apply(s,'entry.save',{channel:area,item:i.id,item_version:i.item_version,variant:v,expected:e?.version||0,metadata:m});});
}
function planForm(parent){const entries=s.entries.filter(e=>e.channel==='P21'&&M.current(s,e.id));if(!entries.length){parent.append(el('p',tr('empty')));return}const f=el('form');parent.append(f);field(f,'source',entries.map(e=>[e.id,e.variant+' · '+e.metadata.title]));field(f,'time',null,new Date(Date.now()+86400000).toISOString().slice(0,16),'datetime-local');formSubmit(f,'plan',d=>{const e=M.current(s,d.source);M.apply(s,'slot.create',{entry:e.id,entry_version:e.version,starts_at:d.time+':00Z'});})}
function recognition(parent,e){const f=el('form');field(f,'period',null,new Date().toISOString().slice(0,7));formSubmit(f,'select',d=>{const h=s.honours.find(x=>x.period===d.period);M.apply(s,'honour.select',{period:d.period,entry:e.id,entry_version:e.version,expected:h?.version||0});});parent.append(f)}
function download(e){const obj=M.handoff(s,e.id,e.version),url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'})),a=el('a');a.href=url;a.download='echoes-synthetic-'+e.variant+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function cards(){
const r=$('records');r.replaceChildren();
const list=area==='P22'?s.slots:s.entries.filter(e=>e.channel===area);
if(!list.length)r.append(el('p',tr('empty')));
for(const e of list){const card=el('article',undefined,'record');r.append(card);if(area==='P22'){card.append(el('h3',e.platform+' · '+e.starts_at),el('p',e.state==='cancelled'?tr('cancel'):M.current(s,e.entry)?.version===e.entry_version?tr('current'):tr('stale')));if(e.state==='planned')card.append(btn('cancel',()=>M.apply(s,'slot.cancel',{id:e.id,expected:e.version})));continue;}
card.append(el('h3',s.pool.find(i=>i.id===e.item)?.title+' · '+e.variant),el('p',tr(M.current(s,e.id)?'current':'stale')+' · v'+e.version));if(area==='P21')card.append(btn('export',()=>download(e)));if(area==='P25'){recognition(card,e);for(const h of s.honours.filter(x=>x.entry===e.id)){const p=el('p',h.period+' · '+(h.state==='selected'?tr('select'):tr('withdraw')));card.append(p);if(h.state==='selected')card.append(btn('withdraw',()=>M.apply(s,'honour.withdraw',{period:h.period,expected:h.version})));}}}
const reader=$('reader');reader.replaceChildren();const data=M.read(s,area,lang);if(!data.length)reader.append(el('p',tr('empty')));for(const v of data){let c=el('article',undefined,'record');c.append(el('h3',v.title),el('p',v.period||v.author||v.credit||''));if(v.nominee)c.append(el('p',v.nominee));c.append(el('p',v.body===null?tr('hidden'):v.body));reader.append(c);}
}
function render(){document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';for(const [id,k] of Object.entries({heading:'heading',notice:'notice',languageLabel:'language',areaLabel:'area',sectionHeading:area,recordsHeading:'records',readerHeading:'reader',back:'back',reset:'reset'}))$(id).textContent=tr(k);
const sel=$('area');sel.replaceChildren();for(const a of ['P21','P22','P23','P24','P25']){let o=el('option',tr(a));o.value=a;sel.append(o)}sel.value=area;$('formArea').replaceChildren();area==='P22'?planForm($('formArea')):editForm($('formArea'));cards();}
$('language').onchange=()=>{lang=$('language').value;$('status').textContent='';render()};$('area').onchange=()=>{area=$('area').value;$('status').textContent='';render()};$('reset').onclick=()=>{s=M.sample();$('status').textContent='';render()};render();
})();
