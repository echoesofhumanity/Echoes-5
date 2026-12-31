(function(root){'use strict';
const keys=['title','boundary','kind','manager','candidate','account','grant','revoke','reason','audit','active','inactive','suspended','resume','suspend','roleScopes','contentScopes','moduleScopes','sectionScopes','empty','department','cluster','version','catalog','centralOnly','assignment','statusChange','error'];
const rows={
tr:['Merkezi atama yönetimi','Bölüm ve aday atamaları içerik, finans veya korumalı vaka yetkisi vermez.','Atama türü','Bölüm yöneticisi','Salkım aday havuzu (erişim vermez)','Hesap','Yetki ver','Yetkiyi geri al','İşlem gerekçesi','Atama geçmişi','Aktif','Pasif','Askıda','Yeniden etkinleştir','Askıya al','İşlem yetkileri','İçerik ve yayın kapsamı','Modül yetkileri','Market, Collection ve içerik kapsamı','Kayıt yok','Bölüm','Salkım','Sürüm','Bölüm envanteri','Yalnız merkez','Bölüm ve aday ataması','Salkım durumu','İşlem doğrulanamadı; yenileyin.'],
en:['Central appointments','Department and candidate appointments do not grant content, financial or protected-case permissions.','Appointment type','Department administrator','Cluster candidate pool (no access)','Account','Grant','Revoke','Reason','Appointment history','Active','Inactive','Suspended','Resume','Suspend','Operational permissions','Content and broadcast scope','Module permissions','Market, Collection and content scope','No records','Department','Cluster','Version','Department inventory','Central only','Department and candidate assignment','Cluster status','Action not verified; refresh.'],
de:['Zentrale Zuweisungen','Abteilungs- und Kandidatenzuweisungen erteilen keine Inhalts-, Finanz- oder Schutzfallrechte.','Zuweisungsart','Abteilungsadmin','Kandidatenpool (kein Zugriff)','Konto','Erteilen','Entziehen','Begründung','Zuweisungsverlauf','Aktiv','Inaktiv','Ausgesetzt','Fortsetzen','Aussetzen','Operative Rechte','Inhalts- und Sendebereich','Modulrechte','Market, Collection und Inhalte','Keine Einträge','Abteilung','Cluster','Version','Abteilungsübersicht','Nur Zentrale','Abteilungs- und Kandidatenzuweisung','Clusterstatus','Aktion nicht bestätigt; aktualisieren.'],
fr:['Nominations centrales','Les nominations ne donnent aucun droit sur le contenu, les finances ou les dossiers protégés.','Type de nomination','Administrateur de département','Vivier de candidats (sans accès)','Compte','Accorder','Révoquer','Motif','Historique des nominations','Actif','Inactif','Suspendu','Réactiver','Suspendre','Autorisations opérationnelles','Contenu et diffusion','Autorisations des modules','Market, Collection et contenu','Aucun dossier','Département','Groupe','Version','Inventaire des départements','Centre uniquement','Attribution des départements et candidats','Statut du groupe','Action non vérifiée ; actualisez.'],
es:['Nombramientos centrales','Los nombramientos no conceden permisos sobre contenido, finanzas o casos protegidos.','Tipo de nombramiento','Administrador de departamento','Candidatos (sin acceso)','Cuenta','Conceder','Revocar','Motivo','Historial de nombramientos','Activo','Inactivo','Suspendido','Reactivar','Suspender','Permisos operativos','Contenido y difusión','Permisos de módulos','Market, Collection y contenido','Sin registros','Departamento','Grupo','Versión','Inventario de departamentos','Solo central','Asignación de departamentos y candidatos','Estado del grupo','Acción no verificada; actualiza.'],
pt:['Nomeações centrais','As nomeações não concedem permissões de conteúdo, finanças ou casos protegidos.','Tipo de nomeação','Administrador de departamento','Candidatos (sem acesso)','Conta','Conceder','Revogar','Motivo','Histórico de nomeações','Ativo','Inativo','Suspenso','Reativar','Suspender','Permissões operacionais','Conteúdo e transmissão','Permissões de módulos','Market, Collection e conteúdo','Sem registros','Departamento','Grupo','Versão','Inventário de departamentos','Apenas central','Atribuição de departamentos e candidatos','Estado do grupo','Ação não verificada; atualize.'],
ru:['Центральные назначения','Назначения не дают прав на контент, финансы или защищённые дела.','Тип назначения','Администратор отдела','Список кандидатов (без доступа)','Учётная запись','Назначить','Отозвать','Причина','История назначений','Активно','Неактивно','Приостановлено','Возобновить','Приостановить','Рабочие права','Контент и вещание','Права модулей','Market, Collection и контент','Нет записей','Отдел','Группа','Версия','Перечень отделов','Только центр','Назначение отдела и кандидатов','Статус группы','Действие не подтверждено; обновите.'],
zh:['中央任命','部门和候选人任命不授予内容、财务或受保护案件权限。','任命类型','部门管理员','小组候选人库（无访问权限）','账户','授予','撤销','原因','任命历史','有效','无效','已暂停','恢复','暂停','操作权限','内容与广播权限','模块权限','Market、Collection 与内容权限','暂无记录','部门','小组','版本','部门清单','仅限中央管理','部门及候选人任命','小组状态','操作未验证，请刷新。'],
ar:['التعيينات المركزية','لا تمنح تعيينات الأقسام والمرشحين صلاحيات المحتوى أو المالية أو الحالات المحمية.','نوع التعيين','مشرف القسم','قائمة المرشحين (لا تمنح الوصول)','الحساب','منح','سحب','السبب','سجل التعيينات','نشط','غير نشط','معلق','استئناف','تعليق','الصلاحيات التشغيلية','صلاحيات المحتوى والبث','صلاحيات الوحدات','صلاحيات Market وCollection والمحتوى','لا توجد سجلات','القسم','المجموعة','الإصدار','جرد الأقسام','المركز فقط','تعيين الأقسام والمرشحين','حالة المجموعة','لم يتم التحقق من الإجراء؛ حدّث الصفحة.']
};
const dictionaries=Object.freeze(Object.fromEntries(Object.entries(rows).map(([lang,values])=>{if(values.length!==keys.length)throw Error('locale_parity');return [lang,Object.freeze(Object.fromEntries(keys.map((k,i)=>[k,values[i]])))]})));
const words=lang=>dictionaries[lang]||dictionaries.en;
let selected={kind:'department_admin',department:'',account:'',cluster:''};
function render(view,{busy,uncertain,submit,navigate,canNavigate,lang,name}){
 const host=document.getElementById('central-admin');host.replaceChildren();host.hidden=view?.role!=='super_admin'||!view?.central;if(host.hidden)return;
 const c=view.central,t=words(lang),locked=busy||uncertain,drafts=root.EchoesFormState?.scope(view.actor,'assignments/super');
 if(drafts)selected={kind:'department_admin',department:'',account:'',cluster:'',...drafts.get('selection')};
 const el=(tag,txt,parent,cls)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;if(parent)parent.append(n);return n};
 const options=(node,items,chosen)=>{node.replaceChildren();for(const [value,label] of items){const o=el('option',label,node);o.value=value}if(items.some(x=>x[0]===chosen))node.value=chosen};
 const label=(parent,text,tag)=>el(tag,'',el('label',text,parent));
 const dname=d=>c.catalog.find(x=>x.code===d)?.label||d;
 const kindName=k=>({department_admin:t.manager,candidate:t.candidate,cluster_status:t.statusChange})[k]||k;
 const status=x=>x?t.active:t.inactive;
 el('h2',t.title,host);el('p',t.boundary,host);
 const formBox=el('section','',host);el('h2',t.assignment,formBox);const form=el('form','',formBox);
 const kind=label(form,t.kind,'select'),department=label(form,t.department,'select'),account=label(form,t.account,'select'),reason=label(form,t.reason,'textarea');
 reason.maxLength=500;reason.required=true;reason.rows=2;
 const current=el('p','',form,'current-role'),button=el('button',t.grant,form);button.type='submit';
 options(kind,[['department_admin',t.manager],['candidate',t.candidate]],selected.kind);
 options(department,c.catalog.filter(d=>d.assignable).map(d=>[d.code,d.label]),selected.department);
 let reasonKey=null;
 function update(){
  selected.kind=kind.value;selected.department=department.value;
  const old=account.value||selected.account;options(account,c.accounts.filter(a=>a.eligible||c.assignments.some(x=>x.kind===kind.value&&x.department===department.value&&x.actor===a.actor&&x.active)).map(a=>[a.actor,a.label]),old);
  selected.account=account.value;
  const r=c.assignments.find(x=>x.kind===kind.value&&x.department===department.value&&x.actor===account.value);
  const nextKey='assignment/'+kind.value+'/'+department.value+'/'+account.value+'/'+(r?.version||0);
  if(reasonKey!==nextKey){reasonKey=nextKey;reason.value=drafts?.get(reasonKey)?.reason||'';}
  current.textContent=status(!!r?.active)+' · '+t.version+' '+(r?.version||0);button.textContent=r?.active?t.revoke:t.grant;
  button.disabled=locked||!account.value||!reason.value.trim();drafts?.put('selection',selected);
 }
 kind.onchange=department.onchange=account.onchange=update;
 reason.oninput=()=>{if(reasonKey)drafts?.put(reasonKey,{reason:reason.value});button.disabled=locked||!account.value||!reason.value.trim()};
 update();
 for(const e of [kind,department,account,reason])e.disabled=locked;
 form.onsubmit=e=>{e.preventDefault();if(button.disabled)return;const r=c.assignments.find(x=>x.kind===kind.value&&x.department===department.value&&x.actor===account.value);submit('central',{kind:kind.value,department:department.value,target:account.value,active:!r?.active,expected:r?.version||0,request:crypto.randomUUID(),reason:reason.value.trim()},reasonKey)};

 const roster=el('section','',host);el('h2',t.assignment,roster);if(!c.assignments.length)el('p',t.empty,roster);
 for(const r of c.assignments){const card=el('article','',roster);el('strong',name(r.actor),card);el('p',dname(r.department)+' · '+kindName(r.kind)+' · '+status(r.active)+' · '+t.version+' '+r.version,card)}
 const cb=el('section','',host);el('h2',t.statusChange,cb);
 if(!view.clusters.length)el('p',t.empty,cb);else{
  const f=el('form','',cb),cl=label(f,t.cluster,'select'),note=label(f,t.reason,'textarea');note.maxLength=500;note.required=true;
  options(cl,view.clusters.map(x=>[x.id,dname(x.department)+' · '+x.title]),selected.cluster);
  const msg=el('p','',f),btn=el('button',t.suspend,f);btn.type='submit';
  let noteKey=null;
  const updateCluster=()=>{selected.cluster=cl.value;const v=view.clusters.find(x=>x.id===cl.value),nextKey=v?'cluster/'+v.id+'/'+v.version:null;if(noteKey!==nextKey){noteKey=nextKey;note.value=noteKey?drafts?.get(noteKey)?.reason||'':''}msg.textContent=v?(v.active?t.active:t.suspended)+' · '+t.version+' '+v.version:'';btn.textContent=v?.active?t.suspend:t.resume;btn.disabled=locked||!v||!note.value.trim();drafts?.put('selection',selected)};
  cl.disabled=note.disabled=locked;cl.onchange=updateCluster;note.oninput=()=>{if(noteKey)drafts?.put(noteKey,{reason:note.value});btn.disabled=locked||!noteKey||!note.value.trim()};updateCluster();
  f.onsubmit=e=>{e.preventDefault();const v=view.clusters.find(x=>x.id===cl.value);if(!v||btn.disabled)return;submit('central',{kind:'cluster_status',department:v.department,target:v.id,active:!v.active,expected:v.version,request:crypto.randomUUID(),reason:note.value.trim()},noteKey)};

 }
 if(canNavigate){const box=el('section','',host);el('h2',t.roleScopes,box);const controls=el('div','',box,'actions');for(const [id,text] of [['delegation',t.contentScopes],['module_delegation',t.moduleScopes],['section_admin',t.sectionScopes]]){const b=el('button',text,controls,'secondary');b.type='button';b.disabled=locked;b.onclick=async()=>{b.disabled=true;try{await navigate(id)}catch{b.disabled=false;el('p',t.error,box,'error')}}}}
 const events=el('section','',host);el('h2',t.audit,events);if(!c.events.length)el('p',t.empty,events);
 for(const e of c.events){const card=el('article','',events);const target=e.kind==='cluster_status'?view.clusters.find(x=>x.id===e.target)?.title||e.target.slice(-8):name(e.target);el('strong',target+' · '+kindName(e.kind),card);el('p',dname(e.department)+' · '+status(e.before_state.active)+' → '+status(e.after_state.active)+' · '+t.version+' '+e.after_state.version,card);el('p',e.reason,card);el('p',new Date(e.at).toLocaleString(lang)+' · '+name(e.actor),card)}
 const inventory=el('section','',host);el('h2',t.catalog,inventory);for(const d of c.catalog)el('p',d.label+' · '+d.areas.join(', ')+(d.assignable?'':' · '+t.centralOnly),inventory);
}
const api=Object.freeze({render,words,dictionaries});if(typeof module==='object')module.exports=api;else root.EchoesCentralAdminUI=api;
})(globalThis);
