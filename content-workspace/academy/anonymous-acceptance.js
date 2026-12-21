'use strict';
const cfg=window.ECHOES_ACADEMY_CONFIG,host='https://ymxpbkviadypsvahrqwt.supabase.co',$=x=>document.getElementById(x);
const fake='ac150000-0000-4000-8000-000000000099';
const checks=[
 {name:'TEST certificate unknown',path:'/rest/v1/rpc/eoh_stage_academy_verify',data:{p_code:fake},expect:[200],verify:true},
 {name:'snapshot denied',path:'/rest/v1/rpc/eoh_stage_academy_snapshot',data:{},expect:[401,403]},
 {name:'mutation denied',path:'/rest/v1/rpc/eoh_stage_academy_change',data:{p_op:'program.create',p_id:null,p_expected:null,p_request:fake,p_data:{}},expect:[401,403]},
 ...['roles','programs','links','enrollments','assignments','submissions','sessions','certificates','events','replays'].map(name=>({name:'private '+name,path:'/rest/v1/'+name+'?select=*&limit=1',schema:'eoh_stage_academy_private',expect:[401,403,406]}))
];
$('run').disabled=!cfg.enabled;
$('run').onclick=async()=>{$('run').disabled=true;$('checks').replaceChildren();$('result').textContent='';let n=0;for(const c of checks){let label;try{const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);let r;try{r=await fetch(host+c.path,{method:c.data?'POST':'GET',headers:{apikey:cfg.publishableKey,Accept:'application/json',...(c.data?{'Content-Type':'application/json'}:{}),...(c.schema?{'Accept-Profile':c.schema}:{})},body:c.data?JSON.stringify(c.data):undefined,credentials:'omit',cache:'no-store',redirect:'error',signal:ctrl.signal})}finally{clearTimeout(timer)}let valid=true;if(c.verify){const x=await r.json();valid=x&&Object.keys(x).length===2&&x.synthetic===true&&x.status==='not_found'}const pass=c.expect.includes(r.status)&&valid;if(pass)n++;label=c.name+' · '+r.status+' · '+(pass?'OK':'FAIL')}catch{label=c.name+' · NETWORK FAIL'}const p=document.createElement('p');p.textContent=label;p.className='record';$('checks').append(p)}$('result').textContent=n+'/'+checks.length;$('run').disabled=false};
