/* Isolated synthetic creator client. Never loads the portal's shared config. */
(function(root){'use strict';
 const origin='https://ymxpbkviadypsvahrqwt.supabase.co',uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 function create({publishableKey,fetch:transport=root.fetch}={}){
  if(!/^sb_publishable_[\w-]{10,}$/.test(publishableKey||''))throw Error('Staging publishable anahtarı yapılandırılmadı.');
  let token=null,user=null,expires=0;
  async function request(path,options={},authenticated=true){
   if(!path.startsWith('/auth/v1/')&&!path.startsWith('/rest/v1/'))throw Error('İzin dışı endpoint');
   if(authenticated&&(!token||Date.now()>=expires)){token=null;user=null;throw Error('Staging oturumu gerekli veya süresi doldu.');}
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
   try{const response=await transport(origin+path,{...options,headers:{apikey:publishableKey,Accept:'application/json',...(options.body?{'Content-Type':'application/json'}:{}),...(authenticated?{Authorization:'Bearer '+token}:{})},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
    if(response.status===204&&response.ok)return null;
    let data;try{data=await response.json();}catch{throw Error('Geçersiz sunucu yanıtı');}
    if(!response.ok){if(response.status===401){token=null;user=null;}const error=Error('Staging isteği reddedildi ('+response.status+'). İşlem sonucu listeden doğrulanmalı.');error.confirmedRejected=response.status>=400&&response.status<500;throw error;}return data;
   }finally{clearTimeout(timer);}
  }
  async function login(email,password){token=null;user=null;const data=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})},false);
   if(typeof data.access_token!=='string'||!Number.isFinite(data.expires_in)||data.expires_in<=0)throw Error('Geçersiz oturum yanıtı');
   token=data.access_token;expires=Date.now()+data.expires_in*1000;
   try{const verified=await request('/auth/v1/user');if(!uuid.test(verified.id))throw Error('Kimlik doğrulanamadı');user={id:verified.id};return {...user};}catch(e){token=null;user=null;throw e;}
  }
  async function logout(){try{if(token)await request('/auth/v1/logout',{method:'POST'});}finally{token=null;user=null;expires=0;}}
  async function list(){const data=await request('/rest/v1/eoh_stage_creator_submissions?select=id,title,summary,body,language,status,version,content_id&order=created_at.desc&limit=50');if(!Array.isArray(data))throw Error('Geçersiz liste');return data;}
  async function membership(){if(!user)throw Error('Oturum gerekli');const rows=await request('/rest/v1/eoh_stage_creator_editors?select=active,can_submit&user_id=eq.'+user.id+'&limit=1');return Array.isArray(rows)&&rows.length===1?rows[0]:null;}
  async function mutate(kind,action,id,version,requestId,data={}){const actions={save:['submit','revise','reserve_file','confirm_file'],review:['in_review','revision_requested','approved','rejected'],publish:['publish','withdraw']};
   if(!actions[kind]?.includes(action)||!uuid.test(id)||!uuid.test(requestId)||(action!=='submit'&&(!Number.isInteger(version)||version<1)))throw Error('Geçersiz işlem');
   return request('/rest/v1/rpc/eoh_stage_creator_'+kind,{method:'POST',body:JSON.stringify({p_action:action,p_id:id,p_expected:version,p_request:requestId,p_data:data})});
  }
  return Object.freeze({login,logout,list,membership,mutate});
 }
 root.EchoesStagingCreator=Object.freeze({create,project:'ymxpbkviadypsvahrqwt'});
})(typeof window==='undefined'?globalThis:window);
