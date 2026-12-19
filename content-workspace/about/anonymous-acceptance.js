(function(){'use strict';const run=document.querySelector('#run'),results=document.querySelector('#results'),key=window.EchoesHomeCardConfig?.publishableKey;const origin='https://ymxpbkviadypsvahrqwt.supabase.co/rest/v1/';
const tests=[
['Yayımlanmış görünüm, yalnız izinli sütunlar','eoh_stage_public_about?select=id,language,status,version,fields&limit=1',r=>r.ok&&r.empty],
['Özel sahiplik sütunu, temel tablo','eoh_stage_about_snapshots?select=owner_id&limit=1',r=>r.status===401||r.status===403],
['Özel olay tablosu','eoh_stage_about_events?select=request_id&limit=1',r=>r.status===401||r.status===403],
['Yayımlanmış görünümde sahiplik sütunu yok','eoh_stage_public_about?select=owner_id&limit=1',r=>[400,401,403,404].includes(r.status)],
['Taslak görünmez','eoh_stage_public_about?select=id&status=eq.draft&limit=1',r=>r.ok&&r.empty]
];
run.onclick=async()=>{run.disabled=true;results.replaceChildren();try{if(!/^sb_publishable_[\w-]{10,}$/.test(key||''))throw Error('Yapılandırma kapalı');for(const [label,path,check]of tests){const li=document.createElement('li');results.append(li);li.textContent=label+' · Bekleniyor';try{const res=await fetch(origin+path,{headers:{apikey:key,Accept:'application/json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});let empty=false;if(res.ok){const data=await res.json();empty=Array.isArray(data)&&data.length===0;}li.textContent=label+' · HTTP '+res.status+' · '+(check({ok:res.ok,status:res.status,empty})?'BAŞARILI':'DOĞRULANAMADI');}catch(e){li.textContent=label+' · HTTP yanıtı alınamadı';}}}catch(e){const li=document.createElement('li');li.textContent='Yapılandırma kapalı';results.append(li);}finally{run.disabled=false;}};
})();
