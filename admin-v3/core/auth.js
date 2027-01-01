(function(){
'use strict';
const db=window.db, gate=window.EchoesAdminMfaGate;
// Static hosts may redirect login.html to an extensionless route. Identify the form, not its URL.
let loginPage=false,scopePage=false,freshLogin=false;
let ready=false,generation=0,actor=null;
const status=t=>{const e=document.getElementById(loginPage?'loginStatus':'adminGateStatus');if(e){e.textContent=t;e.classList.add('visible');}};
const loginExit=show=>{if(!loginPage)return;const e=document.getElementById('adminGateExit');if(e)e.hidden=!show;};
const hide=()=>{document.documentElement.removeAttribute('data-admin-authorized');document.documentElement.removeAttribute('data-appointments-authorized');};
const destination=s=>s.workspace==='appointments'?'appointments.html':s.workspace==='volunteers'?'volunteers.html':'index.html';
const mfaDestination=s=>s.workspace==='appointments'?'mfa.html?entry=appointments':s.workspace==='volunteers'?'mfa.html?entry=volunteers':'mfa.html';
const go=path=>location.replace(path);
const signIn=async(email,password)=>{const r=await db.auth.signInWithPassword({email,password});if(r.error)throw Error('login_failed');return r.data;};
async function getSession(){try{const r=await db.auth.getSession();return r.error?null:r.data.session||null}catch{return null}}
async function logout(){window.EchoesFormState?.clear();hide();ready=false;generation++;actor=null;const r=await db.auth.signOut();if(r.error){status('Çıkış doğrulanamadı. Tekrar deneyin.');throw Error('signout_failed')}go('login.html');}
async function check({reveal=false,freshActor=null}={}){
 const my=++generation;
 const s=gate&&db?await gate.inspect(db):{phase:'blocked'};
 if(my!==generation)return false;
 // Portal entry must start with a newly authenticated AAL1 session. Never reuse a ready AAL2 session here.
 if(freshActor!==null&&(s.phase!=='mfa'||s.actor!==freshActor)){
  hide();loginExit(false);status('Yeni yönetici oturumu doğrulanamadı. Lütfen tekrar giriş yapın.');return false;
 }
 if(s.phase==='login'){hide();loginExit(false);if(!loginPage)go('login.html');return false}
 if(s.phase==='mfa'){hide();go(mfaDestination(s));return false}
 if(s.phase!=='ready'||actor&&actor!==s.actor){hide();ready=false;loginExit(true);status('Bu oturumun yönetici erişimi doğrulanamadı. Oturumu kapatıp doğru hesapla tekrar deneyin.');return false}
 actor=s.actor;
 if(loginPage||s.workspace==='volunteers'||scopePage!==(s.workspace==='appointments')){hide();go(destination(s));return false;}
 if(reveal&&ready)document.documentElement.setAttribute(scopePage?'data-appointments-authorized':'data-admin-authorized','true');
 return true;
}
async function protectAdminPage(){hide();return check();}
async function protectLoginPage(){
 if(!db||!gate){status('Güvenli giriş yüklenemedi. Sayfayı yenileyip tekrar deneyin.');return false}
 // Opening the portal entry does not sign out or alter an existing shared Supabase session.
 // A fresh password sign-in is required before we may navigate to any MFA workspace.
 if(freshLogin){loginExit(false);return true;}
 let timer,s;
 try{s=await Promise.race([gate.inspect(db),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),12000)})]);}
 catch{status('Güvenli giriş kontrolü tamamlanamadı. Sayfayı yenileyip tekrar deneyin.');return false}
 finally{clearTimeout(timer);}
 if(s.phase==='login'){loginExit(false);return true;}
 if(s.phase==='mfa'){go(mfaDestination(s));return false}
 if(s.phase==='ready'){go(destination(s));return false}
 loginExit(true);status('Bu oturumun yönetici erişimi doğrulanamadı. Oturumu kapatıp doğru hesapla tekrar deneyin.');return false;
}
function bindLogin(){
 const form=document.getElementById('loginForm'),email=document.getElementById('email'),password=document.getElementById('password'),button=document.getElementById('loginButton');
 if(!form||!email||!password||!button)return;
 form.addEventListener('submit',async e=>{e.preventDefault();if(button.disabled)return;button.disabled=true;status('Giriş kontrol ediliyor…');try{const result=await signIn(email.value.trim(),password.value);password.value='';if(freshLogin){const id=result?.session?.user?.id;if(!id||result.user?.id!==id)throw Error('login_unconfirmed');await check({freshActor:id})}else await check()}catch{password.value='';status('Giriş başarısız. E-posta ve parolanızı kontrol edin.')}finally{button.disabled=document.getElementById('adminGateExit')?.hidden===false}});
 button.disabled=false;
 const message=document.getElementById('loginStatus');if(message){message.textContent='';message.classList.remove('visible');}
}
async function reveal(){ready=true;return check({reveal:true});}
function revoke(){hide();generation++;ready=false;actor=null;}
window.EchoesAdminAuth={getSession,login:signIn,logout,protectAdminPage,protectLoginPage,reveal};
document.addEventListener('DOMContentLoaded',async()=>{
 loginPage=Boolean(document.getElementById('loginForm'));
 freshLogin=loginPage&&new URLSearchParams(location.search).get('entry')==='portal';
 if(freshLogin){const description=document.querySelector('.login-description');if(description)description.textContent='Start a new administrator session. Password and authenticator verification are required.';window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});}
 scopePage=Boolean(document.getElementById('appointmentsWorkspace'));
 const exit=document.getElementById('adminGateExit');if(exit)exit.addEventListener('click',()=>logout().catch(()=>{}));
 if(loginPage){if(await protectLoginPage())bindLogin();return}
 if(!db||!gate)return;
 db.auth.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_OUT'||(actor&&session?.user?.id!==actor)){
   window.EchoesFormState?.clear();revoke();go('login.html');
  }else if(ready&&['TOKEN_REFRESHED','USER_UPDATED','SIGNED_IN'].includes(event)){
   hide();setTimeout(()=>check({reveal:true}),0);
  }
 });
 window.addEventListener('pagehide',hide);
 window.addEventListener('pageshow',e=>{if(e.persisted){hide();location.reload()}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();else if(ready)check({reveal:true});});
});
})();

