/* Local message preparation. No transport, URL submission, storage or delivery claim. */
(() => {
  'use strict';
  const copy={
    en:['Message draft','Not sent. This draft stays in this page until you leave.','Copy draft','Back to edit','Draft copied. It has not been sent.','Copy is unavailable. Select the draft text to copy it.'],
    tr:['Mesaj taslağı','Gönderilmedi. Bu taslak sayfadan ayrılana kadar yalnız bu sayfada kalır.','Taslağı kopyala','Düzenlemeye dön','Taslak kopyalandı. Gönderilmedi.','Kopyalama kullanılamıyor. Taslak metnini seçerek kopyalayabilirsiniz.'],
    ru:['Черновик сообщения','Не отправлено. Черновик остаётся только на этой странице, пока вы не уйдёте.','Копировать черновик','Вернуться к редактированию','Черновик скопирован. Он не отправлен.','Копирование недоступно. Выделите текст черновика для копирования.'],
    de:['Nachrichtenentwurf','Nicht gesendet. Der Entwurf bleibt nur auf dieser Seite, bis Sie sie verlassen.','Entwurf kopieren','Zurück zum Bearbeiten','Entwurf kopiert. Er wurde nicht gesendet.','Kopieren nicht verfügbar. Markieren Sie den Entwurf zum Kopieren.'],
    es:['Borrador del mensaje','No enviado. El borrador solo permanece en esta página hasta que salga.','Copiar borrador','Volver a editar','Borrador copiado. No se ha enviado.','No se puede copiar automáticamente. Seleccione el texto del borrador para copiarlo.'],
    fr:['Brouillon du message','Non envoyé. Ce brouillon reste uniquement sur cette page jusqu’à votre départ.','Copier le brouillon','Revenir à la modification','Brouillon copié. Il n’a pas été envoyé.','La copie automatique est indisponible. Sélectionnez le texte du brouillon pour le copier.'],
    pt:['Rascunho da mensagem','Não enviado. O rascunho permanece apenas nesta página até sair.','Copiar rascunho','Voltar a editar','Rascunho copiado. Não foi enviado.','A cópia automática está indisponível. Selecione o texto do rascunho para o copiar.'],
    zh:['消息草稿','尚未发送。草稿仅保留在此页面，离开后不再保留。','复制草稿','返回编辑','草稿已复制，尚未发送。','无法自动复制，请选择草稿文字进行复制。'],
    ar:['مسودة الرسالة','لم تُرسل. تبقى المسودة في هذه الصفحة فقط حتى تغادرها.','نسخ المسودة','العودة للتحرير','نُسخت المسودة ولم تُرسل.','النسخ التلقائي غير متاح. حدد نص المسودة لنسخه.']
  };
  let dialog, draft, notice;
  const words=()=>copy[(document.documentElement.lang||'en').split('-')[0]]||copy.en;
  function ensure(){
    if(dialog)return;
    const style=document.createElement('style');style.textContent='.contact-form fieldset{display:grid;gap:22px;min-width:0;margin:0;padding:0;border:0}#contact-draft-dialog{box-sizing:border-box;width:calc(100% - 32px);max-width:680px;max-height:85vh;overflow:auto;padding:24px;border:1px solid #64b6b7;border-radius:18px;background:#091e2b;color:#e8f6f6;font:16px/1.6 system-ui}#contact-draft-dialog::backdrop{background:#0009}#contact-draft-dialog textarea{box-sizing:border-box;width:100%;min-height:240px;padding:12px;background:#061725;color:inherit;border:1px solid #579ba5;border-radius:10px;font:inherit;resize:vertical}#contact-draft-dialog button{font:inherit;background:#143b49;color:inherit;padding:10px 14px;margin:8px;border:1px solid #70c9cb;border-radius:10px;cursor:pointer;min-height:44px}#contact-draft-dialog button:focus-visible{outline:3px solid #a9f5eb;outline-offset:3px}';document.head.append(style);
    dialog=document.createElement('dialog');dialog.id='contact-draft-dialog';dialog.setAttribute('aria-labelledby','contact-draft-title');
    const heading=document.createElement('h2');heading.id='contact-draft-title';
    notice=document.createElement('p');notice.setAttribute('role','status');
    draft=document.createElement('textarea');draft.readOnly=true;draft.dir='auto';
    const copyButton=document.createElement('button');copyButton.type='button';copyButton.dataset.draftCopy='';
    copyButton.addEventListener('click',async()=>{try {if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(draft.value);notice.textContent=words()[4];}catch(_){notice.textContent=words()[5];draft.focus();draft.select();}});
    const back=document.createElement('button');back.type='button';back.dataset.draftBack='';back.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{draft.value='';});dialog.append(heading,notice,draft,copyButton,back);document.body.append(dialog);
  }
  function translate(){
    if(!dialog)return;const t=words();dialog.dir=document.documentElement.dir||'ltr';
    dialog.querySelector('h2').textContent=t[0];draft.setAttribute('aria-label',t[0]);
    dialog.querySelector('[data-draft-copy]').textContent=t[2];dialog.querySelector('[data-draft-back]').textContent=t[3];notice.textContent=t[1];
  }
  function bind(){
    const form=document.querySelector('.contact-form');if(!form||form.dataset.draftBound)return;
    form.dataset.draftBound='true';
    form.addEventListener('submit',event=>{
      event.preventDefault();if(!form.reportValidity())return;
      ensure();translate();
      draft.value=['name','email','subject','conversation','message'].map(name=>{const field=form.querySelector('[name="'+name+'"]');const label=field.closest('label').querySelector('[data-i18n]').textContent;return label+': '+(field.tagName==='SELECT'?field.selectedOptions[0].textContent:field.value);}).join('\n\n');
      dialog.showModal();
    });
    // Install the interception before enabling the fields: no-script mode cannot submit.
    form.querySelector('fieldset').disabled=false;
  }
  document.addEventListener('echoes:layout-ready',bind);
  document.addEventListener('echoes:language-change',translate);
  if(document.readyState!=='loading')bind();else document.addEventListener('DOMContentLoaded',bind,{once:true});
})();
