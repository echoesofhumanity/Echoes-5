/* Dormant unless an independently verified, anonymous About projection is supplied. */
(function(root){'use strict';if(typeof document==='undefined')return;let generation=0;
document.addEventListener('echoes:language-change',()=>{generation++;});
document.addEventListener('echoes:page-translated',async event=>{if(event.detail?.page!=='about')return;const language=event.detail.language,current=++generation,provider=root.EchoesAboutPublicProvider;if(!provider)return;try{const record=await provider.load(language);if(current!==generation||document.documentElement.lang!==language)return;const fields=root.EchoesAboutContent.publication(record,language);if(fields)root.EchoesAboutContent.apply(document,fields,language);}catch(_){/* Retain the freshly translated bundled baseline; never publish a partial record. */}});
})(typeof window==='undefined'?globalThis:window);
