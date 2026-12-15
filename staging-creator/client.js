/* Isolated synthetic creator client. Never loads the portal's shared config. */
(function(root){'use strict';
 const origin='https://ymxpbkviadypsvahrqwt.supabase.co',uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 function create({publishableKey,fetch:transport=root.fetch,homeCardsEnabled=false,aboutEnabled=false}={}){
  if(!/^sb_publishable_[\w-]{10,}$/.test(publishableKey||''))throw Error('Staging publishable anahtarı yapılandırılmadı.');
  let token=null,user=null,expires=0,sessionVersion=0;
  function clearSession(){token=null;user=null;expires=0;sessionVersion++;}
  function requireCurrent(version){if(version!==sessionVersion)throw Error('Staging oturumu değişti; eski istek sonucu kullanılmadı.');}
  async function request(path,options={},authenticated=true){
   if(!path.startsWith('/auth/v1/')&&!path.startsWith('/rest/v1/')&&!path.startsWith('/storage/v1/object/eoh-stage-creator-synthetic/'))throw Error('İzin dışı endpoint');
   if(authenticated&&(!token||Date.now()>=expires)){clearSession();throw Error('Staging oturumu gerekli veya süresi doldu.');}
   const version=sessionVersion,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
   try{const {responseType,...fetchOptions}=options;const response=await transport(origin+path,{...fetchOptions,headers:{apikey:publishableKey,Accept:'application/json',...(options.body?{'Content-Type':'application/json'}:{}),...(authenticated?{Authorization:'Bearer '+token}:{}),...(options.headers||{})},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
    requireCurrent(version);
    if(!response.ok){let detail;try{detail=await response.json();}catch{}requireCurrent(version);if(response.status===401){clearSession();}const error=Error('Staging isteği reddedildi ('+response.status+'). İşlem sonucu listeden doğrulanmalı.');error.status=response.status;error.confirmedRejected=response.status>=400&&response.status<500;error.objectMissing=response.status===404||String(detail?.statusCode)==='404';throw error;}
    if(response.status===204)return null;
    if(responseType==='blob'){const blob=await response.blob();requireCurrent(version);return blob;}
    let data;try{data=await response.json();}catch{throw Error('Geçersiz sunucu yanıtı');}requireCurrent(version);return data;
   }finally{clearTimeout(timer);}
  }
  async function login(email,password){clearSession();const version=sessionVersion;const data=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})},false);
   requireCurrent(version);
   if(typeof data.access_token!=='string'||!Number.isFinite(data.expires_in)||data.expires_in<=0)throw Error('Geçersiz oturum yanıtı');
   token=data.access_token;expires=Date.now()+data.expires_in*1000;
   try{const verified=await request('/auth/v1/user');requireCurrent(version);if(!uuid.test(verified.id))throw Error('Kimlik doğrulanamadı');user={id:verified.id};return {...user};}catch(e){if(version===sessionVersion)clearSession();throw e;}
  }
  async function logout(){const logoutToken=token;clearSession();if(logoutToken)await request('/auth/v1/logout',{method:'POST',headers:{Authorization:'Bearer '+logoutToken}},false);}
  async function list(){const data=await request('/rest/v1/eoh_stage_creator_submissions?select=id,title,summary,body,language,status,version,content_id&order=created_at.desc&limit=50');if(!Array.isArray(data))throw Error('Geçersiz liste');return data;}
  async function membership(){if(!user)throw Error('Oturum gerekli');const rows=await request('/rest/v1/eoh_stage_creator_editors?select=active,can_submit&user_id=eq.'+user.id+'&limit=1');return Array.isArray(rows)&&rows.length===1?rows[0]:null;}
  async function mutate(kind,action,id,version,requestId,data={}){const actions={save:['submit','revise','reserve_file','confirm_file'],review:['in_review','revision_requested','approved','rejected'],publish:['publish','withdraw']};
   if(!actions[kind]?.includes(action)||!uuid.test(id)||!uuid.test(requestId)||(action!=='submit'&&(!Number.isInteger(version)||version<1)))throw Error('Geçersiz işlem');
   return request('/rest/v1/rpc/eoh_stage_creator_'+kind,{method:'POST',body:JSON.stringify({p_action:action,p_id:id,p_expected:version,p_request:requestId,p_data:data})});
  }
  const mimeExtensions={'text/plain':'txt','application/pdf':'pdf','image/png':'png','image/jpeg':'jpg','image/webp':'webp','audio/mpeg':'mp3','audio/wav':'wav','video/mp4':'mp4','video/webm':'webm'};
  function validateFile(file){if(!file||typeof file.arrayBuffer!=='function'||!Number.isInteger(file.size)||file.size<1||file.size>10485760||!Object.hasOwn(mimeExtensions,file.type))throw Error('Desteklenen türde, boş olmayan ve en çok 10 MiB dosya gerekli.');}
  function validateIntent(intent){if(!intent||!uuid.test(intent.id)||!uuid.test(intent.submission_id)||!uuid.test(intent.creator_id)||intent.path!==intent.creator_id+'/'+intent.submission_id+'/'+intent.id||!['reserved','uploaded'].includes(intent.state)||!Object.hasOwn(mimeExtensions,intent.mime_type)||!Number.isInteger(intent.size_bytes)||intent.size_bytes<1||intent.size_bytes>10485760)throw Error('Geçersiz staging dosya kaydı');return intent;}
  async function files(id){if(!uuid.test(id))throw Error('Geçersiz başvuru');const rows=await request('/rest/v1/eoh_stage_creator_files?select=id,submission_id,creator_id,path,mime_type,size_bytes,state&submission_id=eq.'+id+'&limit=2');if(!Array.isArray(rows)||rows.length>1)throw Error('Geçersiz dosya listesi');return rows.map(validateIntent);}
  async function reserveFile(row,file,requestId){validateFile(file);const existing=await files(row.id);if(existing.length){const intent=existing[0];if(intent.creator_id!==user?.id||intent.size_bytes!==file.size||intent.mime_type!==file.type)throw Error('Mevcut dosya kaydıyla seçilen dosya uyuşmuyor.');return intent;}
   await mutate('save','reserve_file',row.id,row.version,requestId,{mime_type:file.type,size_bytes:file.size});const created=await files(row.id);if(created.length!==1)throw Error('Dosya rezervasyonu henüz doğrulanamadı. Aynı başvuruyu yenileyin.');return created[0];}
  async function downloadFile(intent){validateIntent(intent);const blob=await request('/storage/v1/object/eoh-stage-creator-synthetic/'+intent.path,{method:'GET',responseType:'blob'});if(blob.size!==intent.size_bytes)throw Error('İndirilen dosyanın boyutu kayıtla uyuşmuyor.');return blob;}
  async function digest(file){return Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');}
  async function uploadAndConfirm(row,intent,file,requestId){validateFile(file);validateIntent(intent);if(!user||intent.creator_id!==user.id||intent.submission_id!==row.id||file.size!==intent.size_bytes||file.type!==intent.mime_type)throw Error('Dosya sahibi veya dosya bilgisi uyuşmuyor.');
   const expected=await digest(file);let remote;
   try{remote=await downloadFile(intent);}catch(e){if(!e.objectMissing)throw e;}
   if(!remote){try{await request('/storage/v1/object/eoh-stage-creator-synthetic/'+intent.path,{method:'POST',body:file,headers:{'Content-Type':file.type,'x-upsert':'false','Cache-Control':'no-store'}});}catch(e){if(e.confirmedRejected&&e.status!==409)throw e;}
    remote=await downloadFile(intent);
   }
   if(await digest(remote)!==expected)throw Error('Sunucudaki dosya farklı. Üzerine yazılmadı; inceleme gerekiyor.');
   if(intent.state==='uploaded')return {status:'uploaded',verified:true};
   await mutate('save','confirm_file',row.id,row.version,requestId,{});const confirmed=await files(row.id);if(confirmed[0]?.state!=='uploaded')throw Error('Dosya aktarımı var; kayıt bağlantısı henüz doğrulanamadı.');return {status:'uploaded',verified:true};
  }
  function requireHomeCards(){if(homeCardsEnabled!==true)throw Error('Kart sunucu bağlantısı etkin değil.');}
  async function homeCards(){requireHomeCards();const rows=await request('/rest/v1/eoh_stage_home_cards?select=id,title,summary,language,target,position,status,version,owner_id,cover_png&order=position.asc,id.asc&limit=50');
   if(!Array.isArray(rows)||rows.length>50||rows.some(r=>!r||!uuid.test(r.id)||!uuid.test(r.owner_id)||!Number.isInteger(r.version)||r.version<1||!['draft','review','approved','published','archived'].includes(r.status)))throw Error('Geçersiz kart listesi');return rows.map(r=>({...r,order:r.position}));}
  async function changeHomeCard(action,id,version,requestId,data={}){requireHomeCards();if(!['create','edit','submit','return','approve','publish','withdraw'].includes(action)||!uuid.test(id)||!uuid.test(requestId)||(action==='create'?version!==null:!Number.isInteger(version)||version<1))throw Error('Geçersiz kart işlemi');
   const result=await request('/rest/v1/rpc/eoh_stage_home_card_change',{method:'POST',body:JSON.stringify({p_action:action,p_id:id,p_expected:version,p_request:requestId,p_data:data})});
   if(!result||result.id!==id||!Number.isInteger(result.version)||result.version<1||!['draft','review','approved','published','archived'].includes(result.status))throw Error('Kart kaydı sunucudan doğrulanamadı');return result;}
  async function setHomeCardCover(id,version,requestId,png){requireHomeCards();if(!uuid.test(id)||!uuid.test(requestId)||!Number.isInteger(version)||version<1||(png!==null&&(typeof png!=='string'||png.length>174764||!/^iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(png))))throw Error('Geçersiz kart kapağı');
   const result=await request('/rest/v1/rpc/eoh_stage_home_card_cover',{method:'POST',body:JSON.stringify({p_id:id,p_expected:version,p_request:requestId,p_png:png})});if(!result||result.id!==id||result.status!=='draft'||result.version!==version+1)throw Error('Kapak kaydı sunucudan doğrulanamadı');return result;}
  function requireAbout(){if(aboutEnabled!==true)throw Error('About staging connection is disabled');}
  async function aboutSnapshots(){requireAbout();const rows=await request('/rest/v1/eoh_stage_about_snapshots?select=id,owner_id,fields,language,status,version&order=updated_at.desc&limit=50');if(!Array.isArray(rows)||rows.length>50||rows.some(r=>!r||!uuid.test(r.id)||!uuid.test(r.owner_id)||!Number.isInteger(r.version)||r.version<1||!['draft','review','approved','published','archived'].includes(r.status)))throw Error('Invalid About records');return rows;}
  async function changeAbout(action,id,version,requestId,data={}){requireAbout();if(!['create','edit','submit','return','approve','publish','withdraw'].includes(action)||!uuid.test(id)||!uuid.test(requestId)||(action==='create'?version!==null:!Number.isInteger(version)||version<1))throw Error('Invalid About operation');const result=await request('/rest/v1/rpc/eoh_stage_about_change',{method:'POST',body:JSON.stringify({p_action:action,p_id:id,p_expected:version,p_request:requestId,p_data:data})});if(!result||result.id!==id||result.version!==(action==='create'?1:version+1)||!['draft','review','approved','published','archived'].includes(result.status))throw Error('About operation is not confirmed');return result;}
  function identity(){return user?Object.freeze({...user}):null;}
  return Object.freeze({login,logout,list,membership,mutate,files,reserveFile,downloadFile,uploadAndConfirm,validateFile,homeCards,changeHomeCard,setHomeCardCover,aboutSnapshots,changeAbout,identity});
 }
 root.EchoesStagingCreator=Object.freeze({create,project:'ymxpbkviadypsvahrqwt'});
})(typeof window==='undefined'?globalThis:window);
