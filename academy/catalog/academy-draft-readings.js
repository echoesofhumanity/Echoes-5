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
  }
  const exercises=data.exercises;
  if(!exercises||exercises.status!=='draft'||exercises.language!=='tr'||exercises.grading_enabled!==false||Object.keys(exercises).some(k=>!['status','language','grading_enabled','cases','weekly','final'].includes(k)))throw Error('Invalid draft exercises');
  const questionIds=new Set();for(const [kind,count] of Object.entries({cases:24,weekly:32,final:16})){
   const items=exercises[kind];if(!Array.isArray(items)||items.length!==count)throw Error('Invalid exercise count');
   for(const item of items){
    if(!item||typeof item.id!=='string'||questionIds.has(item.id)||!Number.isInteger(item.week)||item.week<1||item.week>8||typeof item.prompt!=='string'||!item.prompt.trim()||!Array.isArray(item.options)||item.options.length!==3||item.options.some(s=>typeof s!=='string'||!s.trim())||Object.keys(item).some(k=>!['id','week','prompt','options'].includes(k)))throw Error('Invalid student exercise projection');
    questionIds.add(item.id);
   }
   const expected=count/8;for(let week=1;week<=8;week++)if(items.filter(q=>q.week===week).length!==expected)throw Error('Unmapped exercise week');
  }return data;
 }
 function reading(data,id,language){validate(data);if(!LANGS.includes(language))throw Error('Unsupported reading language');const lesson=data.lessons.find(l=>l.id===id);return lesson?{id:lesson.id,title:lesson.title_i18n[language],text:lesson.texts[language]||null,language,status:'draft'}:null;}
 function exercises(data,lessonId,kind,language){validate(data);if(!['cases','weekly','final'].includes(kind)||!LANGS.includes(language))throw Error('Unsupported exercise query');const lesson=data.lessons.find(l=>l.id===lessonId);if(!lesson)return null;const week=Number(lesson.id.match(/-w(\d+)-/)[1]);return {week,language,available:language===data.exercises.language,items:language===data.exercises.language?data.exercises[kind].filter(q=>q.week===week):[],gradingEnabled:false};}
 return Object.freeze({validate,reading,exercises,programId:PROGRAM,languages:Object.freeze(LANGS)});
});
