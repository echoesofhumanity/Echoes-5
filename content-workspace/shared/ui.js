'use strict';
const api=EchoesShared.init(),reg=EchoesRegistry,l10n=SharedL10n,qs=id=>document.getElementById(id);
let lang='tr',actor='r',channel='P16',serial=0;const t=k=>l10n.data[lang][k]||k;
function el(tag,txt,cls){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n}
function input(type='text',value=''){const e=el('input');e.type=type;if(type!=='file')e.value=value;return e}
function textarea(value=''){const e=el('textarea');e.value=value;return e}
function select(rows,value){const e=el('select');for(const [id,label] of rows){const o=el('option',label);o.value=id;e.append(o)}e.value=value||rows[0]?.[0]||'';return e}
function field(parent,key,e){const l=el('label',t(key));l.append(e);parent.append(l);return e}
function check(parent,key,checked=false){const l=el('label',undefined,'check'),e=input('checkbox');e.checked=checked;l.append(e,document.createTextNode(t(key)));parent.append(l);return e}
function btn(parent,key,fn,secondary=false){const b=el('button',t(key),secondary?'secondary':'');b.type='button';b.onclick=fn;parent.append(b);return b}
function section(parent,key){const s=el('section');s.append(el('h2',t(key)));parent.append(s);return s}
function record(parent,title,txt){const r=el('article',undefined,'record');r.append(el('h3',title),el('p',txt));parent.append(r);return r}
function status(ok,error){qs('status').textContent=t(ok?'success':'error')+(error?' · '+error:'');qs('status').className=ok?'':'error'}
function act(op,data){try{api.command(actor,op,data,'u-'+(++serial));render();status(true)}catch(e){status(false,e.message)}}
const actorKey={a:'editor',b:'editor',r:'publisher',g:'identity',u:'member',v:'visitor'};
const state=s=>t(s==='draft'?'draftState':s);
const channelNames={P10:'Academy · Catalog',P11:'Academy · Text',P12:'Academy · Video / audio',P16:'Media',P17:'Echoes TV',P19:'Echoes Radio',P21:'Social Media',P23:'Stories',P24:'Library / Literature',P25:'Echoes Awards',P31:'Partners',P35:'Nexus'};
const name=c=>c+' · '+(lang==='tr'?reg.get(c).label:channelNames[c]);
const channelRows=reg.channels.map(c=>[c,c]);
const fileBytes=async f=>{if(!f||!Object.hasOwn(EchoesShared.types,f.type)||f.size>EchoesShared.types[f.type].max)throw Error('file');return {mime:f.type,bytes:[...new Uint8Array(await f.arrayBuffer())]}}
function render(){
 document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';qs('heading').textContent=t('heading');qs('warning').textContent=t('warning');qs('back').textContent=t('back');
 const v=api.view(actor),p=qs('selectors');p.replaceChildren();const ll=field(p,'lang',select(l10n.langs.map(x=>[x,({tr:'Türkçe',en:'English',de:'Deutsch',fr:'Français',es:'Español',pt:'Português',ru:'Русский',zh:'简体中文',ar:'العربية'})[x]]),lang));ll.onchange=()=>{lang=ll.value;render()};
 const a=field(p,'actor',select(EchoesShared.actors.map(x=>[x,t(actorKey[x])+' · '+x.toUpperCase()]),actor));a.onchange=()=>{actor=a.value;render()};
 const ch=field(p,'channel',select(channelRows.map(([c])=>[c,name(c)]),channel));ch.onchange=()=>{channel=ch.value;render()};
 const m=qs('workspace');m.replaceChildren();const allowed=v.scopes.includes(channel),cats=v.categories.filter(c=>c.channel===channel&&c.state==='active'),assets=v.media.filter(x=>x.channel===channel&&x.state==='ready');
 if(allowed&&v.role==='publisher'){
 const s=section(m,'categories'),label=field(s,'category',input());btn(s,'add',()=>act('category.create',{channel,label:label.value,language:lang}));for(const c of cats){const r=record(s,c.label,c.language);btn(r,'archive',()=>act('category.archive',{id:c.id,version:c.version}),true)}
 }
 if(allowed&&v.role==='editor'){
 const s=section(m,'media'),title=field(s,'title',input()),file=field(s,'file',input('file')),rights=check(s,'rights');file.accept=Object.keys(EchoesShared.types).join(',');btn(s,'add',async()=>{try{act('media.add',{channel,title:title.value,...await fileBytes(file.files[0]),rights:rights.checked})}catch(e){status(false,e.message)}});
 for(const asset of assets){const r=record(s,asset.title,asset.mime+' · '+asset.size+' B');btn(r,'preview',()=>{try{const f=api.preview(actor,asset.id);if(f.mime.startsWith('image/')){const img=el('img');img.alt=asset.title;img.style.maxWidth='100%';const url=URL.createObjectURL(new Blob([Uint8Array.from(f.bytes)],{type:f.mime}));img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;r.append(img)}else r.append(el('p',asset.mime+' · '+f.bytes.length+' B'))}catch(e){status(false,e.message)}},true);btn(r,'withdraw',()=>act('media.withdraw',{id:asset.id,version:asset.version}),true)}
 const d=section(m,'draft');editor(d,null,cats,assets)
 }
 if(allowed&&['editor','publisher'].includes(v.role)){
 const s=section(m,'review'),records=v.items.filter(x=>x.channel===channel);if(!records.length)s.append(el('p',t('empty')));
 for(const x of records){const r=record(s,x.title,state(x.state)+' · v'+x.version+' · '+x.language);r.append(el('p',x.body));if(x.reviewNote)r.append(el('p',x.reviewNote));const actions=el('div',undefined,'actions');r.append(actions);
 const cmd=(op,extra={})=>act('content.'+op,{id:x.id,version:x.version,...extra});
 if(v.role==='editor'){
 if(['draft','returned'].includes(x.state)){editor(r,x,cats,assets);btn(actions,'submit',()=>cmd('submit'))}
 if(['published','ready','rejected','withdrawn'].includes(x.state))btn(actions,'revise',()=>cmd('revise'),true);
 if(!x.published&&['draft','returned','rejected','withdrawn','ready'].includes(x.state))btn(actions,'archive',()=>cmd('archive'),true);
 }else{
 if(x.state==='submitted'){const note=field(r,'note',textarea());for(const [key,op] of [['approve','approve'],['return','return'],['reject','reject']])btn(actions,key,()=>cmd(op,{note:note.value}),op!=='approve')}
 if(x.state==='approved')btn(actions,'publish',()=>cmd('publish'));
 if(x.published||['ready','approved'].includes(x.state))btn(actions,'withdraw',()=>act('content.withdraw',{id:x.id,version:x.publishedVersion||x.version}),true);
 }}
 }
 if(v.role!=='visitor'&&v.role!=='identity_admin'){
 const s=section(m,'profile'),alias=field(s,'alias',input('text',v.profile?.alias||'')),f=field(s,'avatar',input('file'));f.accept='image/png,image/jpeg,image/webp';btn(s,'add',async()=>{try{act('profile.avatar',await fileBytes(f.files[0]))}catch(e){status(false,e.message)}});
 btn(s,'save',()=>act('profile.save',{alias:alias.value,language:lang,avatar:v.profile?.avatar?.id||null}));if(v.profile?.avatar)btn(s,'withdraw',()=>act('profile.save',{alias:alias.value,language:lang,avatar:null}),true)
 }
 if(['member','editor'].includes(v.role)&&!allowed){const s=section(m,'roleRequest'),reason=field(s,'reason',textarea());btn(s,'submit',()=>act('role.request',{channel,reason:reason.value}));for(const q of v.requests)record(s,name(q.channel),state(q.state))}
 if(v.role==='identity_admin'){
 const s=section(m,'roleRequest');for(const q of v.requests){const r=record(s,name(q.channel)+' · '+q.owner,state(q.state)+' · '+q.reason);if(q.state==='pending'){const note=field(r,'note',textarea());btn(r,'grant',()=>act('role.decide',{id:q.id,version:q.version,accept:true,note:note.value}));btn(r,'deny',()=>act('role.decide',{id:q.id,version:q.version,accept:false,note:note.value}),true)}}
 for(const person of v.roles){const r=record(s,person.actor+' · '+person.role,person.scopes.join(', '));if(person.active){if(person.scopes.includes(channel)&&person.role==='editor')btn(r,'revoke',()=>act('role.revoke',{actor:person.actor,channel}),true);btn(r,'disable',()=>act('identity.disable',{actor:person.actor}),true)}}
 }
 if(reg.get(channel).mode==='public'){const s=section(m,'public'),pub=api.read(channel,lang);if(!pub.length)s.append(el('p',t('empty')));for(const x of pub){const r=record(s,x.title,x.body);for(const f of x.assets)r.append(el('p',f.title+' · '+f.mime+' · '+f.size+' B'))}}
 if(v.audit.length){const s=section(m,'audit');for(const e of v.audit.slice(-25).reverse())s.append(el('div',e.op+' · '+e.id+' · '+(e.channel||'')+' · '+e.actor,'event'))}
}
function editor(parent,x,cats,assets){const c=field(parent,'category',select(cats.filter(c=>c.language===lang).map(c=>[c.id,c.label]),x?.category)),ti=field(parent,'title',input('text',x?.title||'')),body=field(parent,'body',textarea(x?.body||''));const wrap=el('div');wrap.append(el('h3',t('attachment')));parent.append(wrap);const choices=assets.map(a=>[a.id,check(wrap,a.title,x?.assets.includes(a.id)||false)]),rights=check(parent,'rights',!!x?.rights);btn(parent,'save',()=>{const data={category:c.value,language:lang,title:ti.value,body:body.value,assets:choices.filter(([,e])=>e.checked).map(([id])=>id),rights:rights.checked};act(x?'content.save':'content.create',x?{id:x.id,version:x.version,...data}:{channel,...data})})}
render();
