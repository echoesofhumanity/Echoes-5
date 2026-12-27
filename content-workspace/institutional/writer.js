/* P03 writer only; separate opt-in; account tokens remain in memory in the staging client. */
(function(){'use strict';
const config=window.EchoesHomeCardConfig,host=document.querySelector('#institutional-server'),mainNotice=document.querySelector('#institutional-notice'),ui=document.querySelector('#ui-language'),draft=window.EchoesInstitutionalDraft,contract=window.EchoesInstitutional;
if(!host||!mainNotice||!ui||!draft)return;
const dict=window.EchoesInstitutionalServerI18n,t=k=>dict[ui.value]?.[k]??dict.tr[k],bound=new Map();
function bind(n,key,suffix=''){bound.set(n,{key,suffix});n.textContent=t(key)+(typeof suffix==='function'?suffix():suffix);return n;}
function make(tag,key,suffix=''){const n=document.createElement(tag);if(key)bind(n,key,suffix);return n;}
function labelInput(key,input){const label=make('label');label.append(make('span',key),input);return label;}
function relabel(){for(const [n,o] of bound){if(!n.isConnected){bound.delete(n);continue;}n.textContent=t(o.key)+(typeof o.suffix==='function'?o.suffix():o.suffix);}}
delete mainNotice.dataset.ui;bind(mainNotice,'draftWarning');ui.addEventListener('change',relabel);
host.replaceChildren(make('h2','heading'));
const embedded=window.parent!==window;if(embedded?!window.EchoesEmbeddedSession:config?.institutionalEnabled!==true){host.append(make('p','disabled'));return;}
let client;try{client=embedded?window.EchoesEmbeddedSession:EchoesStagingCreator.create({publishableKey:config.publishableKey,institutionalEnabled:true});}catch(_){host.append(make('p','disabled'));return;}
host.append(make('p','notice'));
const login=make('form'),email=make('input'),password=make('input'),enter=make('button','login'),logout=make('button','logout'),refresh=make('button','refresh'),save=make('button','save'),saveBottom=make('button','save'),bottomStatus=make('p'),newDraft=make('button','newDraft'),retry=make('button','retry'),state=make('p'),status=make('p'),list=make('div'),prev=make('button','previous'),next=make('button','next');
email.type='email';email.autocomplete='username';email.required=true;password.type='password';password.autocomplete='current-password';password.required=true;login.method='post';enter.type='submit';login.append(labelInput('email',email),labelInput('password',password),enter);
for(const b of [logout,refresh,save,saveBottom,newDraft,retry,prev,next])b.type='button';
state.setAttribute('role','status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
host.append(login,logout,refresh,save,newDraft,retry,state,status,list,prev,next);document.querySelector('#export').before(saveBottom,bottomStatus);
let member=null,busy=false,loading=false,pending=null,offset=0,rows=[],generation=0;const bindings=new Map();
const states={draft:'draft',review:'inReview',approved:'approved',published:'published',archived:'archived'},actions={create:'save',edit:'edit',submit:'submit',return:'return',approve:'approve',publish:'publish',withdraw:'withdraw',superseded:'superseded'};
const scope=()=>draft.scope(),scopeKey=()=>{const s=scope();return s.page+':'+s.language;},actor=()=>client.identity()?.id;
const say=(key,suffix='')=>{bind(status,key,suffix);bind(bottomStatus,key,suffix)};
function sync(){const b=bindings.get(scopeKey()),current=rows.find(r=>r.id===b?.id),stale=!!b&&!!current&&(current.version!==b.version||current.status!==b.status);
 const auth=!!member&&!!actor(),locked=busy||!!pending;login.hidden=embedded||auth;logout.hidden=embedded;enter.disabled=busy;save.disabled=!auth||!member?.can_submit||!draft.ready()||locked||loading||!!b&&(b.status!=='draft'||!draft.dirty()||stale);
 saveBottom.disabled=save.disabled;newDraft.disabled=!auth||!member?.can_submit||locked||loading||!draft.ready();logout.disabled=!auth||locked;refresh.disabled=!auth||busy||loading;retry.hidden=!pending;retry.disabled=busy||!auth||actor()!==pending?.actor;
 prev.disabled=!auth||loading||locked||offset===0;next.disabled=!auth||loading||locked||rows.length<50;
 for(const el of list.querySelectorAll('button'))el.disabled=locked||loading||!auth||el.dataset.boundary==='disabled';
 draft.lock(locked);bind(state,b?'selected':'newSelected',b?' · v'+b.version:'');}
function inspect(container,record){const fields=contract.validate(record.page,record.language,record.fields);const content=make('div');content.lang=record.language;content.dir=record.language==='ar'?'rtl':'ltr';for(const key of contract.pages[record.page].keys){const p=make('p');p.className='preview';p.append(contract.nodes(document,fields[key]));content.append(p);}container.append(content);}
function lazyInspect(record){const detail=make('details'),summary=make('summary','inspect');detail.append(summary);detail.addEventListener('toggle',()=>{if(detail.open&&detail.childNodes.length===1)inspect(detail,record);});return detail;}
function history(record,container){let historyOffset=0,hGeneration=0;const entries=make('div'),previous=make('button','previous'),following=make('button','next');previous.type=following.type='button';container.replaceChildren(entries,previous,following);
 async function read(){const g=++hGeneration,session=actor();previous.disabled=following.disabled=true;try{const events=await client.institutionalHistory(record.id,record.page,record.language,historyOffset);if(g!==hGeneration||session!==actor()||!container.isConnected)return;entries.replaceChildren();for(const e of events){const item=make('div'),title=make('p',actions[e.action],' · v'+e.resulting_version+' · '+e.created_at);item.append(title,lazyInspect(e.current_record));entries.append(item);}previous.dataset.boundary=historyOffset===0?'disabled':'';following.dataset.boundary=events.length<10?'disabled':'';sync();}catch(_){if(container.isConnected){entries.replaceChildren(make('p','historyError'));previous.dataset.boundary=following.dataset.boundary='disabled';sync();}}}
 previous.onclick=()=>{if(!previous.disabled){historyOffset=Math.max(0,historyOffset-10);read();}};following.onclick=()=>{if(!following.disabled){historyOffset+=10;read();}};read();}
function loadRow(row){if(draft.dirty()&&!window.confirm(t('replace')))return;bindings.set(row.page+':'+row.language,{id:row.id,status:row.status,version:row.version});draft.load(row);say('selected',' · v'+row.version);sync();}
function renderRows(){list.replaceChildren();if(!rows.length)list.append(make('p','empty'));for(const row of rows){const article=make('article'),heading=make('h3',states[row.status],' · v'+row.version);article.append(heading,lazyInspect(row));
 const own=row.owner_id===actor(),canSubmit=member?.can_submit===true,canReview=member?.active===true;
 if(own&&canSubmit&&row.status==='draft'){const load=make('button','load');load.type='button';load.onclick=()=>loadRow(row);article.append(load);}
 const allowed=own&&canSubmit&&row.status==='draft'?['submit']:!own&&canReview?({review:['return','approve'],approved:['publish'],published:['withdraw']}[row.status]||[]):[];
 for(const action of allowed){const b=make('button',actions[action]);b.type='button';b.onclick=()=>{if((action==='publish'&&!window.confirm(t('publishConfirm')))||(action==='withdraw'&&!window.confirm(t('withdrawConfirm'))))return;run({action,id:row.id,version:row.version,requestId:crypto.randomUUID(),page:row.page,language:row.language,data:{},actor:actor()});};article.append(b);}
 const h=make('button','history'),box=make('div');h.type='button';h.onclick=()=>history(row,box);article.append(h,box);list.append(article);}sync();relabel();}
function sessionLost(){if(!actor()){member=null;rows=[];bindings.clear();list.replaceChildren();}}
async function reload(reset=false){if(!member||!actor())return;if(reset){offset=0;rows=[];list.replaceChildren();}const s=scope(),g=++generation,session=actor();loading=true;sync();try{const result=await client.institutionalSnapshots(s.page,s.language,offset);if(g!==generation||session!==actor())return;rows=result;renderRows();}catch(_){if(g===generation){sessionLost();say('error');}}finally{if(g===generation){loading=false;sync();}}}
async function run(op){if(busy||(pending&&pending!==op)||!member||op.actor!==actor())return;const wasPending=!!pending;pending=op;busy=true;sync();try{const receipt=await client.changeInstitutional(op.action,op.id,op.version,op.requestId,op.page,op.language,op.data);
 pending=null;const key=op.page+':'+op.language,binding=bindings.get(key);
 if(op.action==='create'||op.action==='edit'){bindings.set(key,{id:receipt.id,version:receipt.version,status:receipt.status});if(scopeKey()===key)draft.clean();}
 else if(binding?.id===receipt.id)bindings.set(key,{id:receipt.id,version:receipt.version,status:receipt.status});
 say('confirmed',()=> ' · '+t(states[receipt.status])+' · v'+receipt.version);await reload(false);
 }catch(e){if(e.confirmedRejected&&!(wasPending&&[401,403].includes(e.status)))pending=null;sessionLost();say(pending?'pending':'rejectedHint');}
 finally{busy=false;sync();}}
login.onsubmit=async e=>{e.preventDefault();if(busy||embedded)return;busy=true;sync();try{const identity=await client.login(email.value,password.value);member=await client.institutionalMembership();if(!member||(!member.can_submit&&!member.active)||(pending&&identity.id!==pending.actor)){member=null;await client.logout();throw Error('Membership or pending actor mismatch');}email.value='';say('signedIn');await reload(true);}catch(_){member=null;try{if(actor())await client.logout();}catch{}say('signInFailed');}finally{password.value='';busy=false;sync();}};
save.onclick=()=>{if(save.disabled)return;try{const data=draft.get(),b=bindings.get(scopeKey());const op={action:b?'edit':'create',id:b?.id||crypto.randomUUID(),version:b?.version??null,requestId:crypto.randomUUID(),page:data.page,language:data.language,data:b?{fields:data.fields}:{...data,synthetic_confirmation:'SYNTHETIC ONLY'},actor:actor()};run(op);}catch(_){say('checkFields');}};
saveBottom.onclick=save.onclick;newDraft.onclick=()=>{if(!newDraft.disabled){bindings.delete(scopeKey());say('newSelected');sync();}};
refresh.onclick=()=>reload(false);prev.onclick=()=>{if(!prev.disabled){offset=Math.max(0,offset-50);reload(false);}};next.onclick=()=>{if(!next.disabled){offset+=50;reload(false);}};retry.onclick=()=>{if(pending)run(pending);};
logout.onclick=async()=>{if(logout.disabled)return;busy=true;generation++;loading=false;member=null;bindings.clear();rows=[];list.replaceChildren();sync();try{await client.logout();say('signedOut');}catch(_){say('logoutUnknown');}finally{busy=false;sync();}};
window.addEventListener('echoes:institutional-ready',()=>{sync();if(member&&!busy&&!pending)reload(true);});window.addEventListener('echoes:institutional-changed',sync);sync();
if(embedded){document.querySelector('a[href="../index.html"]').hidden=true;busy=true;sync();(async()=>{try{member=await client.institutionalMembership();if(!member||(!member.active&&!member.can_submit))throw Error('role');say('signedIn');await reload(true)}catch{member=null;say('signInFailed')}finally{busy=false;sync()}})()}
})();
