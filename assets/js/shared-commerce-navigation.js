/* Shared Academy/Media commerce links. Never writes language, cart or wallet state. */
(function(){'use strict';
 const container=document.getElementById('shared-commerce');if(!container)return;
 const words={"en":["Digital collection","Purchases are not active","My Digital Library","EC wallet"],"tr":["Dijital koleksiyon","Satın alma henüz etkin değil","Dijital Kütüphanem","EC cüzdanı"],"de":["Digitale Sammlung","Käufe sind noch nicht aktiv","Meine digitale Bibliothek","EC-Wallet"],"fr":["Collection numérique","Les achats ne sont pas encore actifs","Ma bibliothèque numérique","Portefeuille EC"],"es":["Colección digital","Las compras aún no están activas","Mi biblioteca digital","Cartera EC"],"pt":["Coleção digital","As compras ainda não estão ativas","Minha biblioteca digital","Carteira EC"],"ru":["Цифровая коллекция","Покупки пока не активны","Моя цифровая библиотека","Кошелёк EC"],"zh":["数字收藏","购买尚未启用","我的数字图书馆","EC 钱包"],"ar":["المجموعة الرقمية","الشراء غير مفعل بعد","مكتبتي الرقمية","محفظة EC"]};
 container.hidden=true;
 function selectedLanguage(){
  if(window.EchoesI18n?.getLanguage)return window.EchoesI18n.getLanguage();
  try{const saved=localStorage.getItem('echoes.language');if(saved)return saved;}catch{}
  return document.documentElement.lang||'en';
 }
 function apply(language){
  const candidate=String(language||selectedLanguage()).toLowerCase().split('-')[0],code=Object.hasOwn(words,candidate)?candidate:'en',labels=words[code];
  for(const [id,index] of [['scTitle',0],['scNote',1],['scLibrary',2],['scWallet',3],['scBrowse',0]]){const node=document.getElementById(id);if(node)node.textContent=labels[index];}
  container.lang=code;container.dir=code==='ar'?'rtl':'ltr';
 }
 apply(selectedLanguage());
 document.addEventListener('echoes:language-change',event=>apply(event.detail?.language));
 document.addEventListener('echoes:layout-ready',()=>{apply(selectedLanguage());container.hidden=false;});
})();
