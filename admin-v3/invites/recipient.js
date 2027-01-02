(function(){
'use strict';
const $=id=>document.getElementById(id),L=window.EohInviteLocale,form=$('recipientForm'),password=$('recipientPassword'),repeat=$('recipientRepeat'),submit=$('recipientSubmit'),select=$('recipientLanguage'),status=$('recipientStatus');
let invite=window.eohTakeInvitation?.(),verified=null,client=null,passwordClient=null,busy=false,message='',generation=0,language=L.language();
const prefix='eoh_admin_v3_invite_',options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'eoh-invitation-ephemeral'}};
function say(k){message=k;status.textContent=k?L.t(k,language):''}
function render(){document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';L.render(document,language);select.value=language;say(message)}
for(const [code,label] of Object.entries(L.languages)){const opt=document.createElement('option');opt.value=code;opt.textContent=label;opt.lang=code;select.append(opt)}
select.onchange=()=>{if(Object.hasOwn(L.languages,select.value)){language=select.value;try{localStorage.setItem('echoes.language',language)}catch{}render()}};
render();
const clear=()=>{password.value='';repeat.value=''};
function dispose(){invite=null;verified=null;clear();form.hidden=true;for(const c of [client,passwordClient])if(c)c.auth.signOut({scope:'local'}).catch(()=>{});client=null;passwordClient=null}
window.addEventListener('pagehide',()=>{generation++;dispose()});
if(!invite||window.ECHOES_SUPABASE_URL!=='https://nlawhidxubnmoxtcxbiq.supabase.co'||!window.supabase){say('invalid');return}
client=window.supabase.createClient(window.ECHOES_SUPABASE_URL,window.ECHOES_SUPABASE_PUBLISHABLE_KEY,options);
form.hidden=false;
const checked=(r)=>{if(!r||r.error)throw Error('operation');return r.data};
function receipt(r,id,actor){return r?.contract===2&&r.id===id&&r.actor===actor}
form.addEventListener('submit',async e=>{
 e.preventDefault();if(busy||!invite)return;let p=password.value;
 const count=new TextEncoder().encode(p).length;
 if(count<12||count>72||p!==repeat.value){say('requirement');return}
 busy=true;submit.disabled=true;say('busy');const gen=generation,id=invite.id;
 try{
  if(!verified){
   const token=invite.token;invite.token=null;if(!token)throw Error('invalid');
   const redeemed=checked(await client.functions.invoke('admin-v3-invitation-redeem',{body:{id,code:token}}));
   if(gen!==generation)return;
   if(redeemed?.contract!==2||redeemed.id!==id||!(/^[0-9a-f-]{36}$/i.test(redeemed.actor||''))||!(/^[A-Za-z0-9_-]{32,256}$/.test(redeemed.token_hash||'')))throw Error('invalid');
   const data=checked(await client.auth.verifyOtp({token_hash:redeemed.token_hash,type:'invite'}));
   if(data.user?.id!==redeemed.actor)throw Error('invalid');
   if(gen!==generation)return;
   if(!data.session||!data.user?.id||!data.user.email)throw Error('invalid');
   const r=checked(await client.rpc(prefix+'recipient_state',{p_id:id}));
   if(!receipt(r,id,data.user.id)||r.ready!==true||r.complete!==false)throw Error('invalid');
   verified={actor:data.user.id,email:data.user.email};
  }
  const updated=checked(await client.auth.updateUser({password:p}));
  if(gen!==generation)return;
  if(updated.user?.id!==verified.actor)throw Error('invalid');
  // A fresh password login proves the recipient really controls the newly set password.
  if(passwordClient)await passwordClient.auth.signOut({scope:'local'}).catch(()=>{});
  passwordClient=window.supabase.createClient(window.ECHOES_SUPABASE_URL,window.ECHOES_SUPABASE_PUBLISHABLE_KEY,{auth:{...options.auth,storageKey:'eoh-invitation-password-proof'}});
  const login=checked(await passwordClient.auth.signInWithPassword({email:verified.email,password:p}));
  if(gen!==generation)return;
  if(!login.session||login.user?.id!==verified.actor)throw Error('invalid');
  const r=checked(await passwordClient.rpc(prefix+'complete',{p_id:id}));
  if(gen!==generation)return;
  if(!receipt(r,id,verified.actor)||r.complete!==true)throw Error('operation');
  dispose();say('success');
 }catch{
  if(gen!==generation)return;
  if(!verified){dispose();say('invalid')}else{clear();say('error')}
 }finally{p='';if(gen===generation){busy=false;submit.disabled=false;clear()}}
});
})();
