(function(){'use strict';
document.addEventListener('DOMContentLoaded',async()=>{
 const auth=window.EchoesAdminAuth,exit=document.getElementById('scopeLogout');
 if(!auth)return;
 exit.addEventListener('click',()=>auth.logout().catch(()=>{}));
 try{if(await auth.protectAdminPage())await auth.reveal();}
 catch{document.getElementById('adminGateStatus').textContent='Bölüm yetkisi doğrulanamadı. Oturumu kapatıp tekrar deneyin.';}
});
})();
