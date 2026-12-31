import {createEnrollment} from './flow.mjs?v=20261230-volunteers';
const panel=document.getElementById('panel');
const add=(tag,txt,cls)=>{const el=document.createElement(tag);if(txt)el.textContent=txt;if(cls)el.className=cls;panel.append(el);return el};
const errors={check_failed:'Oturum doğrulanamadı. Admin V3 girişini kontrol et.',enroll_failed:'Kayıt başlatılamadı. Yeniden kontrol et; yeni bir kayıt otomatik açılmayacak.',verify_failed:'Kod doğrulanamadı veya oturum değişti. Güncel kodu kontrol et; kurulum anahtarını yenileme.',cancel_failed:'Bekleyen kayıt iptal edilemedi. Doğrulanmış kayıtlar silinmedi.',failed:'İşlem doğrulanamadı.'};
let flow,previous='';
function render(s){
 const phaseChanged=previous!==s.phase;previous=s.phase;
 // A busy or error update must not destroy/recreate the active input or reset choices.
 if(!phaseChanged){panel.querySelectorAll('button,input,select').forEach(e=>e.disabled=s.busy||e.dataset.locked==='true');const status=panel.querySelector('[data-status]');if(status)status.textContent=errors[s.error]|| (s.busy?'İşlem sürüyor…':'');return;}
 panel.replaceChildren();document.getElementById('adminMfaBack').hidden=true;
 const btn=(txt,fn,secondary=false)=>{const el=add('button',txt,secondary?'secondary':undefined);el.type='button';el.disabled=s.busy;el.addEventListener('click',fn);return el};
 const choice=items=>{const el=add('select');el.setAttribute('aria-label','Doğrulayıcı');for(const f of items){const opt=document.createElement('option');opt.value=f.id;opt.textContent=f.label;el.append(opt)}return el};
 const code=()=>{const label=add('label','Doğrulayıcıdaki 6 haneli kod');const el=add('input');el.type='text';el.id='totp-code';label.htmlFor=el.id;el.inputMode='numeric';el.autocomplete='one-time-code';el.maxLength=6;return el};
 if(s.phase==='checking')add('p','Oturum kontrol ediliyor…');
 if(s.phase==='enroll'){
  add('h2','Doğrulayıcı kur');
  add('p','Yeni doğrulayıcı doğrulandığında bu hesabın diğer oturumları kapanabilir. Diğer Süper Admin hesabına erişebildiğinden emin ol.');
  const check=add('label');const box=document.createElement('input');box.type='checkbox';check.append(box,document.createTextNode('Bu hesabı doğrulayıcıya bağlamayı kabul ediyorum.'));
  const go=btn('Kurulumu başlat',()=>flow.enroll());go.dataset.locked='true';go.disabled=true;
  box.addEventListener('change',()=>{go.dataset.locked=String(!box.checked);go.disabled=!box.checked});
 }
 if(s.phase==='setup'){
  add('h2','TOTP kurulumu');add('p','Telefonundaki doğrulayıcıda kurulum anahtarını elle gir. Hesap adı Echoes Admin V3, tür zamana dayalı.');
  add('p',s.pending.secret,'secret');
  const input=code();btn('Kodu doğrula',()=>{if(!/^\d{6}$/.test(input.value))return input.focus();const value=input.value;input.value='';flow.verify(s.pending.id,value)});
  btn('Bekleyen kaydı iptal et',()=>{if(confirm('Yalnız bu bekleyen kaydı iptal et?'))flow.cancel(s.pending.id)},true);
 }
 if(s.phase==='challenge'){
  add('h2','Mevcut doğrulayıcı ile giriş');const select=choice(s.factors),input=code();btn('Kodu doğrula',()=>{if(!/^\d{6}$/.test(input.value))return input.focus();const value=input.value;input.value='';flow.verify(select.value,value)});
 }
 if(s.phase==='orphan'){
  add('h2','Bekleyen doğrulayıcı kaydı');add('p','Yarım kalan, doğrulanmamış kaydı iptal edebilir ve yeniden başlayabilirsin. Doğrulanmış cihazlar kaldırılmaz.');
  const select=choice(s.factors);btn('Seçili bekleyen kaydı iptal et',()=>{if(confirm('Yalnız seçili doğrulanmamış kaydı iptal et?'))flow.cancel(select.value)},true);
 }
 if(s.phase==='verified'){
  add('h2','MFA oturumu doğrulandı','success');document.getElementById('adminMfaBack').hidden=false;add('p','Doğrulayıcı ve yönetici oturumu sunucuda doğrulandı. Yetkili çalışma alanına güvenli olarak dönebilirsin.');
 }
 if(s.phase==='blocked'||s.phase==='closed'){add('h2','Oturum veya doğrulayıcı kontrolü gerekli');add('p','Mevcut Admin V3 oturumunu kontrol et. Yeni doğrulayıcı otomatik oluşturulmadı.');}
 const status=add('p',errors[s.error]|| (s.busy?'İşlem sürüyor…':''),'error');status.dataset.status='true';
 if(s.busy)panel.querySelectorAll('button,input,select').forEach(e=>e.disabled=true);
}
try{
 const requested=new URLSearchParams(location.search).get('entry');
 const entry=['creator','appointments','volunteers'].includes(requested)?requested:'admin';
 if(entry==='creator') {const back=document.getElementById('adminMfaBack');back.href='../creator-editor.html';back.textContent='Creator editörüne dön';}
 if(entry==='appointments'){const back=document.getElementById('adminMfaBack');back.href='appointments.html';back.textContent='Merkezi atamalara dön';}
 if(entry==='volunteers'){const back=document.getElementById('adminMfaBack');back.href='volunteers.html';back.textContent='Salkım ve gönüllülere dön';}
 flow=createEnrollment(window.db,render,entry);
 window.db.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||event==='USER_UPDATED')flow.close();else flow.observeSession(session?.user?.id)});
 window.addEventListener('pagehide',()=>flow.close());
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 document.getElementById('adminMfaExit').addEventListener('click',async()=>{window.EchoesFormState?.clear();try{const r=await window.db.auth.signOut();if(r.error)throw Error();location.replace('login.html')}catch{panel.textContent='Çıkış doğrulanamadı. Tekrar deneyin.'}});
 flow.start();
}catch{panel.textContent='Doğrulama ekranı açılamadı. Mevcut Admin V3 oturumuna dön.';}

