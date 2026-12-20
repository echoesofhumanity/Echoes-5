'use strict';
(()=>{const c=window.EchoesCitizenshipServerConfig,b=document.getElementById('run'),r=document.getElementById('results'),origin='https://ymxpbkviadypsvahrqwt.supabase.co';
b.addEventListener('click',async()=>{b.disabled=true;r.textContent='';let passed=0,total=0;
const tests=[['Private snapshot RPC','/rest/v1/rpc/eoh_stage_citizenship_snapshot',{method:'POST',body:'{}',headers:{'Content-Type':'application/json'}},[401,403]],
...['applications','roles','profiles','submissions','documents','events'].map(table=>['Private '+table,'/rest/v1/'+table+'?select=*&limit=1',{headers:{'Accept-Profile':'eoh_stage_citizenship_private'}},[401,403,404,406]])];
try{if(!c.enabled||!/^sb_publishable_[\w-]{10,}$/.test(c.publishableKey))throw Error('disabled');
for(const [label,path,opts,codes] of tests){total++;const q=await fetch(origin+path,{...opts,headers:{apikey:c.publishableKey,Accept:'application/json',...opts.headers},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});const ok=codes.includes(q.status);if(ok)passed++;r.textContent+=(ok?'PASS ':'FAIL ')+label+' HTTP '+q.status+'\n'}r.textContent+=passed+'/'+total;}catch(e){r.textContent+='FAIL '+e.message}finally{b.disabled=false}});
})();
