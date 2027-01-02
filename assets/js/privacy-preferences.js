/* Visitor storage choices. No analytics or advertising service is enabled here. */
(() => {
  'use strict';
  if (window.EchoesPrivacy) return;
  const noticeURL = new URL('../../privacy.html', document.currentScript.src);
  const noticeLabels = {"en":"Privacy notice","tr":"Gizlilik açıklaması","de":"Datenschutzhinweis","fr":"Avis de confidentialité","es":"Aviso de privacidad","pt":"Aviso de privacidade","ru":"Уведомление о конфиденциальности","zh":"隐私说明","ar":"إشعار الخصوصية"};
  const KEY = 'echoes.privacy.v1', VERSION = 1, AGE = 180 * 86400000;
  const copy = {
    en: ['Privacy choices',"We store your language and requested demo shopping functions. The optional external radio globe loads only if you allow it. This control enables no advertising or analytics.",'Necessary only','Allow external visuals','Settings','External visuals','Save choices','Close','Your choice is stored on this browser for 180 days. Declining does not delete your cart, orders or wallet. Live radio starts when you press Play; this setting controls the decorative external globe, not the broadcast.','Privacy settings'],
    tr: ['Gizlilik tercihleri',"Dil tercihinizi ve talep ettiğiniz demo alışveriş işlevlerini koruruz. Radyo sayfasındaki isteğe bağlı dış kaynaklı küre yalnızca izin verirseniz yüklenir. Bu kontrol reklam veya analiz hizmeti etkinleştirmez.",'Yalnızca gerekli','Dış görsellere izin ver','Ayarlar','Dış görseller','Tercihleri kaydet','Kapat','Tercihiniz bu tarayıcıda 180 gün saklanır. Reddetmek sepetinizi, siparişlerinizi veya cüzdanınızı silmez. Canlı radyo Oynat düğmesine basınca başlar; bu ayar yayını değil, dış kaynaktan gelen dekoratif küreyi kontrol eder.','Gizlilik ayarları'],
    de: ['Datenschutzeinstellungen',"Wir speichern Ihre Sprache und angeforderte Demo-Einkaufsfunktionen. Der optionale externe Radio-Globus lädt nur mit Ihrer Zustimmung. Diese Steuerung aktiviert weder Werbung noch Analysen.",'Nur erforderlich','Externe Grafiken erlauben','Einstellungen','Externe Grafiken','Auswahl speichern','Schließen','Ihre Auswahl wird 180 Tage in diesem Browser gespeichert. Eine Ablehnung löscht weder Warenkorb noch Bestellungen oder Guthaben. Live-Radio startet über Wiedergabe; diese Einstellung betrifft den dekorativen externen Globus, nicht die Sendung.','Datenschutzeinstellungen'],
    fr: ['Choix de confidentialité',"Nous conservons votre langue et les fonctions d’achat de démonstration demandées. Le globe radio externe facultatif ne se charge qu’avec votre accord. Ce contrôle n’active ni publicité ni mesure d’audience.",'Nécessaire uniquement','Autoriser les visuels externes','Réglages','Visuels externes','Enregistrer','Fermer','Votre choix est conservé 180 jours dans ce navigateur. Le refus ne supprime ni panier, ni commandes, ni solde. La radio démarre avec Lecture ; ce réglage concerne le globe décoratif externe, pas la diffusion.','Confidentialité'],
    es: ['Opciones de privacidad',"Conservamos su idioma y las funciones de compra de demostración solicitadas. El globo externo opcional de radio solo se carga con su permiso. Este control no activa publicidad ni análisis.",'Solo lo necesario','Permitir imágenes externas','Ajustes','Imágenes externas','Guardar preferencias','Cerrar','La elección se guarda 180 días en este navegador. Rechazar no elimina el carrito, los pedidos ni el saldo. La radio comienza al pulsar Reproducir; este ajuste controla el globo decorativo externo, no la emisión.','Privacidad'],
    pt: ['Preferências de privacidade',"Mantemos o idioma e as funções de compras de demonstração solicitadas. O globo externo opcional da rádio só é carregado com a sua autorização. Este controlo não ativa publicidade nem análises.",'Apenas necessário','Permitir elementos externos','Definições','Elementos visuais externos','Guardar preferências','Fechar','A escolha fica guardada neste navegador durante 180 dias. Recusar não elimina o carrinho, as encomendas ou o saldo. A rádio inicia com Reproduzir; esta definição controla o globo decorativo externo, não a emissão.','Privacidade'],
    ru: ['Настройки конфиденциальности',"Мы сохраняем язык и запрошенные демонстрационные функции покупок. Необязательный внешний глобус радио загружается только с вашего разрешения. Этот элемент не включает рекламу или аналитику.",'Только необходимое','Разрешить внешние изображения','Настройки','Внешние изображения','Сохранить выбор','Закрыть','Выбор хранится в этом браузере 180 дней. Отказ не удаляет корзину, заказы или баланс. Радио запускается кнопкой воспроизведения; эта настройка управляет внешним декоративным глобусом, а не трансляцией.','Конфиденциальность'],
    zh: ['隐私选择',"我们保留您的语言和主动使用的演示购物功能。可选的外部电台地球仅在您允许后加载。此控件不会启用广告或分析服务。",'仅必要功能','允许外部视觉内容','设置','外部视觉内容','保存选择','关闭','您的选择在此浏览器中保存180天。拒绝不会删除购物车、订单或钱包。直播广播在点击播放后开始；此设置仅控制外部装饰地球，不控制广播。','隐私设置'],
    ar: ['خيارات الخصوصية',"نحتفظ بلغتك ووظائف التسوق التجريبية التي تطلبها. لا تُحمّل الكرة الأرضية الخارجية الاختيارية للراديو إلا بإذنك. لا يفعّل هذا التحكم الإعلانات أو التحليلات.",'الضروري فقط','السماح بالعناصر الخارجية','الإعدادات','العناصر المرئية الخارجية','حفظ الخيارات','إغلاق','يُحفظ اختيارك في هذا المتصفح لمدة 180 يومًا. الرفض لا يحذف سلتك أو طلباتك أو رصيدك. يبدأ الراديو عند الضغط على التشغيل؛ يتحكم هذا الإعداد في الكرة الأرضية الزخرفية الخارجية وليس البث.','إعدادات الخصوصية']
  };
  const cookieLabels = {en:'Cookie settings',tr:'Çerez ayarları',ru:'Настройки файлов cookie',de:'Cookie-Einstellungen',es:'Configuración de cookies',fr:'Réglages des cookies',pt:'Definições de cookies',zh:'Cookie 设置',ar:'إعدادات ملفات تعريف الارتباط'};
  const valid = v => v && v.version === VERSION && typeof v.externalVisuals === 'boolean' && Number.isFinite(v.at) && Date.now() >= v.at && Date.now() - v.at < AGE;
  let choice = null;
  try { const raw = localStorage.getItem(KEY); if (raw !== null) { const value = JSON.parse(raw); if (valid(value)) choice = value; else localStorage.removeItem(KEY); } } catch (_) { try { localStorage.removeItem(KEY); } catch (_) {} }
  const pending = [];
  function save(permit) {
    const old = choice;
    choice = {version: VERSION, at: Date.now(), externalVisuals: permit === true};
    try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch (_) {}
    document.dispatchEvent(new CustomEvent('echoes:privacychange', {detail: {...choice}}));
    if (allowed()) pending.splice(0).forEach(resolve => resolve());
    document.getElementById('echoes-privacy-dialog')?.close();
    render();
    document.querySelector('[data-privacy-notice], [data-privacy-settings]')?.focus?.({preventScroll:true});
    // Unload previously fetched optional resources after withdrawal, keeping requested data intact.
    if (old?.externalVisuals && !choice.externalVisuals && document.querySelector('#radio-earth-stage')) location.reload();
  }
  const allowed = () => !!(valid(choice) && choice.externalVisuals);
  window.EchoesPrivacy = Object.freeze({
    allowsExternalVisuals: allowed,
    whenExternalVisualsAllowed: () => allowed() ? Promise.resolve() : new Promise(resolve => pending.push(resolve)),
    open: () => { render(); document.getElementById('echoes-privacy-dialog').showModal(); }
  });
  let host;
  function render() {
    if (!document.body) return;
    const lang = (document.documentElement.lang || 'en').split('-')[0], t = copy[lang] || copy.en;
    if (!host) {
      const style = document.createElement('style');
      style.textContent = '[data-privacy-settings]{font:inherit;color:inherit;background:transparent;border:0;padding:8px;cursor:pointer;min-height:44px}[data-privacy-settings]:focus-visible{outline:2px solid #a9f5eb;outline-offset:3px}#echoes-privacy{font:15px/1.5 system-ui,sans-serif;color:#e8f6f6}#echoes-privacy button{font:inherit;color:inherit;background:#143b49;border:1px solid #70c9cb;border-radius:10px;padding:10px 14px;cursor:pointer;min-height:44px}#echoes-privacy button:focus-visible{outline:3px solid #a9f5eb;outline-offset:3px}#echoes-privacy-banner{position:fixed;inset:auto 12px 12px;z-index:20000;background:#091e2b;border:1px solid #497d87;border-radius:16px;padding:18px;box-shadow:0 10px 45px #0008;max-height:65vh;overflow:auto}#echoes-privacy-banner p{margin:8px 0 14px}#echoes-privacy .privacy-actions{display:flex;flex-wrap:wrap;gap:10px}#echoes-privacy-dialog{background:#091e2b;color:#e8f6f6;border:1px solid #70c9cb;border-radius:18px;max-width:560px;width:calc(100% - 48px);max-height:80vh;overflow:auto;padding:22px}#echoes-privacy-dialog::backdrop{background:#0009}#echoes-privacy-open{position:fixed;inset:auto auto 10px 10px;z-index:9998;font-size:14px!important}body:has(.dock) #echoes-privacy-open{bottom:calc(128px + env(safe-area-inset-bottom, 0px))}#echoes-privacy [hidden]{display:none!important}#echoes-privacy .privacy-notice{display:inline-block;color:#a9f5eb;padding:8px 0;line-height:1.5}';
      document.head.append(style);
      host = document.createElement('div'); host.id = 'echoes-privacy'; document.body.append(host);
    }
    // Preserve an open settings dialog while changing the document language.
    for (const button of document.querySelectorAll?.('[data-privacy-settings]') || []) button.textContent = cookieLabels[lang] || cookieLabels.en;
    for (const a of document.querySelectorAll('[data-privacy-notice]')) { const url = new URL(noticeURL.href); url.searchParams.set('lang', copy[lang] ? lang : 'en'); a.href = url.href; (a.querySelector('[data-i18n]') || a).textContent = ({"en":"Privacy & cookies","tr":"Gizlilik ve çerezler","de":"Datenschutz & Cookies","fr":"Confidentialité et cookies","es":"Privacidad y cookies","pt":"Privacidade e cookies","ru":"Конфиденциальность и cookie","zh":"隐私与 Cookie","ar":"الخصوصية وملفات تعريف الارتباط"})[lang] || 'Privacy & cookies'; }
    const wasOpen = !!document.getElementById('echoes-privacy-dialog')?.open;
    host.replaceChildren(); host.dir = lang === 'ar' ? 'rtl' : 'ltr';
    const node = (tag, text, parent) => { const e = document.createElement(tag); if (text) e.textContent = text; if (parent) parent.append(e); return e; };
    const button = (label, parent, action) => { const b = node('button', label, parent); b.type = 'button'; b.addEventListener('click', action); return b; };
    const notice = parent => { const a = node('a', noticeLabels[lang] || noticeLabels.en, parent); const url = new URL(noticeURL.href); url.searchParams.set('lang', copy[lang] ? lang : 'en'); a.href = url.href; a.className = 'privacy-notice'; return a; };
    const banner = node('section', '', host); banner.id = 'echoes-privacy-banner'; banner.hidden = valid(choice); banner.setAttribute('aria-label', t[0]);
    node('strong', t[0], banner); node('p', t[1], banner);
    const actions = node('div', '', banner); actions.className = 'privacy-actions';
    button(t[2], actions, () => save(false)); button(t[3], actions, () => save(true)); button(t[4], actions, () => window.EchoesPrivacy.open()); notice(banner);
    const dialog = node('dialog', '', host); dialog.id = 'echoes-privacy-dialog'; dialog.setAttribute('aria-labelledby','echoes-privacy-heading'); node('h2',t[0],dialog).id='echoes-privacy-heading'; node('p',t[1],dialog); node('p',t[8],dialog); notice(dialog);
    const label = node('label','',dialog), check = node('input','',label); check.type='checkbox'; check.checked=allowed(); label.append(document.createTextNode(' '+t[5]));
    const controls=node('div','',dialog); controls.className='privacy-actions'; button(t[6],controls,()=>save(check.checked)); button(t[7],controls,()=>dialog.close());
    if (wasOpen) dialog.showModal();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',render,{once:true}); else render();
  document.addEventListener('echoes:layout-ready', render);
  document.addEventListener('click', event => { if (event.target?.closest?.('[data-privacy-settings]')) window.EchoesPrivacy.open(); });
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  window.addEventListener('storage', event => { if(event.key===KEY || event.key===null){const wasAllowed=allowed();try {const value=JSON.parse(event.key===null?null:event.newValue);choice=valid(value)?value:null;}catch(_){choice=null;}if(allowed()) pending.splice(0).forEach(resolve=>resolve());render(); if(wasAllowed && !allowed() && document.querySelector('#radio-earth-stage')) location.reload();}});
})();
