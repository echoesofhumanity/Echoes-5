'use strict';
const cfg=EchoesSharedServerConfig,host='https://ymxpbkviadypsvahrqwt.supabase.co',$=x=>document.getElementById(x);
const checks=[
 {name:'public reader',path:'/rest/v1/rpc/eoh_stage_shared_read',data:{p_channel:'P16',p_language:'en'},expect:[200],empty:true},
 {name:'restricted reader denied',path:'/rest/v1/rpc/eoh_stage_shared_read',data:{p_channel:'P11',p_language:'en'},expect:[400,403]},
 {name:'snapshot denied',path:'/rest/v1/rpc/eoh_stage_shared_snapshot',data:{},expect:[401,403]},
 {name:'mutation denied',path:'/rest/v1/rpc/eoh_stage_shared_change',data:{p_op:'category.create',p_id:null,p_expected:null,p_request:'f3600000-0000-4000-8000-000000000099',p_data:{}},expect:[401,403]},
 ...['roles','categories','media','items','profiles','access_requests','events','replays'].map(name=>({name:'private '+name,path:'/rest/v1/'+name+'?select=*&limit=1',schema:'eoh_stage_shared_private',expect:[401,403,406]}))
];
$('run').disabled=!cfg.enabled;$('run').onclick=async()=>{$('run').disabled=true;$('checks').replaceChildren();let n=0;for(const c of checks){let label;try{const r=await fetch(host+c.path,{method:c.data?'POST':'GET',headers:{apikey:cfg.publishableKey,Accept:'application/json',...(c.data?{'Content-Type':'application/json'}:{}),...(c.schema?{'Accept-Profile':c.schema}:{})},body:c.data?JSON.stringify(c.data):undefined,credentials:'omit',cache:'no-store',redirect:'error'});const pass=c.expect.includes(r.status)&&(!c.empty||JSON.stringify(await r.json())==='[]');if(pass)n++;label=c.name+' · '+r.status+' · '+(pass?'OK':'FAIL')}catch{label=c.name+' · NETWORK FAIL'}const p=document.createElement('p');p.textContent=label;p.className='record';$('checks').append(p)}$('result').textContent=n+'/'+checks.length;$('run').disabled=false};
