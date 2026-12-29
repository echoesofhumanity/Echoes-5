(function(){'use strict';
const $=id=>document.getElementById(id),api=window.EchoesEmbeddedSession,D=window.EchoesDelegation;
const sectionNames={academy:'Academy içerik kataloğu',P16:'Media',P17:'TV',P19:'Radio',P21:'Sosyal Medya',P23:'Stories',P24:'Kitap ve Edebiyat',P25:'Ayın / Yılın Echoes’u',P31:'Partners ve Sponsorlar',P35:'Nexus / Echoes Hub',none:'İçerik / yayın erişimini geri al'};
const codes={P10:'Academy katalog',P11:'Academy yazılı içerik',P12:'Academy video/ses',...sectionNames};
const roleName=r=>r==='publisher'?'Bölüm yayın yöneticisi':'İçerik editörü';
const leadName={none:'Lider yetkisi yok',lead:'Aktif lider',lead_off:'Lider yetkisi geri alındı',applicant:'Gönüllü başvuru sahibi (korumalı)',coordinator:'Koordinatör (korumalı)'};
let view=null,busy=false,pending=null;
function status(message,error=false){$('status').textContent=message;$('status').className=error?'error':''}
const p=(parent,text,tag='p')=>{const node=document.createElement(tag);node.textContent=text;parent.append(node);return node};
function opts(el,items,selected){el.replaceChildren();for(const [id,label] of items){const o=document.createElement('option');o.value=id;o.textContent=label;el.append(o)}if(items.some(x=>x[0]===selected))el.value=selected;}
const name=id=>{const c=view?.candidates.find(c=>c.id===id);return c?c.label+' · '+id.slice(-8):'Hesap · '+id.slice(-8)};
const scopeText=s=>s.length?s.map(c=>codes[c]||c).join(', '):'Atanmış kapsam yok';
const candidate=()=>view?.candidates.find(c=>c.id===$('person').value);
function renderPerson(){
 const c=candidate();$('current').replaceChildren();$('scope-confirm').checked=false;$('lead-confirm').checked=false;
 $('scope-form').hidden=!c;$('lead-form').hidden=!c||!['none','lead','lead_off'].includes(c.state.lead);
 if(!c){p($('current'),'Atanabilir sentetik hesap bulunamadı.');$('lead-current').textContent='';return}
 p($('current'),'Mevcut görev: '+roleName(c.state.role));p($('current'),'Kapsam: '+scopeText(c.state.scopes));
 $('role').value=c.state.role;const section=Object.entries(D.sections).find(([,v])=>v.length===c.state.scopes.length&&v.every(x=>c.state.scopes.includes(x)))?.[0];
 opts($('section'),[['','Bir bölüm seçin'],...Object.entries(sectionNames)],section||'');
 $('lead-current').textContent=leadName[c.state.lead]+' · Aktif Salkım: '+c.state.active_clusters;
 opts($('lead-mode'),c.state.lead==='lead'?[['false','Lider yetkisini geri al']]:[['true','Lider olarak yetkilendir']]);
 $('lead-form').querySelector('button').disabled=c.state.lead==='lead'&&c.state.active_clusters>0;
}
function renderCluster(){const c=view?.clusters.find(c=>c.id===$('cluster').value);$('cluster-confirm').checked=false;
 const eligible=view?.candidates.filter(x=>x.state.lead==='lead'&&x.id!==c?.lead)||[];
 $('cluster-form').hidden=!c;$('cluster-form').querySelector('button').disabled=!eligible.length;$('cluster-current').textContent=c?'Mevcut lider: '+name(c.lead):'';
 opts($('new-lead'),eligible.map(x=>[x.id,name(x.id)]));$('cluster-empty').textContent=!c?'Henüz aktif Salkım yok. Salkım panelinden oluşturabilirsiniz.':!eligible.length?'Atanabilecek başka bir aktif lider yok.':'';
}
function describe(e,s){if(e.op==='cluster.assign')return name(s.lead)+' · Sürüm '+s.version;if(e.op==='scope.set')return roleName(s.role)+' · '+scopeText(s.scopes);return leadName[s.lead]+' · Aktif Salkım: '+s.active_clusters}
function render(){
 $('workspace').hidden=!view;if(!view)return;
 const prev=$('person').value,cl=$('cluster').value;
 opts($('person'),view.candidates.map(x=>[x.id,name(x.id)]),prev);
 opts($('cluster'),view.clusters.map(x=>[x.id,x.title]),cl);
 renderPerson();renderCluster();$('history').replaceChildren();
 if(!view.events.length)p($('history'),'Henüz yetki işlemi yapılmadı.');
 for(const e of view.events){const a=document.createElement('article');a.className='event';$('history').append(a);p(a,(e.op==='scope.set'?'Bölüm ataması':e.op==='lead.set'?'Lider yetkisi':'Salkım lideri değişikliği')+' · '+(e.op==='cluster.assign'?(view.clusters.find(x=>x.id===e.target)?.title||'Salkım · '+e.target.slice(-8)):name(e.target)),'strong');p(a,'Önce: '+describe(e,e.before));p(a,'Sonra: '+describe(e,e.after));p(a,new Date(e.at).toLocaleString('tr-TR'),'small')}
}
function lock(flag){busy=flag;$('refresh').disabled=flag;$('logout').disabled=flag;for(const f of document.querySelectorAll('form'))for(const x of f.elements)x.disabled=flag}
async function refresh(){if(busy||!api)return;lock(true);try{view=await api.snapshot();pending=null;status('Güncel yetkiler alındı.')}catch{view=null;status('Bu bölüm için yetki doğrulanamadı.',true)}finally{lock(false);render()}}
async function submit(op,target,expected,value){
 if(busy||!view||!api?.writable)return;
 if(api.salkimApprovalRequired&&op!=='scope.set'){status('Salkım atamaları Admin V3 onay kuyruğundan yapılır.',true);return}
 if(pending){status('Önce Yenile düğmesiyle son durumu doğrulayın.',true);return}
 const request=crypto.randomUUID();pending={op,target,request,expected,value};lock(true);
 try{await api.change(op,target,request,expected,value);view=await api.snapshot();pending=null;status('Yetki değişikliği kaydedildi ve doğrulandı.')}
 catch(err){if(err?.definite){pending=null;status('İşlem reddedildi. Güncel yetkileri yenileyin.',true)}else{status('İşlem sonucu kesinleşmedi. Yenile ile kayıt durumunu kontrol edin.',true)}}
 finally{lock(false);render()}
}
$('person').onchange=renderPerson;$('cluster').onchange=renderCluster;$('role').onchange=()=>{$('scope-confirm').checked=false};$('section').onchange=()=>{$('scope-confirm').checked=false};$('new-lead').onchange=()=>{$('cluster-confirm').checked=false};$('lead-mode').onchange=()=>{$('lead-confirm').checked=false};
$('scope-form').onsubmit=e=>{e.preventDefault();const c=candidate(),section=$('section').value;if(!c||!Object.hasOwn(D.sections,section)||!$('scope-confirm').checked)return;submit('scope.set',c.id,c.state,{role:section==='none'?c.state.role:$('role').value,section})};
$('lead-form').onsubmit=e=>{e.preventDefault();const c=candidate();if(c&&$('lead-confirm').checked)submit('lead.set',c.id,c.state,{active:$('lead-mode').value==='true'})};
$('cluster-form').onsubmit=e=>{e.preventDefault();const c=view?.clusters.find(c=>c.id===$('cluster').value);if(c&&$('cluster-confirm').checked)submit('cluster.assign',c.id,{lead:c.lead,version:c.version},{lead:$('new-lead').value})};
$('refresh').onclick=refresh;$('logout').onclick=async()=>{if(!busy&&api)try{await api.logout()}catch{status('Oturum kapatıldı veya bağlantı kesildi.',true)}};
if(api?.salkimApprovalRequired){$('lead-form').closest('section').hidden=true;$('cluster-form').closest('section').hidden=true;}
if(api)refresh();else{status('Yalnızca yetkili ortak oturum içinden açılabilir.',true);$('refresh').disabled=true;$('logout').disabled=true}
})();
