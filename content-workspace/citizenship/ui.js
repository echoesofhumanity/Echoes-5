'use strict';
const {init,actors,languages,interests}=Citizenship, $=id=>document.getElementById(id);
let model=init(),who='a',locale='tr',seq=0;
const t=k=>CitizenL10n[locale][k]||k;
const langnames={tr:'Türkçe',en:'English',de:'Deutsch',fr:'Français',es:'Español',pt:'Português',ru:'Русский',zh:'简体中文',ar:'العربية'};
const rolekeys={a:'applicantA',b:'applicantB',r:'reviewerA',s:'reviewerB',v:'visitor'};
function el(tag,content,cls){const n=document.createElement(tag);if(content!==undefined)n.textContent=content;if(cls)n.className=cls;return n}
function append(parent,...children){parent.append(...children);return parent}
function section(parent,key){let n=el('section');append(n,el('h2',t(key)));parent.append(n);return n}
function field(parent,key,kind,value='',opts={}){let l=el('label',t(key)),n=el(kind);if(kind==='input')n.type=opts.type||'text';if(kind==='select'){for(const val of languages)n.add(new Option(langnames[val],val));}n.value=value;if(opts.max)n.maxLength=opts.max;if(opts.type==='file')n.accept='.pdf,application/pdf';append(l,n);parent.append(l);return n}
function check(parent,key,on=false){const lab=el('label',undefined,'check'),n=el('input');n.type='checkbox';n.checked=on;append(lab,n,el('span',t(key)));parent.append(lab);return n}
function action(parent,key,fn,secondary=false){const b=el('button',t(key),secondary?'secondary':'');b.type='button';b.addEventListener('click',async()=>{try{await fn()}catch(e){status(false)}});parent.append(b);return b}
function status(ok){$('status').textContent=t(ok?'success':'error');$('status').classList.toggle('error',!ok)}
function cmd(a,d){model.command(who,a,d,'ui-'+(++seq));render();status(true)}
function confirmed(a,d){if(confirm(t('confirm')))cmd(a,d)}
function tag(parent,key){parent.append(el('span',t(key),'tag'))}
function empty(parent){parent.append(el('p',t('empty'),'muted'))}
function download(owner,id){const f=model.download(who,owner,id);const u=URL.createObjectURL(new Blob([Uint8Array.from(f.bytes)],{type:'application/pdf'})),a=el('a');a.href=u;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function docs(parent,a,edit=false){if(!a.files.length&&!edit)return;append(parent,el('h3',t('files')));for(const f of a.files){const row=el('div',undefined,'record');append(row,el('p',f.name+' · '+f.size+' B'));let btns=el('div',undefined,'actions');if(a.status!=='returned'||a.owner===who)action(btns,'download',()=>download(a.owner,f.id),true);if(edit)action(btns,'remove',()=>cmd('remove',{version:a.version,id:f.id}),true);append(row,btns);append(parent,row)}if(edit){const f=field(parent,'attachment','input','',{type:'file'});action(parent,'add',async()=>{const file=f.files[0];if(!file||file.size>524288)throw Error('file');cmd('attach',{version:a.version,purpose:'profile-support',name:file.name,mime:file.type,bytes:Array.from(new Uint8Array(await file.arrayBuffer()))})})}}
function render(){
 document.documentElement.lang=locale;document.documentElement.dir=locale==='ar'?'rtl':'ltr';$('heading').textContent=t('heading');$('warning').textContent=t('warning');$('localeLabel').firstChild.textContent=t('language');$('actorLabel').firstChild.textContent=t('actor');$('back').textContent=t('back');$('reset').textContent=t('reset');
 for(const opt of $('actor').options)opt.textContent=t(rolekeys[opt.value]);
 const root=$('workspace');root.replaceChildren();const v=model.view(who);
 if(v.role==='visitor'){const s=section(root,'application');append(s,el('p',t('warning')),el('p',t('private')));return}
 if(v.role==='applicant'){
  const s=section(root,'application'),a=v.application;
  if(!a)action(s,'start',()=>cmd('start',{}));
  else {
   tag(s,a.status);if(a.note)append(s,el('p',t('note')+': '+a.note));
   if(['draft','returned'].includes(a.status)){
    const alias=field(s,'alias','input',a.alias,{max:60}),language=field(s,'language','select',a.language),reason=field(s,'reason','textarea',a.reason,{max:400});
    action(s,'save',()=>cmd('save',{version:a.version,alias:alias.value,language:language.value,reason:reason.value}));
    docs(s,a,true);const consent=check(s,'consent');action(s,'submit',()=>{if(alias.value.trim()!==a.alias||language.value!==a.language||reason.value.trim()!==a.reason)throw Error('save first');cmd('submit',{version:a.version,consent:consent.checked})});
   }else {append(s,el('p',a.alias+' · '+langnames[a.language]),el('p',a.reason));docs(s,a)}
   if(['draft','returned','submitted','approved'].includes(a.status))action(s,'withdraw',()=>confirmed('withdraw',{version:a.version}),true);
  }
  const p=v.profile;if(p){const panel=section(root,'profile');tag(panel,p.status);append(panel,el('p',t('private')));if(p.status==='active'){
   const alias=field(panel,'alias','input',p.alias,{max:60}),language=field(panel,'language','select',p.language);append(panel,el('h3',t('interests')));const cs=interests.map(k=>[k,check(panel,k,p.interests.includes(k))]);
   action(panel,'save',()=>cmd('editProfile',{version:p.version,alias:alias.value,language:language.value,interests:cs.filter(([,c])=>c.checked).map(([k])=>k)}));
   action(panel,p.directory?'hidden':'visible',()=>confirmed('directory',{version:p.version,visible:!p.directory}),true);
   const dir=section(root,'directory');v.directory.length?v.directory.forEach(p=>append(dir,el('p',p.alias+' · '+langnames[p.language]))):empty(dir);
   const n=section(root,'notices');v.notices.length?v.notices.forEach(p=>append(n,append(el('div',undefined,'record'),el('h3',p.title),el('p',p.body),el('small',langnames[p.language])))):empty(n);
   const link=el('a',t('volunteer'));link.href='../volunteers/index.html';append(panel,el('p'),link);
  }}
 }else {
  const q=section(root,'review');if(!v.queue.length)empty(q);
  for(const a of v.queue){const row=el('div',undefined,'record');append(row,el('h3',a.id+' · '+a.alias),el('p',langnames[a.language]),el('p',a.reason));tag(row,a.status);if(a.note)append(row,el('p',a.note));docs(row,a);
   if(a.status==='submitted'){const note=field(row,'note','textarea','',{max:300});const actions=el('div',undefined,'actions');for(const result of ['approved','returned','rejected'])action(actions,result,()=>confirmed('decide',{owner:a.owner,version:a.version,result,note:note.value}));append(row,actions)}append(q,row)}
  const m=section(root,'membership');if(!v.members.length)empty(m);for(const p of v.members){const row=el('div',undefined,'record');append(row,el('h3',p.alias));tag(row,p.status);if(p.reviewNote)append(row,el('p',p.reviewNote));if(['active','suspended'].includes(p.status)){const note=field(row,'note','textarea','',{max:300});action(row,p.status==='active'?'suspend':'reactivate',()=>confirmed('memberState',{owner:p.owner,version:p.version,status:p.status==='active'?'suspended':'active',note:note.value}),true)}append(m,row)}
  const ns=section(root,'notices'),language=field(ns,'language','select',locale),title=field(ns,'title','input','',{max:90}),body=field(ns,'body','textarea','',{max:1000});action(ns,'save',()=>cmd('noticeDraft',{language:language.value,title:title.value,body:body.value}));for(const n of v.notices){const row=el('div',undefined,'record');append(row,el('h3',n.title),el('p',n.body),el('small',langnames[n.language]));tag(row,n.status);if(n.author===who&&n.status==='draft')action(row,'publish',()=>confirmed('noticeState',{id:n.id,version:n.version,status:'published'}));if(n.author===who&&n.status==='published')action(row,'withdraw',()=>confirmed('noticeState',{id:n.id,version:n.version,status:'withdrawn'}),true);append(ns,row)}
 }
 const audit=section(root,'audit');if(!v.audit.length)empty(audit);else for(const e of v.audit){append(audit,el('p',e.n+' · '+(rolekeys[e.who]?t(rolekeys[e.who]):'')+' · '+t(({start:'start',save:'save',attach:'add',remove:'remove',submit:'submit',withdraw:'withdraw',decide:'review',editProfile:'profile',directory:'directory',memberState:'membership',noticeDraft:'draft',noticeState:'notices'})[e.action]),'event'))}
}
$('localeLabel').prepend(document.createTextNode(''));$('actorLabel').prepend(document.createTextNode(''));
for(const l of languages)$('locale').add(new Option(langnames[l],l));for(const a of Object.keys(actors))$('actor').add(new Option(t(rolekeys[a]),a));
$('locale').value=locale;$('actor').value=who;
$('locale').onchange=()=>{locale=$('locale').value;$('status').textContent='';render()};$('actor').onchange=()=>{who=$('actor').value;$('status').textContent='';render()};$('reset').onclick=()=>{if(confirm(t('confirm'))){model=init();seq=0;render();status(true)}};render();
