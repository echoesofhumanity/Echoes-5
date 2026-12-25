(function(){'use strict';
const $=id=>document.getElementById(id),api=window.EchoesEmbeddedSession,D=window.EchoesModuleDelegation;
const names={academy:'Academy · Eğitim',citizenship:'Dijital vatandaşlık',protection:'Humanitarian / Alert / Missing',projects:'Projeler','civic.P32':'Kurul / Salkım kararları','civic.P33':'Toplantı ve kayıtlar','civic.P34':'İletişim ve talepler',commerce:'Market / Collection',creator:'Üretici ve kurumsal içerik'};
const roles={none:'Yetkiyi geri al',admin:'Academy yönetici',instructor:'Eğitmen',student:'Öğrenci',registrar:'Kayıt görevlisi',applicant:'Başvuru sahibi',reviewer:'İnceleme görevlisi',reporter:'Bildirim sahibi',worker:'Vaka görevlisi',publisher:'Yayın onaylayıcı',coordinator:'Koordinatör',owner:'Proje sahibi',member:'Üye',sender:'Talep sahibi',agent:'İletişim görevlisi'};
const scopes={P07:'Humanitarian',P08:'Alert',P09:'Missing',board:'Kurul',general:'Genel',partnership:'İş birliği',media:'Media',academy:'Academy'};
let view=null,busy=false,uncertain=false;
const p=(parent,text,tag='p')=>{let n=document.createElement(tag);n.textContent=text;parent.append(n);return n};
function status(s,err=false){$('status').textContent=s;$('status').className=err?'error':''}
function opts(el,items,selected){el.replaceChildren();for(const [id,label] of items){const o=document.createElement('option');o.value=id;o.textContent=label;el.append(o)}if(items.some(x=>x[0]===selected))el.value=selected}
const person=()=>view?.candidates.find(c=>c.id===$('person').value);
const name=id=>{const c=view?.candidates.find(c=>c.id===id);return (c?c.label:'Hesap')+' · '+id.slice(-8)}
const scopeName=s=>scopes[s]||s;
function describe(m,s){
 if(m==='commerce')return !s.member?'Üyelik yok':(s.active?'Aktif':'Kapalı')+' · Alışveriş: '+(s.buy?'var':'yok')+' · İnceleme: '+(s.review?'var':'yok')+' · Test cüzdanı: '+(s.wallet?'var':'yok');
 if(m==='creator')return 'Ortak gönderim: '+(s.submit?'var':'yok')+' · Ortak inceleme/yayın: '+(s.editor?'var':'yok');
 if(m.startsWith('civic.'))return s.grants.filter(g=>g.active).map(g=>roles[g.role]+' · '+scopeName(g.scope)).join(' / ')||'Atanmış yetki yok';
 return (s.active?roles[s.role]:'Atanmış aktif yetki yok')+(m==='protection'&&s.active?' · '+s.scopes.map(scopeName).join(', '):'')+(s.blocked?' · Bağlı kayıt korunuyor':'');
}
function renderOverview(c){$('overview').replaceChildren();$('shared-status').replaceChildren();if(!c){p($('overview'),'Atanabilir hesap yok.');return}for(const m of D.all){const host=['commerce','creator'].includes(m)?$('shared-status'):$('overview'),row=document.createElement('div');row.className='module-row';host.append(row);p(row,names[m],'strong');p(row,describe(m,c.modules[m]),'span');if(['commerce','creator'].includes(m))p(row,'Salt okunur','small').className='limited'}}
function renderRole(){const c=person(),m=$('module').value,s=c?.modules[m],r=$('role').value;const useScope=!!s&&D.scoped(m)&&r!=='none'&&r!=='';$('scope-field').hidden=!useScope;$('confirm').checked=false;if(useScope){const available=m==='protection'?['P07','P08','P09']:view.civic_scopes[m.slice(-3)];const active=m==='protection'?(s.scopes.length===1?s.scopes[0]:''):(s.grants.filter(g=>g.active).length===1?s.grants.find(g=>g.active).scope:'');opts($('scope'),[['','Kapsam seçin'],...available.map(k=>[k,scopeName(k)])],active)}}
function renderModule(){const c=person(),m=$('module').value,s=c?.modules[m];$('current').replaceChildren();$('confirm').checked=false;$('assign').hidden=!s||s.blocked||!Object.hasOwn(D.roles,m);
 if(!s){p($('current'),'Önce hesap seçin.');return}p($('current'),describe(m,s));if(s.blocked){p($('current'),'Atamaya bağlı açık kayıtlar var. Önce ilgili görevleri tamamlayın veya devredin.');return}
 const active=m.startsWith('civic.')?s.grants.filter(g=>g.active):null;const selected=m.startsWith('civic.')?(active.length===1?active[0].role:''):s.active?s.role:'none';opts($('role'),[['','Görev seçin'],...D.roles[m].map(r=>[r,roles[r]]),['none',roles.none]],selected);renderRole();
}
function render(){const c=person(),prior=$('person').value,m=$('module').value;$('workspace').hidden=!view;if(!view)return;opts($('person'),view.candidates.map(c=>[c.id,name(c.id)]),prior);opts($('module'),Object.keys(D.roles).map(k=>[k,names[k]]),m);renderOverview(person());renderModule();$('history').replaceChildren();if(!view.events.length)p($('history'),'Henüz modül yetki değişikliği yapılmadı.');for(const e of view.events){const row=document.createElement('article');row.className='event';$('history').append(row);p(row,names[e.module]+' · '+name(e.target),'strong');p(row,'Önce: '+describe(e.module,e.before));p(row,'Sonra: '+describe(e.module,e.after));p(row,new Date(e.at).toLocaleString('tr-TR'),'small')}}
function lock(on){busy=on;for(const id of ['refresh','logout','person','module','role','scope','confirm','save'])$(id).disabled=on}
async function refresh(){if(busy||!api)return;lock(true);try{view=await api.snapshot();uncertain=false;status('Güncel modül yetkileri alındı.')}catch{view=null;status('Modül yönetimi erişimi doğrulanamadı.',true)}finally{lock(false);render()}}
$('person').onchange=()=>{renderOverview(person());renderModule()};$('module').onchange=renderModule;$('role').onchange=renderRole;$('scope').onchange=()=>{$('confirm').checked=false};
$('assign').onsubmit=async e=>{e.preventDefault();if(busy||!api?.writable||!view||!$('confirm').checked)return;if(uncertain){status('Önce Yenile ile önceki işlemi doğrulayın.',true);return}
 const c=person(),m=$('module').value,role=$('role').value,s=c?.modules[m];if(!s||s.blocked||![...D.roles[m],'none'].includes(role))return;
 const value=D.scoped(m)?{role,scope:role==='none'?'':$('scope').value}:{role};try{D.changeRequest(m,c.id,crypto.randomUUID(),s,value)}catch{status('Görev ve kapsamı kontrol edin.',true);return}
 lock(true);try{await api.change(m,c.id,crypto.randomUUID(),s,value);view=await api.snapshot();status('Modül yetkisi kaydedildi ve doğrulandı.')}catch(err){uncertain=!err?.definite;status(uncertain?'İşlem sonucu kesinleşmedi; Yenile ile güncel bilgiyi kontrol edin.':'İşlem reddedildi; güncel durum için Yenile düğmesine dokunun.',true)}finally{lock(false);render()}};
$('refresh').onclick=refresh;$('logout').onclick=async()=>{if(!busy&&api)try{await api.logout()}catch{status('Oturum kapatıldı veya bağlantı kesildi.',true)}};if(api)refresh();else{status('Yalnızca yetkili ortak oturum içinden açılabilir.',true);lock(true)}
})();
