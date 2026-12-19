(function(){'use strict';
const run=document.querySelector('#run'),results=document.querySelector('#results'),key=window.EchoesHomeCardConfig?.publishableKey,origin='https://ymxpbkviadypsvahrqwt.supabase.co/rest/v1/';
const tests=[
 ['Vizyon · yayımlanmış görünüm','eoh_stage_public_institutional?select=id,page,language,status,version,fields&page=eq.vision&language=eq.ar&limit=2',r=>r.ok&&r.empty],
 ['Misyon · yayımlanmış görünüm','eoh_stage_public_institutional?select=id,page,language,status,version,fields&page=eq.mission&language=eq.tr&limit=2',r=>r.ok&&r.empty],
 ['Manifesto · yayımlanmış görünüm','eoh_stage_public_institutional?select=id,page,language,status,version,fields&page=eq.manifesto&language=eq.zh&limit=2',r=>r.ok&&r.empty],
 ['Temel kayıtta özel sahiplik sütunu','eoh_stage_institutional_snapshots?select=owner_id&limit=1',r=>[401,403].includes(r.status)],
 ['Özel sürüm geçmişi','eoh_stage_institutional_events?select=request_id&limit=1',r=>[401,403].includes(r.status)],
 ['Yayımlanmış görünümde sahiplik sütunu yok','eoh_stage_public_institutional?select=owner_id&limit=1',r=>[400,401,403,404].includes(r.status)],
 ['Taslak görünmez','eoh_stage_public_institutional?select=id&status=eq.draft&limit=1',r=>r.ok&&r.empty]
];
run.onclick=async()=>{run.disabled=true;results.replaceChildren();try{if(!/^sb_publishable_[\w-]{10,}$/.test(key||''))throw Error('disabled');for(const [label,path,check]of tests){const li=document.createElement('li');results.append(li);li.textContent=label+' · Bekleniyor';try{const res=await fetch(origin+path,{method:'GET',headers:{apikey:key,Accept:'application/json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});let empty=false;if(res.ok){const data=await res.json();empty=Array.isArray(data)&&data.length===0;}li.textContent=label+' · HTTP '+res.status+' · '+(check({ok:res.ok,status:res.status,empty})?'BAŞARILI':'DOĞRULANAMADI');}catch(_){li.textContent=label+' · HTTP yanıtı alınamadı';}}
 const li=document.createElement('li');results.append(li);try{const provider=window.EchoesInstitutionalPublicProvider;if(!provider)throw Error('disabled');const data=await provider.load('vision','ar');li.textContent='Ziyaretçi adaptörü: boş yayın güvenli özgün içerik dönüşü · '+(data===null?'BAŞARILI':'DOĞRULANAMADI');}catch(_){li.textContent='Ziyaretçi adaptörü · DOĞRULANAMADI';}
 }catch(_){const li=document.createElement('li');li.textContent='Yapılandırma kapalı';results.append(li);}finally{run.disabled=false;}};
})();
