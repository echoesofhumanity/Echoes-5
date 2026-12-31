(function(){'use strict';
const $=id=>document.getElementById(id), db=window.db, api=window.EchoesVolunteerServer,L=window.EchoesApplicantLabels;
const names={en:'English',tr:'Türkçe',ru:'Русский',de:'Deutsch',es:'Español',fr:'Français',pt:'Português',zh:'简体中文',ar:'العربية'};
const prefs=window.EchoesFormState;
let locale=prefs?.getLanguage('en')||'en',generation=0,actor=null,view=null,client=null,busy=false,state='checking',authAvailable=false;

const t=k=>L[locale][k]||k;
function language(){
 document.documentElement.lang=locale;document.documentElement.dir=locale==='ar'?'rtl':'ltr';document.title='Echoes of Humanity · '+t('heading');
 document.querySelectorAll('[data-app]').forEach(x=>x.textContent=t(x.dataset.app));
 $('gateStatus').textContent=t(state);$('language').value=locale;
}
for(const [code,name] of Object.entries(names)){$('language').add(new Option(name,code))}
$('language').addEventListener('change',()=>{locale=$('language').value;prefs?.setLanguage(locale);language()});
function clear(next='checking'){
 generation++;view?.close();client?.close();view=null;client=null;actor=null;state=next;
 $('workspace').hidden=true;$('workspace').replaceChildren();$('controls').hidden=true;$('gate').hidden=false;$('gateLanguage').hidden=false;
 $('login').hidden=true;$('gateExit').hidden=!authAvailable;$('password').value='';language();
 return generation;
}
function fail(next='denied'){clear(next)}
async function check(){
 const g=clear();if(!db||!api)return fail('closed');
 try{
  const intake=await api.availability(db);if(g!==generation)return;
  if(!intake.workspace_available){state='closed';language();return}
  const r=await db.auth.getSession();if(g!==generation)return;if(r.error)throw Error();
  authAvailable=!!r.data?.session;$('gateExit').hidden=!authAvailable;
  if(!authAvailable){state=intake.intake_open?'ready':'paused';language();$('login').hidden=false;return}
  const u=await db.auth.getUser();if(g!==generation)return;if(u.error||!u.data?.user||u.data.user.id!==r.data.session.user.id)throw Error();
  const next=await api.open(db,'applicant');if(g!==generation){next.close();return}
  actor=next.who().actor;client=next;locale=prefs?.getLanguage(locale)||locale;language();view=window.EchoesVolunteerView.start(next,()=>{if(g===generation)fail()},locale,l=>{locale=l;language()});
  $('gate').hidden=true;$('gateLanguage').hidden=true;$('controls').hidden=false;
 }catch{if(g===generation)fail()}
}
$('login').addEventListener('submit',async e=>{
 e.preventDefault();if(busy||$('login').hidden)return;
 busy=true;$('signIn').disabled=true;const g=generation;
 try{
  const v=await api.availability(db);if(g!==generation)return;if(!v.workspace_available){fail('closed');return}
  const email=$('email').value.trim(),password=$('password').value;$('password').value='';
  const r=await db.auth.signInWithPassword({email,password});if(r.error||!r.data?.session)throw Error();
  authAvailable=true;$('email').value='';if(g===generation)await check();
 }catch{if(g===generation){state='failed';language()}}
 finally{busy=false;$('signIn').disabled=false}
});
async function logout(){prefs?.clear();clear();try{const r=await db.auth.signOut();if(r.error)throw Error();authAvailable=false;await check()}catch{fail()}}
$('recheck').addEventListener('click',()=>{if(!busy)check()});$('gateExit').addEventListener('click',logout);$('logout').addEventListener('click',logout);
if(db?.auth){
 db.auth.onAuthStateChange((event,s)=>{
  if(event==='SIGNED_OUT'||(actor&&s?.user?.id!==actor)){prefs?.clear();authAvailable=false;clear();if(!busy)setTimeout(check,0)}
  else if(actor&&['USER_UPDATED','TOKEN_REFRESHED'].includes(event)){clear();if(!busy)setTimeout(check,0)}
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(!busy)clear()}else if(!busy)check()});
 window.addEventListener('pagehide',()=>clear());window.addEventListener('pageshow',e=>{if(e.persisted&&!busy)check()});
}
language();check();
})();
