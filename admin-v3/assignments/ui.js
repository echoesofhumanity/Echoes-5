(function(){'use strict';
const $=id=>document.getElementById(id),api=window.EchoesEmbeddedSession,C=window.EchoesSalkimAppointments,L=window.EchoesAssignmentsLocale;
const requested=new URLSearchParams(location.search).get('lang')||navigator.language.split('-')[0];
let lang=Object.hasOwn(L,requested)?requested:'en',t=L[lang];
const prefs=window.EchoesAdminLocale,languageSelector=$('assignmentLanguage');
function applyLanguage(){
 document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
 for(const el of document.querySelectorAll('[data-t]'))el.textContent=t[el.dataset.t];
 if(languageSelector){languageSelector.value=lang;languageSelector.setAttribute('aria-label',prefs?.t('Language',lang)||'Language');$('assignmentLanguageText').textContent=prefs?.t('Language',lang)||'Language';}
}
if(languageSelector&&prefs)prefs.fillSelector(languageSelector,lang);
applyLanguage();
const names={radio:'Echoes Radio',tv:'Echoes TV',academy:'Echoes Academy',media:'Echoes Media',market:'Echoes Market',collection:'Echoes Collection',citizenship:'Digital Citizenship',humanitarian:'Humanitarian Action',social:'Social Media',stories:'Stories',literature:'Literature',partners:'Partners',nexus:'Nexus',institutional:'Institutional Content',projects:'Echoes Projects',volunteers:'Volunteers',recognition:'Echo of the Month / Year',creator:'Creator Portal',digital_economy:'EC Digital Economy',library:'Digital Library',governance:'Governance',meetings:'Meeting Room',contact:'Contact'};
let view=null,busy=false,uncertain=false,drafts=null,draftActor=null;
const el=(tag,txt,host,cls)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;if(host)host.append(n);return n};
function status(message,error=false){$('status').textContent=message;$('status').className=error?'error':''}
function options(node,items,chosen){node.replaceChildren();for(const [id,label] of items){const o=el('option',label,node);o.value=id}if(items.some(x=>x[0]===chosen))node.value=chosen}
const name=id=>view?.people.find(x=>x.actor===id)?.label||view?.central?.accounts.find(x=>x.actor===id)?.label||view?.candidates.find(x=>x.actor===id)?.label||id?.slice(-8)||'—';
function fields(saved=null){
 if(view?.role!=='department_admin')return;
 const dept=$('department').value,replace=$('operation').value==='replace',cl=view.clusters.filter(c=>c.department===dept&&!view.proposals.some(p=>p.state==='pending'&&p.cluster_id===c.id));
 options($('cluster'),cl.map(x=>[x.id,x.title]),saved?.cluster||$('cluster').value);
 $('existing-label').hidden=!replace;$('title-label').hidden=replace;$('name').disabled=replace;$('name').required=!replace;
 const old=cl.find(c=>c.id===$('cluster').value);
 const candidates=view.candidates.filter(c=>c.department===dept&&(!replace||c.actor!==old?.leader));
 options($('leader'),candidates.map(x=>[x.actor,x.label]),saved?.leader||$('leader').value);
 $('send').disabled=busy||uncertain||!candidates.length||(replace&&!old);
}
function rememberProposal(){if(view?.role!=='department_admin'||!drafts)return;drafts.put('proposal',{department:$('department').value,operation:$('operation').value,cluster:$('cluster').value,leader:$('leader').value,name:$('name').value});}
function render(){
 let restored=null;
 if(view&&draftActor!==view.actor){draftActor=view.actor;drafts=window.EchoesFormState?.scope(view.actor,'assignments/'+(view.role==='super_admin'?'super':'department'));if(view.role==='department_admin')restored=drafts?.get('proposal')||{};}
 const allowed=!!view&&view.role!=='none';window.EchoesCentralAdminUI.render(view,{busy,uncertain,submit,navigate:id=>api.assignmentPanel(id),canNavigate:typeof api?.assignmentPanel==='function',lang,name});$('submit-panel').hidden=view?.role!=='department_admin';$('queue-panel').hidden=!allowed;$('clusters-panel').hidden=!allowed;$('role').textContent=allowed?t[view.role==='super_admin'?'super':'manager']:'';
 $('queue').replaceChildren();$('clusters').replaceChildren();if(!allowed)return;
 if(view.role==='department_admin'){options($('department'),view.departments.map(d=>[d,names[d]||d]),restored?.department||$('department').value);if(restored){if(['create','replace'].includes(restored.operation))$('operation').value=restored.operation;$('name').value=restored.name||'';}fields(restored)}
 if(!view.proposals.length)el('p',t.empty,$('queue'));
 for(const p of view.proposals){
  const card=el('article','',$('queue'));el('strong',p.title+' · '+(names[p.department]||p.department),card);el('p',t[p.operation]+' · '+t[p.state],card,'state');el('p',t.leader+': '+name(p.proposed_lead),card);el('p',t.submittedBy+': '+name(p.proposer),card);
  if(p.reviewer)el('p',t.reviewedBy+': '+name(p.reviewer),card);
  if(p.reason)el('p',t.reason+': '+p.reason,card);
  if(p.state==='pending'&&((view.role==='super_admin'&&p.proposer!==view.actor&&p.proposed_lead!==view.actor)||(view.role==='department_admin'&&p.proposer===view.actor))){
   const controls=el('div','',card,'actions');
   if(view.role==='super_admin'){
    const label=el('label',t.reason,card),reason=el('textarea','',label);reason.maxLength=500;reason.rows=2;reason.disabled=busy||uncertain;const reviewKey='decision/'+p.id;reason.value=drafts?.get(reviewKey)?.reason||'';
    const a=el('button',t.approve,controls);a.type='button';a.disabled=busy||uncertain;a.onclick=()=>submit('decide',{id:p.id,decision:'approved',reason:reason.value.trim()||null},reviewKey);
    const r=el('button',t.reject,controls,'secondary');r.type='button';r.disabled=busy||uncertain||!reason.value.trim();reason.oninput=()=>{drafts?.put(reviewKey,{reason:reason.value});r.disabled=busy||uncertain||!reason.value.trim()};r.onclick=()=>submit('decide',{id:p.id,decision:'rejected',reason:reason.value.trim()},reviewKey);
   }else{const w=el('button',t.withdraw,controls,'secondary');w.type='button';w.disabled=busy||uncertain;w.onclick=()=>submit('decide',{id:p.id,decision:'withdrawn',reason:null});}
  }
 }
 if(!view.clusters.length)el('p',t.empty,$('clusters'));
 for(const c of view.clusters){const card=el('article','',$('clusters'));el('strong',c.title+' · '+(names[c.department]||c.department),card);el('p',t.leader+': '+name(c.leader)+' · '+t.version+' '+c.version+' · '+window.EchoesCentralAdminUI.words(lang)[c.active?'active':'suspended'],card);if(c.work){el('p',c.work.linked?t.linked:t.unlinked,card);el('p',[t.pendingApplications+': '+c.work.pending_applications,t.activeMembers+': '+c.work.active_members,t.openTasks+': '+c.work.open_tasks,t.completedTasks+': '+c.work.completed_tasks].join(' · '),card)}}
}
async function refresh(){if(busy||!api)return;busy=true;$('refresh').disabled=true;if(languageSelector)languageSelector.disabled=true;try{const who=api.who();if(!who)throw Error();view=C.safeSnapshot(await api.snapshot(),who.actor);uncertain=false;status(view.role==='none'?t.denied:'')}catch{view=null;status(t.unavailable,true)}finally{busy=false;$('refresh').disabled=false;if(languageSelector)languageSelector.disabled=false;render()}}
async function submit(op,input,draftKey=null){
 if(busy||uncertain||!view||!api?.writable)return;
 try{C.request(view,op,input)}catch{status(t.denied,true);return}
 busy=true;uncertain=true;$('refresh').disabled=true;if(languageSelector)languageSelector.disabled=true;render();
 try{await api.change(op,input);view=C.safeSnapshot(await api.snapshot(),api.who()?.actor);uncertain=false;if(draftKey)drafts?.drop(draftKey);if(op==='submit'){$('name').value='';drafts?.drop('proposal')}status(t.saved)}
 catch{status(t.unavailable,true);if(!api.who())view=null}
 finally{busy=false;$('refresh').disabled=false;if(languageSelector)languageSelector.disabled=false;render()}
}
$('department').onchange=$('operation').onchange=$('cluster').onchange=()=>{fields();rememberProposal()};$('leader').onchange=rememberProposal;$('name').oninput=rememberProposal;
$('submit').onsubmit=e=>{e.preventDefault();if(!view)return;const operation=$('operation').value,c=view.clusters.find(c=>c.id===$('cluster').value);submit('submit',{id:crypto.randomUUID(),department:$('department').value,operation,cluster:operation==='replace'?c?.id:crypto.randomUUID(),title:operation==='replace'?c?.title:$('name').value.trim(),lead:$('leader').value,version:operation==='replace'?c?.version:0})};
if(languageSelector&&prefs)languageSelector.addEventListener('change',()=>{
 const next=languageSelector.value;if(busy||!Object.hasOwn(L,next)){languageSelector.value=lang;return;}
 // Existing field drafts and the current verified snapshot are retained; no RPC or navigation.
 rememberProposal();const key=Object.keys(t).find(k=>t[k]===$('status').textContent);
 lang=next;t=L[lang];prefs.store(lang);applyLanguage();if(key)status(t[key],$('status').className==='error');render();
});
$('refresh').onclick=refresh;if(api)refresh();else{status(t.denied,true);$('refresh').disabled=true}
})();
