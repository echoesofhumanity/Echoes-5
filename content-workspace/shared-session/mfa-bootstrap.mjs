import {createMfaProvider} from './mfa-provider.mjs';
import './ui.js';
function start(){
 const cfg=window.ECHOES_ACADEMY_CONFIG;
 try{
  if(cfg?.enabled!==true||!globalThis.supabase?.createClient)throw Error('disabled');
  const client=globalThis.supabase.createClient('https://ymxpbkviadypsvahrqwt.supabase.co',cfg.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  window.EchoesStartSharedAdmin(createMfaProvider(client));
 }catch{document.getElementById('login').hidden=true;document.getElementById('status').textContent='İzole MFA bağlantısı devre dışı. Parola veya kod girmeyin.'}
}
if(document.readyState==='complete')start();else window.addEventListener('load',start,{once:true});
