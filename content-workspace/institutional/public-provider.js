/* The sole anonymous P03 projection. Separate opt-in; no cookie, bearer token or secret. */
(function(root){'use strict';
const endpoint='https://ymxpbkviadypsvahrqwt.supabase.co/rest/v1/eoh_stage_public_institutional';
function create({publishableKey,fetch:transport=root.fetch}={}){
 if(!/^sb_publishable_[\w-]{10,}$/.test(publishableKey||''))throw Error('Invalid staging publishable key');
 return Object.freeze({async load(page,language){const contract=root.EchoesInstitutional;contract.scope(page,language);const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{const url=endpoint+'?select=id,page,language,status,version,fields&page=eq.'+page+'&language=eq.'+language+'&limit=2';
 const r=await transport(url,{method:'GET',headers:{apikey:publishableKey,Accept:'application/json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
 if(!r.ok)throw Error('Public institutional projection rejected');const rows=await r.json();if(!Array.isArray(rows)||rows.length>1)throw Error('Invalid public projection cardinality');if(!rows.length)return null;contract.publication(rows[0],page,language);return rows[0];
 }finally{clearTimeout(timer);}}});
}
root.EchoesInstitutionalStagingPublic=Object.freeze({create});
const config=root.EchoesHomeCardConfig;if(config?.institutionalReaderEnabled===true){try{root.EchoesInstitutionalPublicProvider=create({publishableKey:config.publishableKey});}catch(_){/* Disabled safely. */}}
})(typeof window==='undefined'?globalThis:window);
