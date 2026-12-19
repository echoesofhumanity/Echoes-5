/* No network request without an explicitly supplied isolated public provider. */
(function(root){'use strict';if(typeof document==='undefined')return;let generation=0;
document.addEventListener('echoes:language-change',()=>generation++);
document.addEventListener('echoes:page-translated',async e=>{const {page,language}=e.detail||{},contract=root.EchoesInstitutional;if(!contract||!Object.hasOwn(contract.pages,page))return;const request=++generation,provider=root.EchoesInstitutionalPublicProvider;if(!provider)return;try{const record=await provider.load(page,language);if(generation!==request||document.documentElement.lang!==language||document.body.dataset.page!==page)return;const fields=contract.publication(record,page,language);if(fields)contract.apply(document,page,language,fields);}catch(_){/* Keep the freshly translated original baseline. */}});
})(typeof window==='undefined'?globalThis:window);
