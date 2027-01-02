(function(){
'use strict';
const panel=document.getElementById('invitePanel'),db=window.db,L=window.EohInviteLocale;if(!panel||!db||!L)return;
const $=id=>document.getElementById(id),email=$('inviteEmail'),link=$('inviteLink'),list=$('inviteList'),form=$('inviteForm'),status=$('inviteStatus'),output=$('inviteOutput'),create=$('inviteCreate');
const prefix='eoh_admin_v3_invite_',uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
let seq=0,actor=null,rows=[],busy=false,msg='',displayEmail='';
const authorized=()=>document.documentElement.dataset.adminAuthorized==='true';
const here=()=>authorized()&&document.getElementById('module-admins').classList.contains('active')&&!document.hidden;
function say(k){msg=k;status.textContent=k?L.t(k):''}
function wipe(){link.value='';output.hidden=true;displayEmail='';$('inviteDeliveryEmail').textContent=''}
function close(){seq++;actor=null;rows=[];busy=false;create.disabled=false;email.value='';wipe();list.replaceChildren();panel.hidden=true;say('')}
function render(){L.render(panel);link.setAttribute('aria-label',L.t('copy'));say(msg);list.replaceChildren();if(!rows.length){const p=document.createElement('p');p.textContent=L.t('empty');list.append(p)}
 for(const r of rows){if(!uuid(r.id)||typeof r.email!=='string'||!['pending','expired','claimed','issued','review','complete','revoked'].includes(r.state))continue;
 const row=document.createElement('div');row.className='invite-record';const a=document.createElement('b');a.dir='ltr';a.textContent=r.email;const b=document.createElement('span');b.textContent=L.t(r.state);row.append(a,b);
 if(r.state==='pending'&&typeof r.expires_at==='string'){const when=document.createElement('small');const date=new Date(r.expires_at);if(Number.isFinite(date.getTime())){when.textContent=L.t('expires')+' '+date.toLocaleString(L.language());row.append(when)}}
 if(r.revoke_allowed===true){const btn=document.createElement('button');btn.type='button';btn.className='action-button';btn.textContent=L.t('revoke');btn.disabled=busy;btn.onclick=()=>revoke(r.id,r.email);row.append(btn)}
 if(r.resend_allowed===true){const btn=document.createElement('button');btn.type='button';btn.className='action-button';btn.textContent=L.t('resend');btn.disabled=busy;btn.onclick=()=>issue(r.email,r.id);row.append(btn)}list.append(row);
 }$('inviteDeliveryEmail').textContent=displayEmail;}
async function getState(){const {data,error}=await db.rpc(prefix+'admin_state');if(error||data?.contract!==2||data.enabled!==true||!uuid(data.actor)||!Array.isArray(data.invitations))throw Error('denied');return data}
async function refresh(){if(!here()){close();return}const mark=++seq;try{const d=await getState();if(mark!==seq||!here())return;if(actor&&actor!==d.actor){close();return}actor=d.actor;rows=d.invitations;panel.hidden=false;render()}catch{if(mark===seq)close()}}
async function issue(address,resend){if(!actor||!here()||busy)return;address=address.trim().toLowerCase();if(!window.confirm(L.t('confirm')+'\n'+address))return;
 wipe();busy=true;create.disabled=true;say('busy');render();const mark=seq,who=actor;
 try{const {data,error}=await db.functions.invoke('admin-v3-invitations',{body:{email:address,request:crypto.randomUUID(),resend}});if(error||data?.contract!==2||data.email!==address||!uuid(data.id)||typeof data.link!=='string')throw Error('review');
 const u=new URL(data.link),h=new URLSearchParams(u.hash.slice(1));if(u.origin!==location.origin||u.pathname!=='/Echoes-5/admin-v3/invite.html'||u.search||u.username||u.password||[...h.keys()].length!==2||h.get('invite')!==data.id||!/^[0-9a-f]{64}$/.test(h.get('code')||''))throw Error('link');
 const d=await getState();if(mark!==seq||!here()||who!==actor||d.actor!==who)return;rows=d.invitations;displayEmail=address;link.value=u.href;output.hidden=false;email.value='';say('pending');
 }catch{if(mark===seq&&here()){wipe();say('error')}}finally{if(mark===seq){busy=false;create.disabled=false;render();if(output.hidden)await refresh()}}
}
async function revoke(id,address){
 if(!actor||!here()||busy||!uuid(id)||!window.confirm(L.t('confirmRevoke')+'\n'+address))return;
 wipe();busy=true;create.disabled=true;say('busy');render();const mark=seq,who=actor;
 try{const {data,error}=await db.rpc(prefix+'revoke',{p_id:id});if(error||data?.contract!==2||data.id!==id||data.revoked!==true)throw Error('review');
 const d=await getState();if(mark!==seq||!here()||who!==actor||d.actor!==who)return;rows=d.invitations;say('revoked');
 }catch{if(mark===seq&&here())say('error')}finally{if(mark===seq){busy=false;create.disabled=false;render();await refresh()}}
}
form.addEventListener('submit',e=>{e.preventDefault();if(form.reportValidity())issue(email.value,null)});
$('inviteRefresh').onclick=()=>{wipe();say('');refresh()};
$('inviteCopy').onclick=async()=>{if(!actor||!here()||output.hidden||!link.value)return;try{await navigator.clipboard.writeText(link.value);say('copied')}catch{link.focus();link.select()}};
document.addEventListener('echoes-admin-language-change',render);
const observer=new MutationObserver(()=>{if(here()){if(!actor&&!busy)refresh()}else if(actor||!panel.hidden)close()});
observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-admin-authorized']});observer.observe(document.getElementById('module-admins'),{attributes:true,attributeFilter:['class']});
db.auth.onAuthStateChange(()=>{close();setTimeout(refresh,0)});
document.addEventListener('visibilitychange',()=>{if(document.hidden)close();else refresh()});window.addEventListener('pagehide',close);window.addEventListener('pageshow',refresh);refresh();
})();
