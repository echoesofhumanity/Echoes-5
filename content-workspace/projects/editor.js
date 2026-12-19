(function(){'use strict';
const C=window.EchoesProjects,I=window.EchoesProjectI18n,P=window.EchoesProjectPresentation,store=C.createStore(),$=id=>document.getElementById(id),uuid=()=>crypto.randomUUID(),clone=x=>JSON.parse(JSON.stringify(x));
const empty=()=>({title:'',summary:'',team:[],result:''});
let role='owner',ui='tr',lang='tr',publicLang='tr',selected=null,projectId=null,draft=null,dirty=false,epoch=0,urls=[],fileBusy=false,notice='';
function m(key){return I.messages[ui][key]||key;}
function node(tag,text){const e=document.createElement(tag);e.textContent=text;return e;}
function button(key,fn){const b=node('button',m(key));b.type='button';b.addEventListener('click',fn);return b;}
function options(el,values,selected,label=m){el.replaceChildren(...values.map(v=>{const o=node('option',label(v));o.value=v;return o;}));el.value=selected;}
function record(){return store.list(role).find(x=>x.id===selected)||null;}
function canEdit(){return !!draft&&['owner','otherOwner'].includes(role)&&(!record()||['draft','returned'].includes(record().state));}
function updateFields(){if(!canEdit())return;draft.category=$('category').value;draft.phase=$('phase').value;const t={title:$('title').value,summary:$('summary').value,team:$('team').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),result:$('result').value};if(Object.values(t).some(v=>Array.isArray(v)?v.length:!!v))draft.translations[lang]=t;else delete draft.translations[lang];}
function fields(){for(const id of ['title','summary','team','result']){$(id).lang=lang;$(id).dir=lang==='ar'?'rtl':'ltr';}const t=draft?.translations[lang]||empty();$('title').value=t.title;$('summary').value=t.summary;$('team').value=t.team.join('\n');$('result').value=t.result;}
function fileView(host,meta,file,remove){const box=node('div','');box.className='project-file';box.append(node('p',m(meta.kind)+' · '+meta.name+' · '+Math.ceil(meta.bytes/1024)+' KiB'));if(file){const url=URL.createObjectURL(file);urls.push(url);if(meta.kind==='cover'){const img=node('img','');img.src=url;img.alt=m('cover');img.loading='lazy';box.append(img);}else if(meta.kind==='video'){const video=document.createElement('video');video.src=url;video.controls=true;video.preload='metadata';box.append(video);}else{const a=node('a',m('download'));a.href=url;a.download=meta.name;box.append(a);}}if(remove)box.append(button('remove',remove));host.append(box);}
const pendingFiles=new Map();
function clearUrls(){for(const url of urls)URL.revokeObjectURL(url);urls=[];}
function render(){
 document.documentElement.lang=ui;document.documentElement.dir=ui==='ar'?'rtl':'ltr';document.querySelectorAll('[data-ui]').forEach(e=>e.textContent=m(e.dataset.ui));$('status').textContent=notice?m(notice)+(dirty?' · '+m('unsaved'):''):dirty?m('unsaved'):'';
 for(const [id,val] of [['ui',ui],['language',lang],['public-language',publicLang]])options($(id),C.languages,val,k=>I.names[k]);options($('role'),['owner','reviewer','otherOwner','visitor'],role);
 const list=store.list(role),r=record();const recordOptions=list.map(x=>x.id);options($('records'),['',...recordOptions],selected||'',k=>{if(!k)return m('select');const x=list.find(s=>s.id===k),t=x.content.translations[lang]||Object.values(x.content.translations)[0];return t.title+' · '+m(x.state)+' · v'+x.revision;});$('management').hidden=role==='visitor';$('new').hidden=!['owner','otherOwner'].includes(role);$('form').hidden=!draft;$('record-info').textContent=r?m(r.state)+' · v'+r.revision+' / '+r.version+(r.note?' · '+r.note:''):'';
 const editable=canEdit();if(draft){options($('category'),C.categories,draft.category);options($('phase'),C.phases,draft.phase);fields();for(const field of ['category','phase','title','summary','team','result','remove-lang','save','cover','document','video'])$(field).disabled=!editable||fileBusy;$('file-select').hidden=!editable;}
 clearUrls();$('files').replaceChildren();if(draft)for(const meta of draft.attachments){let f=pendingFiles.get(meta.id);if(!f&&r)try{f=store.file(role,r.id,meta.id);}catch{}fileView($('files'),meta,f,editable&&!fileBusy?()=>{updateFields();draft.attachments=draft.attachments.filter(x=>x.id!==meta.id);pendingFiles.delete(meta.id);dirty=true;render();}:null);}
 const actions=$('actions');actions.replaceChildren();if(r){
 const add=(act)=>actions.append(button(act,()=>{if(dirty||fileBusy){notice='failed';render();return;}run(act);}));
 if(['owner','otherOwner'].includes(role)){if(['draft','returned'].includes(r.state))add('submit');if(['published','withdrawn'].includes(r.state))add('revise');}
 if(role==='reviewer'){if(['submitted','approved'].includes(r.state)){const label=node('label',m('note'));const input=document.createElement('textarea');input.id='review-note';input.maxLength=500;label.append(input);actions.append(label);add('return');}if(r.state==='submitted')add('approve');if(r.state==='approved')add('publish');if(r.state==='published')add('withdraw');}
 }
 const history=$('history');history.replaceChildren();if(r){history.append(node('h3',m('history')));const ol=node('ol','');for(const e of store.history(role,r.projectId)){ol.append(node('li',m(e.action==='supersede'?'superseded':e.action==='create'?'new':e.action)+' · '+m(e.actor)+' · '+e.before+' → '+e.after));}history.append(ol);}
 P.render(document,$('public-list'),store.publicList(publicLang),publicLang,ui,(card,v)=>store.publicFiles(v.project_id,publicLang).forEach(({meta,file})=>fileView(card,meta,file,null)));
}
function select(id){epoch++;fileBusy=false;selected=id||null;const r=record();draft=r?clone(r.content):null;projectId=r?.projectId||null;pendingFiles.clear();dirty=false;notice='';render();}
function abandon(){return !dirty||confirm(m('discard'));}
function run(action){try{updateFields();const r=record(), note=$('review-note')?.value||'';let content=null;if(['create','save'].includes(action)){content=C.validateContent(draft);for(const meta of content.attachments){const f=pendingFiles.get(meta.id);if(f){store.registerFile(role,projectId,meta,f);pendingFiles.delete(meta.id);}}}
 const saved=store.change(role,{requestId:uuid(),action,projectId,id:r?.id||null,version:r?.version||0,content,note:action==='return'?note:''});select(saved.id);notice='saved';render();}catch(e){notice='failed';render();}}
 $('ui').onchange=()=>{updateFields();ui=$('ui').value;render();};
 $('language').onchange=()=>{updateFields();lang=$('language').value;render();};
 $('public-language').onchange=()=>{updateFields();publicLang=$('public-language').value;render();};
 $('role').onchange=()=>{if(!abandon()){$('role').value=role;return;}role=$('role').value;select(null);};
 $('records').onchange=()=>{if(!abandon()){$('records').value=selected||'';return;}select($('records').value);};
 $('new').onclick=()=>{if(!abandon())return;select(null);projectId=uuid();draft={category:'protection',phase:'listen',translations:{},attachments:[]};dirty=true;render();};
 $('form').onsubmit=e=>{e.preventDefault();if(canEdit()&&!fileBusy)run(selected?'save':'create');};
 $('remove-lang').onclick=()=>{if(!canEdit())return;delete draft.translations[lang];dirty=true;render();};
 for(const id of ['title','summary','team','result','category','phase'])$(id).addEventListener('input',()=>{updateFields();dirty=true;$('status').textContent=m('unsaved');});
 for(const kind of ['cover','document','video'])$(kind).addEventListener('change',async()=>{const file=$(kind).files[0];$(kind).value='';if(!file||!canEdit()||fileBusy)return;updateFields();const current=epoch;fileBusy=true;render();try{const meta=await C.inspectFile(file,kind,uuid());if(current!==epoch||!canEdit())return;const old=draft.attachments.slice(),items=old.filter(x=>kind!=='cover'||x.kind!=='cover');items.push(meta);let sum=items.reduce((n,x)=>n+x.bytes,0);if(items.filter(x=>x.kind==='document').length>4||items.filter(x=>x.kind==='video').length>2||sum>C.totalLimit)throw Error('file_limit');draft.attachments=items;pendingFiles.set(meta.id,file);old.filter(x=>!items.includes(x)).forEach(x=>pendingFiles.delete(x.id));dirty=true;notice='';}catch{if(current===epoch)notice='failed';}finally{if(current===epoch){fileBusy=false;render();}}});
 render();
})();
