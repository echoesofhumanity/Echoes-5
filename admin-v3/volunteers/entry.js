(function(){'use strict';
const $=id=>document.getElementById(id),db=window.db,api=window.EchoesVolunteerServer;
let generation=0,view=null,session=null,actor=null;
function revoke(message='Salkım yetkin doğrulanamadı.'){
 generation++;view?.close();session?.close();view=null;session=null;actor=null;
 $('adminReturn').hidden=true;$('workspace').hidden=true;$('workspace').replaceChildren();$('volunteerControls').hidden=true;$('volunteerGate').hidden=false;$('gateStatus').textContent=message;
}
async function logout(){window.EchoesFormState?.clear();revoke('Çıkış yapılıyor…');try{const r=await db.auth.signOut();if(r.error)throw Error();location.replace('login.html')}catch{$('gateStatus').textContent='Çıkış doğrulanamadı. Tekrar dene.'}}
$('gateExit').addEventListener('click',logout);$('logout').addEventListener('click',logout);
async function check(){
 revoke('Salkım yetkin doğrulanıyor…');const g=generation;
 if(!api||!db)return revoke();
 try{
  const s=await db.auth.getSession();if(s.error)throw Error();if(!s.data?.session){if(g===generation)location.replace('login.html');return}
  const u=await db.auth.getUser(),id=u.data?.user?.id;if(u.error||!id||s.data.session.user?.id!==id)throw Error();
  const r=await db.rpc('eoh_admin_v3_volunteers_access_state'),p=r.data;
  if(g!==generation)return;
  if(r.error||p?.contract!==1||p.actor!==id||p.workspace!=='volunteers'||p.eligible!==true||typeof p.authorized!=='boolean')throw Error();
  const l=await db.auth.mfa.getAuthenticatorAssuranceLevel();if(g!==generation)return;
  if(l.error)throw Error();if(l.data?.currentLevel==='aal1'&&p.authorized===false){location.replace('mfa.html?entry=volunteers');return}
  if(l.data?.currentLevel!=='aal2'||p.authorized!==true)throw Error();
  const next=await api.open(db,'lead');if(g!==generation){next.close();return}
  actor=id;session=next;view=window.EchoesVolunteerView.start(next,()=>{if(g===generation)revoke('Çalışma alanı doğrulanamadı. Yeniden giriş yapıp işlem durumunu kontrol et.')},window.EchoesFormState?.getLanguage('tr')||'tr');
  $('volunteerGate').hidden=true;$('volunteerControls').hidden=false;
  // A dual-role account may return to its other verified workspace, without granting it here.
  try{const [legacy,scope]=await Promise.all([db.rpc('eoh_admin_v3_access_state'),db.rpc('eoh_admin_v3_appointments_access_state')]);
   if(g!==generation)return;
   const valid=x=>!x.error&&x.data?.contract===1&&x.data.actor===id&&x.data.eligible===true&&x.data.authorized===true;
   if(valid(legacy)||valid(scope)&&scope.data.workspace==='appointments'){$('adminReturn').href=valid(legacy)?'index.html':'appointments.html';$('adminReturn').hidden=false;}
  }catch{}
 }catch{if(g===generation)revoke()}
}
if(db?.auth){
 db.auth.onAuthStateChange((event,s)=>{if(event==='SIGNED_OUT'||(actor&&s?.user?.id!==actor)){window.EchoesFormState?.clear();revoke();location.replace('login.html')}else if(actor&&['USER_UPDATED','TOKEN_REFRESHED','SIGNED_IN'].includes(event)){revoke();setTimeout(check,0)}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)revoke();else check()});
 window.addEventListener('pagehide',()=>revoke());window.addEventListener('pageshow',e=>{if(e.persisted)check()});
}
check();
})();
