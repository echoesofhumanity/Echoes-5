(function(){'use strict';
const C=window.EchoesProjects,I=window.EchoesProjectI18n,S=window.EchoesProjectsServerI18n,P=window.EchoesProjectPresentation,$=id=>document.getElementById(id),uid=()=>crypto.randomUUID(),clone=x=>JSON.parse(JSON.stringify(x));
let client=null,reader=null;const cfg=window.EchoesProjectsConfig;
try{if(cfg?.enabled===true)client=window.EchoesProjectsServer.create(cfg);if(cfg?.readerEnabled===true)reader=window.EchoesProjectsServer.createPublic(cfg);}catch{}
let ui='tr',lang='tr',publicLang='tr',session=null,rows=[],selected=null,project=null,draft=null,dirty=false,busy=false,pending=null,notice=client?'':'notEnabled',history=[],files=[],publicRows=[],publicGen=0,sessionGen=0,urls=[],offset=0,more=false;
const empty=()=>({title:'',summary:'',team:[],result:''});
const m=k=>S[ui][k]||I.messages[ui][k]||k;
function n(tag,t=''){const e=document.createElement(tag);e.textContent=t;return e;}
function btn(k,fn,disabled=false){const e=n('button',m(k));e.type='button';e.disabled=disabled;e.onclick=fn;return e;}
function options(el,values,value,label=m){el.replaceChildren(...values.map(v=>{const e=n('option',label(v));e.value=v;return e;}));el.value=value;}
const current=()=>rows.find(r=>r.id===selected)||null;
const locked=()=>busy||!!pending;
const editable=()=>session?.role==='owner'&&draft&&(!current()||['draft','returned'].includes(current().state))&&!locked();
function capture(){if(!draft||session?.role!=='owner'||(current()&&!['draft','returned'].includes(current().state)))return;draft.category=$('category').value;draft.phase=$('phase').value;const t={title:$('title').value,summary:$('summary').value,team:$('team').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),result:$('result').value};if(Object.values(t).some(v=>Array.isArray(v)?v.length:!!v))draft.translations[lang]=t;else delete draft.translations[lang];}
function clearURLs(){for(const u of urls)URL.revokeObjectURL(u);urls=[];}
function select(id){clearURLs();selected=id||null;const r=current();project=r?.project_id||null;draft=r?clone(r.content):null;dirty=false;history=[];files=[];}
function render(){
 document.documentElement.lang=ui;document.documentElement.dir=ui==='ar'?'rtl':'ltr';document.querySelectorAll('[data-ui]').forEach(e=>e.textContent=m(e.dataset.ui));
 $('identity').textContent=session?m(session.role==='owner'?'roleOwner':'roleReviewer'):'';
 $('status').textContent=(notice?m(notice):'')+(dirty?' · '+m('unsaved'):'');
 for(const [id,v] of [['ui',ui],['language',lang],['public-language',publicLang]])options($(id),C.languages,v,k=>I.names[k]);
 $('login-form').hidden=!client||!!session;$('login').disabled=busy;$('logout').hidden=!session;$('refresh').hidden=!session;$('refresh').disabled=locked()||dirty;$('retry').hidden=!pending;$('retry').disabled=busy;
 $('management').hidden=!session;$('new').hidden=session?.role!=='owner';$('new').disabled=locked();$('records').disabled=locked();
 options($('records'),['',...rows.map(r=>r.id)],selected||'',k=>{if(!k)return m('select');const r=rows.find(x=>x.id===k);return (r.content.translations[lang]||Object.values(r.content.translations)[0]).title+' · '+m(r.state)+' · v'+r.revision;});
 const r=current();$('record-info').textContent=r?m(r.state)+' · v'+r.revision+' / '+r.version+(r.note?' · '+r.note:''):'';
 $('form').hidden=!draft;$('file-select').hidden=!editable()||r?.state!=='draft';
 if(draft){options($('category'),C.categories,draft.category);options($('phase'),C.phases,draft.phase);const t=draft.translations[lang]||empty();for(const k of ['title','summary','team','result']){$(k).lang=lang;$(k).dir=lang==='ar'?'rtl':'ltr';$(k).value=k==='team'?t.team.join('\n'):t[k];$(k).disabled=!editable();}for(const k of ['category','phase','save','remove-lang','cover','document','video'])$(k).disabled=!editable();}
 const host=$('files');host.replaceChildren();if(draft)for(const a of draft.attachments){const item=n('div');item.className='project-file';item.append(n('p',m(a.kind)+' · '+a.name+' · '+Math.ceil(a.bytes/1024)+' KiB'));const f=files.find(x=>x.id===a.id&&x.state==='confirmed');if(f)item.append(btn('download',async()=>{const g=sessionGen;try{const b=await client.download(f);if(g!==sessionGen)return;const url=URL.createObjectURL(b);urls.push(url);const link=n('a',m('download'));link.href=url;link.download=a.name;item.append(link);}catch{notice='failed';render();}},locked()));if(editable())item.append(btn('remove',()=>{capture();draft.attachments=draft.attachments.filter(x=>x.id!==a.id);dirty=true;render();}));host.append(item);}
 const actions=$('actions');actions.replaceChildren();if(r){const add=k=>actions.append(btn(k,()=>run(k),locked()||dirty));if(session?.role==='owner'){if(['draft','returned'].includes(r.state))add('submit');if(['published','withdrawn'].includes(r.state))add('revise');for(const f of files.filter(f=>f.revision_id===r.id&&f.state==='reserved'&&Date.parse(f.expires_at)<Date.now()))actions.append(btn('release',()=>fileRelease(f),locked()||dirty));}if(session?.role==='reviewer'){if(['submitted','approved'].includes(r.state)){const label=n('label',m('note'));const a=n('textarea');a.id='review-note';a.maxLength=500;label.append(a);actions.append(label);add('return');}if(r.state==='submitted')add('approve');if(r.state==='approved')add('publish');if(r.state==='published')add('withdraw');}}
 const h=$('history');h.replaceChildren();if(more)h.append(btn('more',async()=>{if(locked()||dirty)return;const g=sessionGen;busy=true;render();try{const a=await client.list(offset+50);if(g!==sessionGen)return;rows=a;offset+=50;more=a.length===50;select(null);}catch{notice='failed';}finally{if(g===sessionGen){busy=false;render();}}},locked()||dirty));
 if(r){h.append(n('h3',m('history')));const list=n('ol');for(const e of history)list.append(n('li',m(e.action==='supersede'?'superseded':e.action==='create'?'new':e.action)+' · '+e.resulting_version+' · '+new Date(e.created_at).toLocaleString(ui)));h.append(list);}
 P.render(document,$('public-list'),publicRows,publicLang,ui,null);
}
async function details(){const r=current(),g=sessionGen;if(!r)return;const [f,h]=await Promise.all([client.files(r.project_id),client.history(r.project_id)]);if(g===sessionGen&&current()?.id===r.id){files=f;history=h;}}
async function refresh(id=selected){const g=sessionGen;const list=await client.list();if(g!==sessionGen)return;rows=list;offset=0;more=rows.length===50;select(id&&rows.some(x=>x.id===id)?id:null);await details();}
async function publicRefresh(){const generation=++publicGen;publicRows=[];P.render(document,$('public-list'),publicRows,publicLang,ui,null);if(!reader)return;try{const a=await reader.list(publicLang);if(generation===publicGen){publicRows=a;P.render(document,$('public-list'),publicRows,publicLang,ui,null);}}catch{if(generation===publicGen){notice='failed';render();}}}
async function executePending(){if(!pending||busy)return;const execution=pending,g=sessionGen;busy=true;render();try{const receipt=await execution.call();if(g!==sessionGen)return;pending=null;await execution.done(receipt);if(g===sessionGen)notice=execution.notice||'serverSaved';}catch(e){if(g!==sessionGen)return;if(!client.identity()){session=null;rows=[];select(null);pending=null;notice='failed';}else if(!pending){notice='failed';}else if(e.definite){pending=null;notice='failed';}else{notice='pending';}}finally{if(g===sessionGen){busy=false;render();await publicRefresh();}}}
function begin(call,done,success='serverSaved'){if(locked())return;pending={call,done,notice:success};executePending();}
function run(action){if(!session||locked())return;try{capture();const r=current();let data={};if(['create','save'].includes(action)){data={content:C.validateContent(draft)};if(action==='create')data.synthetic_confirmation='SYNTHETIC ONLY';}else if(dirty)return;else if(action==='return'){data={note:$('review-note')?.value.trim()||''};if(!data.note)throw Error('note');}
 const request=uid(),pid=project,id=r?.id||null,version=r?.version||0;begin(()=>client.change(action,pid,id,version,request,data),async result=>{await refresh(result.id);});
 }catch{notice='failed';render();}}
function fileRelease(f){const r=current(),request=uid();begin(()=>client.change('release',r.project_id,r.id,r.version,request,{file_id:f.id}),async()=>{await details();});}
 $('login-form').onsubmit=async e=>{e.preventDefault();if(!client||busy||session)return;const g=++sessionGen,email=$('email').value,password=$('password').value;$('password').value='';busy=true;render();try{session=await client.login(email,password);if(g!==sessionGen)return;await refresh();notice='serverSaved';}catch{session=null;notice='failed';}finally{if(g===sessionGen){busy=false;render();}}};
 $('logout').onclick=async()=>{sessionGen++;session=null;pending=null;busy=false;rows=[];select(null);$('email').value='';$('password').value='';notice='';render();try{await client.logout();}catch{}};
 $('refresh').onclick=async()=>{if(locked()||dirty)return;const g=sessionGen;busy=true;render();try{await refresh();notice='serverSaved';}catch{notice='failed';}finally{if(g===sessionGen){busy=false;render();}}};
 $('retry').onclick=executePending;
 $('ui').onchange=()=>{capture();ui=$('ui').value;render();};$('language').onchange=()=>{capture();lang=$('language').value;render();};$('public-language').onchange=()=>{capture();publicLang=$('public-language').value;publicRefresh();};
 $('records').onchange=async()=>{if(dirty&&!confirm(m('discard'))){$('records').value=selected||'';return;}select($('records').value);const g=sessionGen;busy=true;render();try{await details();}catch{notice='failed';}finally{if(g===sessionGen){busy=false;render();}}};
 $('new').onclick=()=>{if(locked()||(dirty&&!confirm(m('discard'))))return;select(null);project=uid();draft={category:'protection',phase:'listen',translations:{},attachments:[]};dirty=true;render();};
 $('form').onsubmit=e=>{e.preventDefault();if(editable())run(selected?'save':'create');};
 $('remove-lang').onclick=()=>{if(!editable())return;delete draft.translations[lang];dirty=true;render();};
 for(const k of ['title','summary','team','result','category','phase'])$(k).oninput=()=>{capture();dirty=true;$('status').textContent=m('unsaved');};
 for(const kind of ['cover','document','video'])$(kind).onchange=async()=>{const file=$(kind).files[0];$(kind).value='';const r=current();if(!file||!editable()||r?.state!=='draft')return;capture();const g=sessionGen;busy=true;render();try{const a=await C.inspectFile(file,kind,uid());if(g!==sessionGen)return;const candidate=clone(draft);candidate.attachments=candidate.attachments.filter(x=>kind!=='cover'||x.kind!=='cover');candidate.attachments.push(a);C.validateContent(candidate);const reserveId=uid(),confirmId=uid();busy=false;begin(()=>client.upload(r,file,a,reserveId,confirmId),async f=>{draft.attachments=candidate.attachments;dirty=true;await details();},'fileConfirmed');}catch{if(g===sessionGen){busy=false;notice='failed';render();}}};
 render();if(reader)publicRefresh();
})();
