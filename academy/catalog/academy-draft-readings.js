/* Existing Academy reading-area adapter. Draft text only; no enrollment or grading. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.EchoesAcademyDraftReadings=api;})(typeof window==='undefined'?null:window,function(){
 'use strict';const PROGRAM='conscious-parenting-child-safeguarding',LANGS=['en','tr','ru','de','es','fr','pt','zh','ar'];
 function validate(data){
  if(!data||data.program_id!==PROGRAM||data.status!=='draft'||data.publication_enabled!==false||data.enrollment_enabled!==false||data.credential_enabled!==false||data.review!=='pending'||!Array.isArray(data.lessons)||data.lessons.length!==32)throw Error('Invalid draft reading catalog');
  const ids=new Set();for(const lesson of data.lessons){
   if(!lesson||!/^conscious-parenting-child-safeguarding-draft-w0[1-8]-l0[1-4]$/.test(lesson.id)||ids.has(lesson.id)||!/^conscious-parenting-child-safeguarding-module-[1-3]$/.test(lesson.module_id))throw Error('Invalid draft lesson');
   ids.add(lesson.id);if(!lesson.title_i18n||!lesson.texts||!Object.hasOwn(lesson.texts,'tr'))throw Error('Missing draft text');
   for(const lang of LANGS)if(typeof lesson.title_i18n[lang]!=='string'||!lesson.title_i18n[lang].trim())throw Error('Missing draft title');
   for(const [lang,text] of Object.entries(lesson.texts))if(!LANGS.includes(lang)||typeof text!=='string'||!text.trim()||text.length>100000)throw Error('Invalid draft translation');
   if(Object.keys(lesson).some(k=>!['id','module_id','title_i18n','texts'].includes(k)))throw Error('Unexpected student projection field');
  }return data;
 }
 function reading(data,id,language){validate(data);if(!LANGS.includes(language))throw Error('Unsupported reading language');const lesson=data.lessons.find(l=>l.id===id);return lesson?{id:lesson.id,title:lesson.title_i18n[language],text:lesson.texts[language]||null,language,status:'draft'}:null;}
 return Object.freeze({validate,reading,programId:PROGRAM,languages:Object.freeze(LANGS)});
});
