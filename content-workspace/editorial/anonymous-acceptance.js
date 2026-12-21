'use strict';
const cfg=globalThis.EOH_EDITORIAL_CONFIG,host='https://ymxpbkviadypsvahrqwt.supabase.co',$=x=>document.getElementById(x);
const tests=[
 ...['P23','P24','P25'].flatMap(ch=>['tr','en','de','fr','es','pt','ru','zh','ar'].map(lang=>({name:ch+' '+lang,path:'/rest/v1/rpc/eoh_stage_editorial_read',data:{p_channel:ch,p_language:lang},expect:[200],verify:true}))),
 {name:'P21 public denied by empty projection',path:'/rest/v1/rpc/eoh_stage_editorial_read',data:{p_channel:'P21',p_language:'en'},expect:[200],verify:true},
 {name:'snapshot denied',path:'/rest/v1/rpc/eoh_stage_editorial_snapshot',data:{},expect:[401,403]},
 {name:'mutation denied',path:'/rest/v1/rpc/eoh_stage_editorial_change',data:{p_op:'invalid.test',p_request:'be210000-0000-4000-8000-000000000099',p_data:{}},expect:[401,403]},
 {name:'handoff denied',path:'/rest/v1/rpc/eoh_stage_editorial_handoff',data:{p_entry:'be210000-0000-4000-8000-000000000098',p_version:1},expect:[401,403]},
 ...['entries','social_slots','honours','events','replays'].map(name=>({name:'private '+name,path:'/rest/v1/'+name+'?select=*&limit=1',schema:'eoh_stage_editorial_private',expect:[401,403,406]}))
];
$('run').disabled=!(cfg.enabled&&cfg.origin===host&&cfg.key.startsWith('sb_publishable_'));
$('run').onclick=async()=>{$('run').disabled=true;$('checks').replaceChildren();$('result').textContent='';let n=0;for(const c of tests){let label;try{const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);let r;try{r=await fetch(host+c.path,{method:c.data?'POST':'GET',headers:{apikey:cfg.key,Accept:'application/json',...(c.data?{'Content-Type':'application/json'}:{}),...(c.schema?{'Accept-Profile':c.schema}:{})},body:c.data?JSON.stringify(c.data):undefined,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:ctrl.signal})}finally{clearTimeout(timer)}let valid=true;if(c.verify){const x=await r.json();valid=Array.isArray(x)&&x.length===0}const pass=c.expect.includes(r.status)&&valid;if(pass)n++;label=c.name+' · '+r.status+' · '+(pass?'OK':'FAIL')}catch{label=c.name+' · NETWORK FAIL'}const p=document.createElement('p');p.textContent=label;p.className='record';$('checks').append(p)}$('result').textContent=n+'/'+tests.length;$('run').disabled=false};
