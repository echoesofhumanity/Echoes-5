(function(){
'use strict';
const db=window.db, gate=window.EchoesAdminMfaGate;
const loginPage=location.pathname.endsWith('/login.html');
let ready=false,generation=0,actor=null;
const status=t=>{const e=document.getElementById(loginPage?'loginStatus':'adminGateStatus');if(e){e.textContent=t;e.classList.add('visible');}};
const hide=()=>{document.documentElement.removeAttribute('data-admin-authorized');};
const go=path=>location.replace(path);
const signIn=async(email,password)=>{const r=await db.auth.signInWithPassword({email,password});if(r.error)throw Error('login_failed');return r.data;};
async function getSession(){try{const r=await db.auth.getSession();return r.error?null:r.data.session||null}catch{return null}}
async function logout(){hide();ready=false;generation++;actor=null;const r=await db.auth.signOut();if(r.error){status('Çıkış doğrulanamadı. Tekrar deneyin.');throw Error('signout_failed')}go('login.html');}
async function check({reveal=false}={}){
 const my=++generation;
 const s=gate&&db?await gate.inspect(db):{phase:'blocked'};
 if(my!==generation)return false;
 if(s.phase==='login'){hide();if(!loginPage)go('login.html');return false}
 if(s.phase==='mfa'){hide();go('mfa.html');return false}
 if(s.phase!=='ready'||actor&&actor!==s.actor){hide();ready=false;status('Yönetici erişimi doğrulanamadı. Oturumu kapatıp tekrar deneyin.');return false}
 actor=s.actor;
 if(loginPage){go('index.html');return false;}
 if(reveal&&ready)document.documentElement.setAttribute('data-admin-authorized','true');
 return true;
}
async function protectAdminPage(){hide();return check();}
async function protectLoginPage(){
 if(!db||!gate){status('Güvenli giriş şu an kullanılamıyor.');return false}
 const s=await gate.inspect(db);
 if(s.phase==='login')return true;
 if(s.phase==='mfa'){go('mfa.html');return false}
 if(s.phase==='ready'){go('index.html');return false}
 status('Yönetici erişimi doğrulanamadı. Oturumu kapatıp tekrar deneyin.');return false;
}
function bindLogin(){
 const form=document.getElementById('loginForm'),email=document.getElementById('email'),password=document.getElementById('password'),button=document.getElementById('loginButton');
 if(!form||!email||!password||!button)return;
 form.addEventListener('submit',async e=>{e.preventDefault();button.disabled=true;try{await signIn(email.value.trim(),password.value);password.value='';await check()}catch{status('Giriş başarısız. Bilgilerinizi kontrol edin.')}finally{button.disabled=false}});
}
async function reveal(){ready=true;return check({reveal:true});}
function revoke(){hide();generation++;ready=false;actor=null;}
window.EchoesAdminAuth={getSession,login:signIn,logout,protectAdminPage,protectLoginPage,reveal};
document.addEventListener('DOMContentLoaded',async()=>{
 const exit=document.getElementById('adminGateExit');if(exit)exit.addEventListener('click',()=>logout().catch(()=>{}));
 if(loginPage){if(await protectLoginPage())bindLogin();return}
 if(!db||!gate)return;
 db.auth.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_OUT'||(actor&&session?.user?.id!==actor)){
   revoke();go('login.html');
  }else if(ready&&['TOKEN_REFRESHED','USER_UPDATED','SIGNED_IN'].includes(event)){
   hide();setTimeout(()=>check({reveal:true}),0);
  }
 });
 window.addEventListener('pagehide',hide);
 window.addEventListener('pageshow',e=>{if(e.persisted){hide();location.reload()}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();else if(ready)check({reveal:true});});
});
})();
