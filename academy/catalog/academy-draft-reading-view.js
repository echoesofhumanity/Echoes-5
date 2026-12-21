(function(){'use strict';
 const api=window.EchoesAcademyDraftReadings,params=new URLSearchParams(location.search);
 if(!api||params.get('program')!==api.programId)return;
 const labels={
 en:['Draft course readings','Drafts awaiting expert review. Enrollment, video lessons, grading and certificates are not enabled.','Choose a reading','This text is not yet available in the selected language.','Readings could not be loaded.','Try again','Open draft readings','Loading draft readings…','Draft reading'],
 tr:['Taslak ders metinleri','Uzman incelemesi bekleyen taslaklar. Kayıt, video ders, notlandırma ve sertifika etkin değil.','Ders metni seçin','Bu metin seçilen dilde henüz hazır değil.','Ders metinleri yüklenemedi.','Yeniden dene','Taslak ders metinlerini aç','Taslak metinler yükleniyor…','Taslak ders metni'],
 ru:['Черновики учебных текстов','Черновики ожидают экспертной проверки. Запись, видеоуроки, оценивание и сертификаты не включены.','Выберите текст','Этот текст пока недоступен на выбранном языке.','Не удалось загрузить учебные тексты.','Повторить','Открыть черновики текстов','Загрузка черновиков…','Черновик учебного текста'],
 de:['Entwürfe der Unterrichtstexte','Entwürfe warten auf fachliche Prüfung. Anmeldung, Videounterricht, Benotung und Zertifikate sind nicht aktiviert.','Unterrichtstext wählen','Dieser Text ist in der gewählten Sprache noch nicht verfügbar.','Unterrichtstexte konnten nicht geladen werden.','Erneut versuchen','Textentwürfe öffnen','Textentwürfe werden geladen…','Entwurf eines Unterrichtstextes'],
 es:['Borradores de lecturas','Borradores pendientes de revisión experta. La inscripción, las clases en vídeo, las calificaciones y los certificados no están habilitados.','Elige una lectura','Este texto aún no está disponible en el idioma seleccionado.','No se pudieron cargar las lecturas.','Reintentar','Abrir borradores de lecturas','Cargando borradores…','Borrador de lectura'],
 fr:['Brouillons des textes de cours','Brouillons en attente d’une expertise. Les inscriptions, cours vidéo, notes et certificats ne sont pas activés.','Choisir une lecture','Ce texte n’est pas encore disponible dans la langue sélectionnée.','Impossible de charger les textes.','Réessayer','Ouvrir les brouillons des textes','Chargement des brouillons…','Brouillon de cours'],
 pt:['Rascunhos dos textos das aulas','Rascunhos aguardando revisão especializada. Inscrições, videoaulas, notas e certificados não estão ativados.','Escolha uma leitura','Este texto ainda não está disponível no idioma selecionado.','Não foi possível carregar os textos.','Tentar novamente','Abrir rascunhos dos textos','Carregando rascunhos…','Rascunho de leitura'],
 zh:['课程阅读草稿','草稿尚待专家审核。报名、视频课程、评分及证书功能均未启用。','选择阅读材料','所选语言的正文尚未准备就绪。','无法加载阅读材料。','重试','打开阅读草稿','正在加载阅读草稿…','阅读草稿'],
 ar:['مسودات نصوص الدروس','مسودات تنتظر مراجعة الخبراء. التسجيل ودروس الفيديو والتقييم والشهادات غير مفعّلة.','اختر نص الدرس','هذا النص غير متاح بعد باللغة المختارة.','تعذر تحميل نصوص الدروس.','إعادة المحاولة','فتح مسودات نصوص الدروس','جارٍ تحميل المسودات…','مسودة نص الدرس']
 };
 const exerciseLabels={
 en:['Case studies','Weekly questions','Final questions','Draft questions for review only. No submission, grading, progress record or certificate.'],
 tr:['Vaka çalışmaları','Haftalık sorular','Final soruları','Yalnız inceleme için taslak sorular. Yanıt gönderimi, notlandırma, ilerleme kaydı veya sertifika yok.'],
 ru:['Разбор ситуаций','Еженедельные вопросы','Итоговые вопросы','Только черновики для проверки. Отправка ответов, оценивание, запись прогресса и сертификаты недоступны.'],
 de:['Fallbeispiele','Wöchentliche Fragen','Abschlussfragen','Nur Fragenentwürfe zur Prüfung. Keine Antwortabgabe, Benotung, Fortschrittsspeicherung oder Zertifikate.'],
 es:['Casos prácticos','Preguntas semanales','Preguntas finales','Solo borradores para revisión. Sin envío de respuestas, calificaciones, registro de progreso ni certificados.'],
 fr:['Études de cas','Questions hebdomadaires','Questions finales','Brouillons pour révision uniquement. Aucun envoi de réponses, notation, suivi enregistré ou certificat.'],
 pt:['Estudos de caso','Perguntas semanais','Perguntas finais','Apenas rascunhos para revisão. Sem envio de respostas, notas, registro de progresso ou certificados.'],
 zh:['案例研习','每周问题','期末问题','仅供审核的问题草稿。不提交答案、不评分、不记录学习进度，也不颁发证书。'],
 ar:['دراسات الحالة','الأسئلة الأسبوعية','الأسئلة النهائية','مسودات للمراجعة فقط. لا إرسال للإجابات ولا تقييم ولا حفظ للتقدم ولا شهادات.']
 };
 const language=()=>{const code=(document.documentElement.lang||'en').toLowerCase().split('-')[0];return labels[code]?code:'en';};
 function observe(render){document.addEventListener('echoes:language-change',render);if(typeof MutationObserver!=='undefined')new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});}
 if(!document.getElementById('readingList')){
  const grid=document.querySelector('.grid');if(!grid)return;
  const section=document.createElement('section'),heading=document.createElement('h2'),notice=document.createElement('p'),link=document.createElement('a');section.className='panel';link.href='academy-learning-lab.html?program='+api.programId+'&materials=draft';section.append(heading,notice,link);grid.append(section);
  const render=()=>{const l=labels[language()];heading.textContent=l[0];notice.textContent=l[1];link.textContent=l[6];};observe(render);render();return;
 }
 if(params.get('materials')!=='draft')return;
 const host=document.getElementById('readingList').parentElement;
 const section=document.createElement('section'),heading=document.createElement('h3'),notice=document.createElement('p'),label=document.createElement('label'),select=document.createElement('select'),message=document.createElement('p'),body=document.createElement('div'),retry=document.createElement('button');
 section.id='academy-draft-readings';select.id='academy-draft-reading-choice';label.htmlFor=select.id;message.setAttribute('role','status');body.style.whiteSpace='pre-wrap';body.style.overflowWrap='anywhere';body.style.maxWidth='68ch';retry.type='button';retry.hidden=true;section.append(heading,notice,label,select,message,body,retry);host.append(section);
 const practiceTitle=document.getElementById('practiceTitle'),practiceHost=practiceTitle?.parentElement;
 let exerciseArea=null;
 if(practiceHost){
  // This draft route replaces the unrelated sample exercise, not its engine.
  practiceHost.querySelectorAll('.practice-choices,#practiceCheck,#practiceFeedback,#practiceSafety').forEach(node=>node.hidden=true);
  exerciseArea=document.createElement('section');exerciseArea.id='academy-draft-exercises';practiceHost.append(exerciseArea);
 }
 function renderExercises(selected,code){
  if(!exerciseArea)return;exerciseArea.replaceChildren();exerciseArea.lang=code;exerciseArea.dir=code==='ar'?'rtl':'ltr';
  const l=exerciseLabels[code],notice=document.createElement('p');notice.textContent=l[3];exerciseArea.append(notice);
  if(!data||loading||failed)return;
  for(const [index,kind] of ['cases','weekly','final'].entries()){
   const result=api.exercises(data,selected,kind,code);if(!result)continue;
   const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent=l[index]+(result.available?' · '+result.items.length:'');details.append(summary);
   if(!result.available){const missing=document.createElement('p');missing.textContent=labels[code][3];details.append(missing);}
   for(const item of result.items){const article=document.createElement('article'),question=document.createElement('p'),options=document.createElement('ul');question.textContent=item.id+' · '+item.prompt;for(const option of item.options){const li=document.createElement('li');li.textContent=option;options.append(li);}article.append(question,options);details.append(article);}
   exerciseArea.append(details);
  }
 }
 let data=null,loading=false,failed=false;
 function render(){const code=language(),l=labels[code];section.lang=code;section.dir=code==='ar'?'rtl':'ltr';heading.textContent=l[0];notice.textContent=l[1];label.textContent=l[2];retry.textContent=l[5];select.disabled=!data||loading;body.replaceChildren();renderExercises(select.value||data?.lessons[0]?.id,code);
  if(loading){message.textContent=l[7];return;}if(failed){message.textContent=l[4];return;}if(!data)return;
  const selected=select.value||data.lessons[0].id;select.replaceChildren();for(const lesson of data.lessons){const option=document.createElement('option');option.value=lesson.id;option.textContent=lesson.id.match(/w\d+-l\d+$/)[0]+' · '+lesson.title_i18n[code];select.append(option);}select.value=selected;
  const reading=api.reading(data,selected,code);if(!reading)return;message.textContent=reading.text?l[8]:l[3];
  if(reading.text){const title=document.createElement('h4'),text=document.createElement('p');title.textContent=reading.title;text.textContent=reading.text;body.append(title,text);}
 }
 async function load(){if(loading)return;loading=true;failed=false;retry.hidden=true;render();const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{const response=await fetch('academy/catalog/conscious-parenting-draft-readings.json',{cache:'no-store',credentials:'omit',signal:controller.signal});if(!response.ok)throw Error('reading catalog');const next=api.validate(await response.json());data=next;}catch{failed=true;retry.hidden=false;}finally{clearTimeout(timer);loading=false;render();}
 }
 select.addEventListener('change',render);retry.addEventListener('click',load);observe(render);load();
})();
