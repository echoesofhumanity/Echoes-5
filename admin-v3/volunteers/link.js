(function(){'use strict';
const button=document.getElementById('volunteerWorkButton'),db=window.db,root=document.documentElement;
if(!button||!db)return;
const labels={en:'Clusters and volunteers',tr:'Salkım ve gönüllüler',de:'Gruppen und Freiwillige',fr:'Groupes et volontaires',es:'Grupos y voluntarios',pt:'Grupos e voluntários',ru:'Группы и волонтёры',zh:'小组与志愿者',ar:'المجموعات والمتطوعون'};button.textContent=labels[(navigator.language||'tr').split('-')[0]]||labels.en;
const scope=Boolean(document.getElementById('appointmentsWorkspace')),attr=scope?'data-appointments-authorized':'data-admin-authorized';
let generation=0;const revoke=()=>{generation++;button.hidden=true;};
async function check(){
 revoke();const g=generation;
 if(root.getAttribute(attr)!=='true')return;
 try{const uid=await db.auth.getUser(),id=uid.data?.user?.id;if(uid.error||!id)return;
  const r=await db.rpc('eoh_admin_v3_volunteers_access_state'),p=r.data;
  if(g===generation&&root.getAttribute(attr)==='true'&&!r.error&&p?.contract===1&&p.workspace==='volunteers'&&p.actor===id&&p.eligible===true&&p.authorized===true)button.hidden=false;
 }catch{}
}
new MutationObserver(check).observe(root,{attributes:true,attributeFilter:[attr]});
db.auth.onAuthStateChange(()=>{revoke();setTimeout(check,0)});
button.addEventListener('click',()=>{if(!button.hidden&&root.getAttribute(attr)==='true')location.assign('volunteers.html')});
window.addEventListener('pagehide',revoke);check();
})();
