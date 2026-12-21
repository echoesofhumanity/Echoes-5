/* Shared Academy/Media commerce links. Never writes language, cart or wallet state. */
(function(){'use strict';
 const container=document.getElementById('shared-commerce');if(!container)return;
 const words={"en":["Digital collection","Optional paid works · DEMO","My Digital Library","EC wallet"],"tr":["Dijital koleksiyon","İsteğe bağlı ücretli eserler · DEMO","Dijital Kütüphanem","EC cüzdanı"],"de":["Digitale Sammlung","Optionale kostenpflichtige Werke · DEMO","Meine digitale Bibliothek","EC-Wallet"],"fr":["Collection numérique","Œuvres payantes facultatives · DEMO","Ma bibliothèque numérique","Portefeuille EC"],"es":["Colección digital","Obras de pago opcionales · DEMO","Mi biblioteca digital","Cartera EC"],"pt":["Coleção digital","Obras pagas opcionais · DEMO","Minha biblioteca digital","Carteira EC"],"ru":["Цифровая коллекция","Необязательные платные работы · DEMO","Моя цифровая библиотека","Кошелёк EC"],"zh":["数字收藏","可选付费作品 · DEMO","我的数字图书馆","EC 钱包"],"ar":["المجموعة الرقمية","أعمال مدفوعة اختيارية · DEMO","مكتبتي الرقمية","محفظة EC"]};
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
 function reveal(){if(document.body.dataset.page==='media'&&!document.querySelector('[data-section="section-02"] #echoes-tv-card'))return false;apply(selectedLanguage());container.hidden=false;return true;}
 document.addEventListener('echoes:layout-ready',reveal);
 if(document.body.dataset.page==='media'){const host=document.querySelector('[data-section="section-02"]');if(host&&!reveal()){const observer=new MutationObserver(()=>{if(reveal())observer.disconnect();});observer.observe(host,{childList:true,subtree:true});}}
})();
