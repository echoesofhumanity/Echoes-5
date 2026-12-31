'use strict';
const Q=window.EchoesMobileQA, F=document.querySelector('#frame'), list=document.querySelector('#result'), summary=document.querySelector('#summary'), run=document.querySelector('#run');
const ids=Q.ids, $=(d,s)=>d.querySelector(s), doc=()=>F.contentDocument, pause=ms=>new Promise(r=>setTimeout(r,ms));
let passes=0, seq=0, width=360, phase='';
const ck=(b,m)=>{if(!b)throw Error(m)};
async function until(f,m){for(let i=0;i<160;i++){try{const v=f();if(v)return v}catch{}await pause(35)}throw Error(m||'Zaman aşımı')}
function log(text,ok=true){const li=document.createElement('li');li.textContent=(ok?'✓ ':'✗ ')+width+' px — '+text;li.className=ok?'pass':'fail';list.append(li);if(ok)passes++;summary.textContent=passes+' kontrol başarılı; '+(ok?'test sürüyor':'hata oluştu')}
function visible(e){return !!e&&e.getClientRects().length>0&&!e.closest('[hidden]')}
function input(e,v){ck(e,'Alan bulunamadı');if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new e.ownerDocument.defaultView.Event(e.tagName==='SELECT'||e.type==='checkbox'?'change':'input',{bubbles:true}))}
function button(e){ck(e&&visible(e)&&!e.disabled,'Düğme hazır değil');e.click()}
function submit(form){ck(form&&visible(form)&&form.checkValidity(),'Form geçersiz');button($ (form,'button[type=submit]')||$(form,'button'))}
function layout(d){const w=d.defaultView.innerWidth;ck(d.documentElement.scrollWidth<=w+2,'Yatay taşma: '+d.documentElement.scrollWidth+' / '+w);ck([...d.querySelectorAll('button,input,textarea,select')].filter(visible).every(e=>{let r=e.getBoundingClientRect();return r.width>0&&r.left>=-2&&r.right<=w+2}),'Düğme veya alan ekran dışına taşıyor')}
async function open(path,role,aal='aal2'){
 if(role!==undefined)Q.login(role,aal);
 let token=String(++seq),loc=path+(path.includes('?')?'&':'?')+'qa='+token;
 F.src=loc;await until(()=>F.contentWindow.location.pathname.endsWith(path.split('?')[0])&&new URL(F.contentWindow.location.href).searchParams.get('qa')===token&&doc()?.readyState==='complete','Sayfa açılmadı: '+path);return doc();
}
async function panel(d){let b=await until(()=>visible($(d,'#centralAppointmentButton'))&&$(d,'#centralAppointmentButton'),'Merkezi atamalar açılmadı');button(b);const p=await until(()=>{let el=$(d,'#centralAppointmentFrame iframe');return el?.contentDocument?.readyState==='complete'&&$(el.contentDocument,'#role')?.textContent&&el.contentDocument},'Atama paneli hazır değil');layout(p);return p}
const state=()=>Q.inspect();
const opCount=op=>state().calls.filter(c=>c.op===op).length;
function card(d,selector,title){return [...d.querySelectorAll(selector)].find(e=>e.querySelector('h3,strong')?.textContent.includes(title))}
function details(d,selector,kind){
 const all=[...d.querySelectorAll(selector)];
 return all.find(e=>e.querySelector('summary')?.textContent===kind);
}
function expand(e){ck(e,'Form bulunamadı');if(!e.open)$(e,'summary').click();return e.querySelector('form')}
const keys=(d,k)=>d.defaultView.EchoesVolunteerServerI18n.tr[k]||d.defaultView.EchoesVolunteerI18n.tr[k]||k;
async function leadPage(role='lead'){const d=await open('admin-v3/volunteers.html',role);await until(()=>visible($(d,'#workspace')),'Lider çalışma alanı açılmadı');layout(d);return d}
async function applicant(role='volunteer'){localStorage.setItem('echoes.language','tr');sessionStorage.setItem('echoes.language','tr');const d=await open('volunteer-application.html',role,'aal1');await until(()=>visible($(d,'#workspace')),'Gönüllü alanı açılmadı');layout(d);return d}
async function refresh(d){button($(d,'#refresh'));await pause(150)}
async function cycle(w){
 width=w;document.querySelector('#viewport').textContent='Mobil · '+w+' px';F.width=w;F.style.width=w+'px';Q.reset();sessionStorage.clear();localStorage.setItem('echoes.language','tr');sessionStorage.setItem('echoes.language','tr');
 let d,p;
 phase='1. Kapalı başvuru';
 d=await open('volunteer-application.html',null,'aal1');await until(()=>$(d,'#gateStatus')?.textContent.includes('henüz açılmadı'),'Kapalı hizmet uyarısı yok');ck(!visible($(d,'#login')),'Kapalı hizmette giriş formu açık');layout(d);log('Hizmet kapalıyken giriş ve başvuru formu görünmüyor');
 phase='2. MFA geçidi';
 d=await open('admin-v3/login.html','super','aal1').catch(()=>doc());
 await until(()=>F.contentWindow.location.pathname.endsWith('/mfa.html'),'AAL1 yönetici MFA sayfasına gitmedi');
 ck(!F.contentWindow.location.pathname.endsWith('/index.html'),'MFA öncesi Dashboard açıldı');log('AAL1 Süper Admin, Dashboard yerine MFA sayfasına yönleniyor (sentetik oturum)');
 phase='3. Merkezi atama';
 d=await open('admin-v3/qa-super.html','super');p=await panel(d);
 const grant=async(kind,actor)=>{
  const f=await until(()=>$(p,'#central-admin form'),'Atama formu yok'), selects=f.querySelectorAll('select');
  input(selects[0],kind);input(selects[1],'academy');input(selects[2],ids[actor]);input($(f,'textarea'),'TEST — kabul gerekçesi');submit(f);
  await until(()=>state().assignments.some(x=>x.kind===kind&&x.actor===ids[actor]&&x.active),'Atama kaydedilmedi');
  await until(()=>$(p,'#central-admin form')&&!$(p,'#refresh').disabled,'Atama paneli güncellenmedi');
 };
 let draftForm=await until(()=>$(p,'#central-admin form'));input(draftForm.querySelectorAll('select')[1],'academy');input(draftForm.querySelectorAll('select')[2],ids.department);input($(draftForm,'textarea'),'TEST yenileme gerekçesi');button($(p,'#refresh'));await until(()=>!$(p,'#refresh').disabled&&$(p,'#central-admin textarea')?.value==='TEST yenileme gerekçesi','Atama gerekçesi yenilemede kayboldu');log('Atama gerekçesi yenilemede kalıcı');await grant('department_admin','department');await grant('candidate','lead');await grant('candidate','replacement');log('Süper Admin üç atamayı tamamlıyor; adaylar erişim kazanmıyor');
 phase='4. Bölüm teklifi';
 d=await open('admin-v3/appointments.html','department');p=await panel(d);ck(!visible($(p,'#central-admin')),'Bölüm yöneticisine merkez yetkisi açıldı');ck(visible($(p,'#submit-panel')),'Teklif formu yok');
 const propose=async(title)=>{input($(p,'#department'),'academy');input($(p,'#leader'),ids.lead);input($(p,'#name'),title);submit($(p,'#submit'));await until(()=>state().proposals.some(x=>x.title===title&&x.state==='pending'),'Teklif eklenmedi');await until(()=>!$(p,'#refresh').disabled,'Teklif paneli güncellenmedi')};
 input($(p,'#department'),'academy');input($(p,'#leader'),ids.lead);input($(p,'#name'),'TEST taslak teklif');button($(p,'#refresh'));await until(()=>!$(p,'#refresh').disabled&&$(p,'#name').value==='TEST taslak teklif','Teklif yenilemede kayboldu');log('Salkım teklifi yenilemede kalıcı');await propose('TEST Academy Atölye');await propose('TEST Academy Ret');
 ck(state().clusters.length===0,'Onay öncesinde Salkım açıldı');log('Bölüm yöneticisi teklif oluşturabiliyor; onay öncesi Salkım aktif değil');
 phase='5. Merkezi karar';
 d=await open('admin-v3/qa-super.html','super');p=await panel(d);ck(!visible($(p,'#submit-panel')),'Süper Admin teklif formuna yönlendi');
 let good=card(p,'#queue article','TEST Academy Atölye');button($(good,'.actions button'));await until(()=>state().proposals.some(x=>x.title==='TEST Academy Atölye'&&x.state==='approved'),'Onay işlenmedi');await until(()=>!$(p,'#refresh').disabled,'Karar güncellenmedi');
 let bad=card(p,'#queue article','TEST Academy Ret');input($(bad,'textarea'),'TEST ret gerekçesi');button($(bad,'.actions button.secondary'));await until(()=>state().proposals.some(x=>x.title==='TEST Academy Ret'&&x.state==='rejected'),'Ret işlenmedi');
 ck(state().clusters.length===1,'Reddedilen teklif Salkım açtı');log('Onaylanan Salkım aktif; gerekçeli ret aktif listeye girmiyor');
 phase='6. Gönüllü hizmeti ve oturum';
 Q.service(true,true);d=await open('volunteer-application.html',null,'aal1');await until(()=>visible($(d,'#login')),'Mevcut hesapla giriş yok');input($(d,'#email'),'volunteer@example.invalid');input($(d,'#password'),'fixture-only');submit($(d,'#login'));await until(()=>visible($(d,'#workspace')),'Gönüllü girişi başarısız');
 ck(!d.body.innerText.includes('TEST Academy Ret'),'Reddedilen salkım gönüllüye açıldı');ck($(d,'.notice-text').textContent.startsWith('<script>')&&!$(d,'.notice-text script'),'Bildirim HTML olarak işlendi');layout(d);log('Gönüllü mevcut hesapla giriş yapıyor; yalnız aktif Salkım ve metin olarak güvenli bildirim');
 phase='7. Başvuru';
 let cl=card(d,'#workspace article','TEST Academy Atölye');let form=expand($(cl,'details'));input($(form,'input[type=text]'),'TEST Gönüllü');input($(form,'textarea'),'Eğitim desteği');input(form.querySelectorAll('input[type=text]')[1],'Haftada 1 saat');input($(form,'input[type=checkbox]'),true);
 input($(d,'#ui'),'en');await until(()=>d.documentElement.lang==='en'&&d.querySelector('title').textContent.includes('Volunteer'),'Başlık dili değişmedi');
 cl=card(d,'#workspace article','TEST Academy Atölye');form=expand($(cl,'details'));ck($(form,'input[type=text]').value==='TEST Gönüllü'&&$(form,'textarea').value==='Eğitim desteği','Dil değişiminde taslak kayboldu');
 input($(d,'#ui'),'tr');d=await open('volunteer-application.html');await until(()=>visible($(d,'#workspace')),'Yenileme sonrası alan açılmadı');ck(d.documentElement.lang==='tr'&&$(d,'#ui').value==='tr'&&d.querySelector('title').textContent.includes('Gönüllü'),'Dil yenilemede kayboldu');cl=card(d,'#workspace article','TEST Academy Atölye');form=expand($(cl,'details'));ck($(form,'input[type=text]').value==='TEST Gönüllü'&&$(form,'textarea').value==='Eğitim desteği'&&form.querySelectorAll('input[type=text]')[1].value==='Haftada 1 saat','Tam yenilemede başvuru taslağı kayboldu');ck(!$(form,'input[type=checkbox]').checked,'Onay kutusu izinsiz geri yüklendi');ck(state().applications.length===0,'Taslak otomatik gönderildi');log('Dil ve başvuru alanları tam yenilemede korunuyor; onay yeniden gerekiyor');
 input($(form,'input[type=checkbox]'),true);submit(form);
 await until(()=>state().applications.length===1&&card(d,'#workspace article','TEST Gönüllü'),'Taslak kaydedilmedi');
 let app=card(d,'#workspace article','TEST Gönüllü');button($(app,'.actions button'));await until(()=>state().applications[0].state==='submitted','Başvuru gönderilmedi');ck(state().applications[0].notice_revision==='fixture-v1','Bildirim sürümü bağlanmadı');log('Taslak ve başvuru ayrı; bildirim sürümü kayıtla birlikte gönderiliyor');
 phase='8. Kendi alanı';
 d=await applicant('other');ck(!d.body.innerText.includes('TEST Gönüllü'),'Başka kişinin başvurusu görüldü');log('Başka gönüllünün oturumunda başvuru görünmüyor');
 phase='9. Lider MFA';
 // Direct operational entry should not open until the synthetic assurance becomes AAL2.
 d=await open('admin-v3/volunteers.html','lead','aal1').catch(()=>doc());await until(()=>F.contentWindow.location.pathname.endsWith('/mfa.html')&&F.contentWindow.location.search.includes('entry=volunteers'),'Lider MFA öncesi engellenmedi');log('Salkım lideri MFA olmadan operasyon paneline geçemiyor');
 phase='10. Lider onayı';
 d=await leadPage();app=card(d,'#workspace article','TEST Gönüllü');ck(app,'Lider başvuruyu göremedi');form=expand(details(app,'details',keys(d,'approve')));input($(form,'textarea'),'TEST kabul');submit(form);
 await until(()=>state().members[0]?.state==='orientation','Onay sonrası uyum kaydı açılmadı');await until(()=>[...d.querySelectorAll('#workspace article details summary')].some(x=>x.textContent===keys(d,'activate')),'Uyum formu yok');
 let act=details(d,'#workspace article details',keys(d,'activate'));form=expand(act);input($(form,'input[type=checkbox]'),true);submit(form);await until(()=>state().members[0]?.state==='active','Üyelik etkinleşmedi');log('Lider başvuruyu onaylıyor; uyum tamamlanınca üyelik etkinleşiyor');
 phase='11. Görev ve duyuru';
 let nd=await until(()=>details(d,'#workspace details',keys(d,'newTask')),'Görev formu yok');form=expand(nd);input($(form,'input[type=text]'),'TEST Görev');input($(form,'textarea'),'TEST eğitim görevi');submit(form);await until(()=>state().tasks.length===1,'Görev kaydedilmedi');
 nd=await until(()=>details(d,'#workspace details',keys(d,'newNotice')),'Duyuru formu yok');form=expand(nd);input($(form,'input[type=text]'),'TEST Duyuru');input($(form,'textarea'),'TEST duyuru metni');submit(form);await until(()=>state().notices.length===1&&card(d,'#workspace article','TEST Duyuru'),'Duyuru kaydedilmedi');
 button($(card(d,'#workspace article','TEST Duyuru'),'.actions button'));await until(()=>state().notices[0].state==='published','Duyuru yayımlanmadı');log('Etkin üyeye görev atandı; lider duyuruyu yayımladı');
 phase='12. Gönüllü görev';
 d=await applicant();let task=card(d,'#workspace article','TEST Görev');ck(task&&card(d,'#workspace article','TEST Duyuru'),'Üye görev/duyuruya ulaşamadı');button($(task,'.actions button'));await until(()=>state().tasks[0].state==='in_progress','Görev başlamadı');await until(()=>details(card(d,'#workspace article','TEST Görev'),'details',keys(d,'finish')),'Tamamlama formu yok');
 task=card(d,'#workspace article','TEST Görev');form=expand(details(task,'details',keys(d,'finish')));input($(form,'textarea'),'TEST tamamlandı');submit(form);await until(()=>state().tasks[0].state==='review','Görev incelemeye gitmedi');log('Gönüllü görevini başlatıp incelemeye gönderiyor');
 phase='13. Tamamlama';
 d=await leadPage();task=card(d,'#workspace article','TEST Görev');form=expand(details(task,'details',keys(d,'accept')));input($(form,'textarea'),'TEST tamam');submit(form);await until(()=>state().tasks[0].state==='done','Görev tamamlanmadı');log('Lider görevi kabul ediyor; durum tamamlandı');
 phase='14. Askıya alma / yetki kaybı';
 d=await open('admin-v3/qa-super.html','super');p=await panel(d);ck(p.querySelector('#clusters').textContent.includes('1'),'Merkezi özet eksik');const clusterForm=p.querySelectorAll('#central-admin form')[1];input($(clusterForm,'textarea'),'TEST askıya alma');submit(clusterForm);await until(()=>state().clusters[0].active===false,'Salkım askıya alınmadı');
 d=await open('admin-v3/volunteers.html','lead');await until(()=>visible($(d,'#volunteerGate')),'Askıya alınan lider kapısı görünmedi');ck(!visible($(d,'#workspace')),'Askıya alınan lider çalışma alanını görüyor');log('Süper Admin askıya aldığında lider erişimi kapanıyor');
 phase='15. Başvurular duraklatıldı / geri çekme';
 Q.service(true,false);d=await applicant();ck(d.body.innerText.includes('Yeni başvurular ve taslak değişiklikleri kapalı'),'Duraklatma bildirimi yok');ck(!d.body.innerText.includes('TEST Görev'),'Askıdaki Salkım görevi görünür kaldı');app=card(d,'#workspace article','TEST Gönüllü');button($(app,'.actions button'));await until(()=>state().applications[0].state==='withdrawn','Mevcut başvuru geri çekilemedi');log('Başvuru kapalıyken yeni kayıt yok; eski başvuru geri çekilebiliyor');
 phase='16. RTL ve çıkış';
 input($(d,'#ui'),'ar');ck(d.documentElement.dir==='rtl','Arapça RTL değil');layout(d);button($(d,'#logout'));await until(()=>visible($(d,'#login')),'Çıkış sonrası giriş gösterilmedi');ck(!visible($(d,'#workspace')),'Çıkış çalışma alanını temizlemedi');log('Arapça RTL, yatay taşma kontrolü, çıkışta çalışma alanı kapalı');
}
run.onclick=async()=>{run.disabled=true;list.replaceChildren();passes=0;try{await cycle(360);await cycle(390);summary.textContent='BAŞARILI — '+passes+'/38 mobil arayüz kontrolü geçti. Sunucu ve kimlik doğrulaması sentetik fixture; üretime bağlantı yok.';summary.className='pass'}catch(e){log(phase+': '+e.message,false);summary.className='fail';summary.textContent='KONTROL DURDU — '+passes+' başarılı; '+phase+': '+e.message}finally{run.disabled=false}};
