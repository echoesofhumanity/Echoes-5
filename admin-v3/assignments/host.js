(function(){'use strict';
const button=document.getElementById('centralAppointmentButton'),dialog=document.getElementById('centralAppointmentDialog'),holder=document.getElementById('centralAppointmentFrame'),closeBtn=document.getElementById('centralAppointmentClose');
const sessionFactory=window.EchoesProductionAppointmentSession,contract=window.EchoesSalkimAppointments,db=window.db;
if(!button||!dialog||!holder||!closeBtn||!sessionFactory||!contract||!db||typeof dialog.showModal!=='function')return;
const dictionary=window.EchoesAssignmentsLocale;
const prefs=window.EchoesAdminLocale;
let lang=prefs?.getLanguage()||window.EchoesFormState?.getLanguage((navigator.language||'en').split('-')[0].toLowerCase())||'en';
const closeLabels={en:'Close',tr:'Kapat',de:'Schließen',fr:'Fermer',es:'Cerrar',pt:'Fechar',ru:'Закрыть',zh:'关闭',ar:'إغلاق'};
let s=null,frame=null,probeGeneration=0,opening=false;
const target=new URL('assignments/panel.html',location.href);
let availabilityKey='';
function updateLanguage(){
 const requested=prefs?.getLanguage()||lang;
 lang=dictionary&&Object.hasOwn(dictionary,requested)?requested:'en';
 if(dictionary?.[lang]?.title){button.textContent=dictionary[lang].title;dialog.setAttribute('aria-label',dictionary[lang].title);if(frame)frame.title=dictionary[lang].title;}
 dialog.dir=lang==='ar'?'rtl':'ltr';closeBtn.textContent=closeLabels[lang]||closeLabels.en;
 target.searchParams.set('lang',lang);target.searchParams.set('v','20270101-mobile-locale');
 if(availabilityKey)availabilityText(availabilityKey);
}
const onScopedPage=Boolean(document.getElementById('appointmentsWorkspace'));
const authorized=()=>document.documentElement.getAttribute(onScopedPage?'data-appointments-authorized':'data-admin-authorized')==='true';
const exactPanelPath=p=>p===target.pathname||p===target.pathname.replace(/\.html$/,'');
const availability=document.getElementById('appointmentUnavailable');
function availabilityText(key){availabilityKey=key;if(availability){availability.textContent=key?(prefs?.t(key)||key):'';availability.hidden=!key;}}
updateLanguage();document.addEventListener('echoes-admin-language-change',updateLanguage);

function removeFrame(){s?.close();s=null;frame=null;holder.replaceChildren();if(dialog.open)dialog.close()}
function stop(){probeGeneration++;button.hidden=true;availabilityText("Workspace not verified");removeFrame()}
async function probe(){if(!authorized()){stop();return}const g=++probeGeneration;button.hidden=true;availabilityText('Workspace checking');let temp=null;try{temp=await sessionFactory.open(db,contract);if(g===probeGeneration&&authorized()&&!dialog.open){button.hidden=false;availabilityText('')}}catch{if(g===probeGeneration)availabilityText('Workspace unavailable')}finally{temp?.close()}}
Object.defineProperty(window,'EchoesProductionAppointments',{value:Object.freeze({
 connect(caller,path,origin){
  if(!authorized()||!s?.who()||!frame||caller!==frame.contentWindow||origin!==location.origin||!exactPanelPath(path)||!dialog.open)return null;
  try{if(caller.location.origin!==location.origin||!exactPanelPath(caller.location.pathname))return null}catch{return null}
  const bound=s;
  const valid=()=>{try{return authorized()&&s===bound&&frame?.isConnected&&frame.contentWindow===caller&&dialog.open&&!!bound.who()&&caller.location.origin===location.origin&&exactPanelPath(caller.location.pathname)}catch{return false}};
  return Object.freeze({who:()=>valid()?bound.who():null,get writable(){return valid()&&bound.writable},snapshot:()=>{if(!valid())throw Error('closed');return bound.snapshot()},change:(op,input)=>{if(!valid())throw Error('closed');return bound.change(op,input)}});
 }
}),configurable:false,writable:false});
button.addEventListener('click',async()=>{
 if(!authorized()||opening||button.hidden||dialog.open)return;opening=true;button.disabled=true;const g=probeGeneration;
 try{
  const next=await sessionFactory.open(db,contract);
  if(g!==probeGeneration||!authorized()){next.close();return}
  s=next;
  frame=document.createElement('iframe');frame.title=dictionary?.[lang]?.title||'Central appointments';// Permit native submit events (including keyboard submit). The panel CSP still
  // blocks every network request and native form navigation; JS only uses the scoped parent bridge.
  frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms');
  frame.referrerPolicy='same-origin';frame.src=target.href;dialog.showModal();holder.replaceChildren(frame);
 }catch{stop()}finally{opening=false;button.disabled=false}
});
closeBtn.addEventListener('click',removeFrame);dialog.addEventListener('close',()=>{s?.close();s=null;frame=null;holder.replaceChildren()});
// No asynchronous Supabase calls inside the Auth callback; recheck after it returns.
try{db.auth.onAuthStateChange((event,session)=>{
 if(event==='SIGNED_OUT'||event==='USER_UPDATED'||(s&&s.who()?.actor!==session?.user?.id)){stop()}
 if(!dialog.open)setTimeout(probe,0);
})}catch{stop();return}
new MutationObserver(()=>{if(authorized())probe();else stop()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-admin-authorized','data-appointments-authorized']});
window.addEventListener('pagehide',stop);window.addEventListener('pageshow',e=>{if(e.persisted)probe()});
probe();
})();
