/* Isolated staging commerce HTTP adapter. No demo fallback or browser storage. */
(function(root){'use strict';
 const origin='https://ymxpbkviadypsvahrqwt.supabase.co',uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 function create({publishableKey,fetch:transport=root.fetch,sharedSession=null}={}){
  if(!sharedSession&&!/^sb_publishable_[\w-]{10,}$/.test(publishableKey||''))throw Error('İzole staging anahtarı yapılandırılmadı.');
  let token=null,user=null,expires=0,generation=0;
  function clear(){token=null;user=null;expires=0;generation++;}
  function current(version){if(version!==generation)throw Error('Oturum değişti; eski yanıt kullanılmadı.');}
  async function request(path,options={},authenticated=true){
   if(!/^\/auth\/v1\/(token\?grant_type=password|user|logout)$/.test(path)&&!/^\/rest\/v1\/rpc\/eoh_stage_commerce_(snapshot|library|checkout|fulfil|refund)$/.test(path)&&path!=='/functions/v1/eoh-stage-commerce-download')throw Error('İzin dışı staging yolu');
   if(sharedSession){if(!authenticated||!sharedSession.identity())throw Error('session_required');return sharedSession.request(path,options)}
   if(authenticated&&(!token||!user&&path!=='/auth/v1/user'||Date.now()>=expires)){clear();throw Error('Staging oturumu gerekli.');}
   const version=generation,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
   try{
    const {blob,...opts}=options,response=await transport(origin+path,{...opts,headers:{apikey:publishableKey,Accept:'application/json',...(authenticated?{Authorization:'Bearer '+token}:{}),...(opts.body?{'Content-Type':'application/json'}:{}),...(opts.headers||{})},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});current(version);
    if(!response.ok){const err=Error('Staging isteği reddedildi ('+response.status+').');err.status=response.status;err.confirmedRejected=response.status>=400&&response.status<500;if(response.status===401)clear();throw err;}
    if(response.status===204)return null;const result=blob?await response.blob():await response.json();current(version);return result;
   }finally{clearTimeout(timer);}
  }
  async function login(email,password){if(sharedSession)throw Error('shared_session_only');clear();const version=generation;
   try{const data=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})},false);current(version);
    if(typeof data.access_token!=='string'||!Number.isFinite(data.expires_in)||data.expires_in<=0)throw Error('Geçersiz oturum yanıtı');token=data.access_token;expires=Date.now()+data.expires_in*1000;
    const verified=await request('/auth/v1/user');current(version);if(!uuid.test(verified.id))throw Error('Kimlik doğrulanamadı');user=verified.id;
    await snapshot();return {id:user};
   }catch(e){if(version===generation)clear();throw e;}
  }
  async function logout(){if(sharedSession)throw Error('shared_session_only');const saved=token;clear();if(saved)await request('/auth/v1/logout',{method:'POST',headers:{Authorization:'Bearer '+saved}},false);}
  async function rpc(name,body={}){return request('/rest/v1/rpc/eoh_stage_commerce_'+name,{method:'POST',body:JSON.stringify(body)});}
  async function snapshot(){const data=await rpc('snapshot');if(data?.mode!=='synthetic_only'||!Number.isSafeInteger(data.balance_ec)||data.balance_ec<0||!['products','orders','ledger','review_queue'].every(k=>Array.isArray(data[k])))throw Error('Geçersiz commerce snapshot');return data;}
  async function library(){const data=await rpc('library');if(data?.mode!=='synthetic_only'||!Array.isArray(data.items))throw Error('Geçersiz kütüphane yanıtı');return data.items;}
  async function mutate(kind,op){
   const actions={checkout:['reserve','pay','cancel','expire'],fulfil:['packed','shipped','delivered'],refund:['request','request_full','approve','receive','settle','settle_full']};
   if(!actions[kind]?.includes(op?.action)||!uuid.test(op.requestId)||!Number.isInteger(op.expected)||op.expected<0||(op.action==='reserve'?op.orderId!==null:!uuid.test(op.orderId)))throw Error('Geçersiz commerce işlemi');
   const result=await rpc(kind,{p_action:op.action,p_request:op.requestId,p_order:op.orderId,p_expected:op.expected,p_data:op.data||{}});
   if(result?.mode!=='synthetic_only'||!uuid.test(result.order_id)||!Number.isSafeInteger(result.version)||result.version<1||!['reserved','paid','partially_refunded','refunded','cancelled','expired','archived'].includes(result.status)||(op.orderId&&result.order_id!==op.orderId))throw Error('İşlem sonucu henüz doğrulanamadı; aynı kimliği koruyun.');return result;
  }
  async function download(item){
   if(!item||!uuid.test(item.line_id)||!['fixtures/academy.txt','fixtures/media.txt'].includes(item.object_path)||item.download_enabled!==true||!/^[a-f0-9]{64}$/.test(item.sha256)||!Number.isSafeInteger(item.size_bytes)||item.size_bytes<1||item.size_bytes>10485760)throw Error('Geçersiz özel dosya hakkı');
   const version=generation,data=await request('/functions/v1/eoh-stage-commerce-download',{method:'POST',body:JSON.stringify({line_id:item.line_id}),blob:true});if(data.size!==item.size_bytes)throw Error('Dosya boyutu uyuşmuyor');const digest=Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',await data.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');current(version);if(digest!==item.sha256)throw Error('Dosya özeti uyuşmuyor');return data;
  }
  return Object.freeze({login,logout,snapshot,library,mutate,download});
 }
 root.EchoesStagingCommerce=Object.freeze({create,projectId:'ymxpbkviadypsvahrqwt'});
})(typeof window==='undefined'?globalThis:window);
