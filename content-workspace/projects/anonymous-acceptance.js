(function(){'use strict';const cfg=window.EchoesProjectsConfig,origin='https://ymxpbkviadypsvahrqwt.supabase.co/rest/v1/',button=document.getElementById('run'),out=document.getElementById('results');
if(cfg?.readerEnabled!==true||!/^sb_publishable_[\w-]{10,}$/.test(cfg.publishableKey||'')){button.disabled=true;out.textContent='İzole okuyucu yapılandırılmadı.';return;}
button.onclick=async()=>{button.disabled=true;out.textContent='';let passed=0;const cases=[
['public projection','eoh_stage_public_projects?select=project_id,revision,state,category,phase,language,title,summary,team,result&limit=1',200],
['draft filter','eoh_stage_public_projects?select=project_id&state=eq.draft&limit=1',200],
['private project owner','eoh_stage_projects?select=owner_id&limit=1',401],
['private revisions','eoh_stage_projects_revisions?select=content&limit=1',401],
['private files','eoh_stage_projects_files?select=path&limit=1',401],
['private audit','eoh_stage_projects_events?select=actor_id&limit=1',401],
['unavailable owner column','eoh_stage_public_projects?select=owner_id&limit=1',400]];
for(const [label,route,expected] of cases){let controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);try{const r=await fetch(origin+route,{headers:{apikey:cfg.publishableKey,Accept:'application/json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});let ok=r.status===expected;if(expected===200){const a=await r.json();ok=ok&&Array.isArray(a)&&a.length===0;}if(ok)passed++;out.textContent+=(ok?'PASS ':'FAIL ')+label+' HTTP '+r.status+'\n';}catch{out.textContent+='FAIL '+label+'\n';}finally{clearTimeout(timer);}}
try{const p=window.EchoesProjectsServer.createPublic(cfg);for(const language of window.EchoesProjects.languages){const a=await p.list(language);if(a.length!==0)throw Error('Unexpected fixture');}passed++;out.textContent+='PASS nine-language public provider fallback\n';}catch{out.textContent+='FAIL public provider\n';}
out.textContent+=passed+'/8';button.disabled=false;};
})();
