# Echoes-5 — bütün portal ve kod yazmadan içerik yönetimi envanteri

15 Aralık 2026. Bu belge **envanter ve tamamlanma planıdır; final kabul belgesi değildir.** Kaynakta düğme/form bulunması canlı hizmetin çalıştığı anlamına gelmez. “Kanıtlanmadı”, “yok” ile aynı değildir; başka sistemdeki işin varlığını reddetmez.

## İncelemenin sınırı

- Güncel Main salt okunur alındı: `945f20e5b8927a1650a70943fb5cce8e32f33fb0`.
- Entegrasyon dalının kayıtları ayrı değerlendirildi: `2fc3213ecbb0347c3feaf1f3ce5acf101c832594` (integration/commerce-v4124).
- Main, Admin V3, Oracle, canlı sunucu, güvenlik ayarı, yedek veya gerçek veriye yazılmadı; giriş denemesi yapılmadı. Bu görevde yalnız envanter belgeleri hazırlanır.
- Ana kaynaktaki bütün kök HTML girişleri tarandı; 68 girişin form/dosya seçici/script dökümü JSON ekindedir. Pilot/legacy dosyası ayrıca tamamlanmış bölüm sayılmaz. Dinamik JS ile yaratılan kontroller için ilgili JS de incelendi; “HTML dosya girişi yok” tek başına nihai yokluk kanıtı değildir.
- Önceki commerce kanıtları korunur: 139 yerel kontrol; gerçek sentetik karma ödeme/iadeler/korunan indirme; müşteri dil/düzen kabulü. Bunlar portalın diğer alanlarına genellenmez. Son özel test yayını hazır; normal sahip erişimi ve kalan son tarayıcı/cihaz kontrolleri açık.

## Yeniden kullanılabilecek üç somut örnek

**Admin V3 medya:** `admin-v3/media/media.js` echoes-media deposuna dosya yükleme, media_assets kaydı, sürükle-bırak, ilerleme, tür/boyut politikası, büyük dosyada tus/resumable aktarım ve önizleme bağlantısı içeriyor. Bu doğrudan dosya yükleme için gerçek kaynak örneğidir. Bu incelemede mevcut üretim rollerinin/RLS'nin veya yüklemenin canlı başarısı test edilmedi. İlan edilen dosya limitleri ücretsiz kapasite garantisi değildir. Admin V3'e müdahale edilmez; işleyişi ortak yapı için referans alınır.

**Admin V3 içerik:** content_items üzerinde metin ve metadata formu, taslak/inceleme/yayın/arşiv ile içerik kütüphanesi var. Ancak kapak URL'si ve file_path elle giriliyor. Kullanıcının istediği tek ekranda dosya seçip doğru bölüme yayımlama deneyimi, bütün portal okuyucularına bağlı olarak doğrulanmış değil.

**Sosyal Medya / Creator Portal:** kullanıcının belirttiği örnek bulundu. creator-portal.html dosya alıyor; Radio, TV, News, Social, Stories, Academy veya editör seçimi kanalları ve Instagram/TikTok/YouTube/Facebook/X/LinkedIn tercihleri var. creator-editor.html inceleme ve dosya erişimi içeriyor. social-media.html ise şu an tanıtım ağırlıklı. İçerik yüklemek/kanal seçmek, dış sosyal platforma otomatik yayımlamak veya Radio/TV yayın akışına eklemek değildir. Main Creator kaynağı üretim Supabase adresine bağlı; izole test aracı olarak kullanılmayacak.

## Bütün bölüm envanteri

P0 ortak temel; P1 önce tamamlanacak içerik iş akışları; P2 sonraki bölüm işlemleri; P3 sunucu/haricî hizmet kabulü ayrıca gerekenler. Öncelik, aynı anda her alanda geliştirme başlatma kararı değildir.

### P01 · Ana sayfa ve ortak kartlar

- **Main:** Statik sayfa/kart kaynakları var.
- **Entegrasyon dalı / kanıt:** Ortak menü ve ilk yükleme düzeltmeleri dalda.
- **Kodsuz yükleme bugün:** Bölüme bağlı görsel içerik düzenleyicisi doğrulanmadı.
- **Tamamlanacak:** Kart metni, kapak, bağlantı, sıra, dil ve yayından kaldırma.
- **İşi yapacak roller:** Bölüm admini + yayıncı
- **Bağlantı / öncelik:** İçerik API + portal okuyucusu · P1
- **Kaynak:** [index.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/index.html), [components/header/header.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/components/header/header.html)

### P02 · Hakkımızda

- **Main:** Statik çok dilli bölüm mevcut.
- **Entegrasyon dalı / kanıt:** Ortak kabuk düzeltmeleri dalda.
- **Kodsuz yükleme bugün:** Doğrudan sayfa içeriği yönetimi kanıtlanmadı.
- **Tamamlanacak:** Metin, görsel, değer kartı ve çeviri sürümleri.
- **İşi yapacak roller:** Kurumsal editör + yayıncı
- **Bağlantı / öncelik:** CMS okuyucu eşlemesi · P2
- **Kaynak:** [about.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/about.html)

### P03 · Vizyon, Misyon, Manifesto

- **Main:** Üç ayrı statik bölüm mevcut.
- **Entegrasyon dalı / kanıt:** Ortak kabuk düzeltmeleri dalda.
- **Kodsuz yükleme bugün:** Yazılı kaynak değiştirmek hâlâ gerekiyor.
- **Tamamlanacak:** Sürümlü zengin metin, çeviri, önizleme ve insan onayı.
- **İşi yapacak roller:** Kurumsal editör + yayıncı
- **Bağlantı / öncelik:** CMS + sürümleme · P2
- **Kaynak:** [vision.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/vision.html), [mission.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/mission.html), [manifesto.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/manifesto.html)

### P04 · Projeler

- **Main:** Tanıtım bölümü; sayfada form yok.
- **Entegrasyon dalı / kanıt:** Operasyonel proje zinciri tamamlanmış değil.
- **Kodsuz yükleme bugün:** Proje yöneticisi için yayın paneli kanıtlanmadı.
- **Tamamlanacak:** Proje aç, kapak/belge/video ekle, ekip, aşama, sonuç ve arşiv.
- **İşi yapacak roller:** Proje sorumlusu + bölüm admini
- **Bağlantı / öncelik:** Kalıcı proje kaydı + dosya sahipliği · P2
- **Kaynak:** [projects.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/projects.html)

### P05 · Gönüllüler ve salkımlar

- **Main:** Tanıtım sayfası; katılım formu bu kaynakta yok.
- **Entegrasyon dalı / kanıt:** Doğrulanmış gönüllü yaşam döngüsü açık.
- **Kodsuz yükleme bugün:** Başvuru ve ekip içerik paneli kanıtlanmadı.
- **Tamamlanacak:** Başvuru, görev, salkım duyurusu, belge ve onay; sınırlı görünürlük.
- **İşi yapacak roller:** Başvuran + salkım admini
- **Bağlantı / öncelik:** Kimlik + özel kayıt/API · P2
- **Kaynak:** [volunteers.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/volunteers.html)

### P06 · Dijital vatandaşlık / Join

- **Main:** Tanıtım sayfası; kayıt formu bu kaynakta yok.
- **Entegrasyon dalı / kanıt:** Üretim üyeliği kabulü yok.
- **Kodsuz yükleme bugün:** Üyelik/profil yükleme zinciri kanıtlanmadı.
- **Tamamlanacak:** Kendi profili ve izinli ekleri, üyelik onayı, duyurular.
- **İşi yapacak roller:** Vatandaş + üyelik admini
- **Bağlantı / öncelik:** Üyelik/RBAC + gizlilik · P2
- **Kaynak:** [join.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/join.html)

### P07 · Humanitarian Action / Response

- **Main:** Tanıtım ve ayrı sentetik Response kaynakları mevcut.
- **Entegrasyon dalı / kanıt:** Gerçek vaka üretim kabulü yok.
- **Kodsuz yükleme bugün:** Ortak halka açık medya alanı bu iş için yeterli değil.
- **Tamamlanacak:** Korunan vaka, kanıt eki, yetkili görevlendirme; yayın için ayrı redaksiyon/onay.
- **İşi yapacak roller:** Yetkili vaka görevlisi
- **Bağlantı / öncelik:** Özel vaka API + erişim kaydı · P3
- **Kaynak:** [humanitarian-action.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/humanitarian-action.html)

### P08 · Echoes Alert

- **Main:** Uyarı arayüzü mevcut; operasyonel kaynak/teslim kabulü ayrı.
- **Entegrasyon dalı / kanıt:** Sentetik kapsam üretim uyarısı değildir.
- **Kodsuz yükleme bugün:** Yetkili uyarı yükleme/yayın zinciri doğrulanmadı.
- **Tamamlanacak:** Başlık, bölge, süre, görsel, aciliyet, doğrulama ve geri çekme.
- **İşi yapacak roller:** Yetkili uyarı editörü + yayıncı
- **Bağlantı / öncelik:** Doğrulanmış uyarı kaynağı/API · P3
- **Kaynak:** [echoes-alert.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/echoes-alert.html)

### P09 · Echoes Missing

- **Main:** Kayıp bildirim sayfası mevcut.
- **Entegrasyon dalı / kanıt:** Gerçek kişi verisiyle test yapılmadı.
- **Kodsuz yükleme bugün:** Korunan başvuru ve yayın onayı tamamlanmış değil.
- **Tamamlanacak:** Fotoğraf/başvuru eki, doğrulama, sınırlı yayın, güncelleme ve geri çekme.
- **İşi yapacak roller:** Yetkili vaka editörü + yayıncı
- **Bağlantı / öncelik:** Özel kayıt + yayın görünümü · P3
- **Kaynak:** [echoes-missing.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/echoes-missing.html)

### P10 · Academy program kataloğu / kampüs

- **Main:** Program ve okul tanıtımları/katalog okuyucusu mevcut.
- **Entegrasyon dalı / kanıt:** Özgün okuma taslakları dalda; üretim ders yayını değil.
- **Kodsuz yükleme bugün:** Program yükleme/yönetim paneli doğrulanmadı.
- **Tamamlanacak:** Program aç, eğitmen ata, kapak/takvim/önkoşul/başvuru yönet.
- **İşi yapacak roller:** Academy admini + editör
- **Bağlantı / öncelik:** Kalıcı eğitim kataloğu/API · P1
- **Kaynak:** [academy.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/academy.html), [academy-campus.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/academy-campus.html), [academy-program.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/academy-program.html)

### P11 · Academy yazılı ders ve kitapçık

- **Main:** Müfredat/katalog kaynakları mevcut; metin dosyalarıyla yönetim var.
- **Entegrasyon dalı / kanıt:** 32 Türkçe taslak okuma; ilk dersin dokuz dil sürümleri dalda.
- **Kodsuz yükleme bugün:** Creator kanal tercihi Academy var; ders/hafta yayınına otomatik bağlantı kanıtlanmadı.
- **Tamamlanacak:** PDF/zengin metin yükle, ders/haftaya bağla, kaynak/uzman onayı ve dil sürümü.
- **İşi yapacak roller:** Eğitmen + Academy editörü
- **Bağlantı / öncelik:** Dosya/CMS + ders eşlemesi · P1
- **Kaynak:** [academy/catalog/academy-catalog-reader.js](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/academy/catalog/academy-catalog-reader.js), [creator-portal.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/creator-portal.html)

### P12 · Academy video, ses ve altyazı

- **Main:** Learning Lab oynatıcı alanı sentetik; gerçek video kabulü yok.
- **Entegrasyon dalı / kanıt:** Okuma ve Lab bağları geliştirildi.
- **Kodsuz yükleme bugün:** Eğitmen için kalıcı video ders yükleme zinciri yok.
- **Tamamlanacak:** Video/ses, kapak, VTT/SRT, transkript, süre, ders ataması ve özel erişim.
- **İşi yapacak roller:** Eğitmen + Academy editörü
- **Bağlantı / öncelik:** Depolama + medya işleme/oynatıcı · P1
- **Kaynak:** [academy-learning-lab.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/academy-learning-lab.html), [academy/catalog/academy-media-bridge.js](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/academy/catalog/academy-media-bridge.js)

### P13 · Learning Lab, ödev, sınav, ilerleme

- **Main:** Sentetik sınıf/izin/oturum modülleri var.
- **Entegrasyon dalı / kanıt:** Vaka/haftalık/final soru taslakları salt okunur bağlandı.
- **Kodsuz yükleme bugün:** Kalıcı ödev teslimi/notlandırma üretim kabulü yok.
- **Tamamlanacak:** Ödev eki, öğrenci teslimi, eğitmen geri bildirimi; cevap anahtarı ayrı yetkili alan.
- **İşi yapacak roller:** Öğrenci + eğitmen
- **Bağlantı / öncelik:** LMS kimliği/ilerleme/değerlendirme API · P2
- **Kaynak:** [academy-learning-lab.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/academy-learning-lab.html), [academy/classroom/classroom-permission-gate.js](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/academy/classroom/classroom-permission-gate.js)

### P14 · Academy canlı ders ve kayıtlar

- **Main:** Sınıf/oturum pilotları mevcut.
- **Entegrasyon dalı / kanıt:** Gerçek canlı ders kapasite kabulü açık.
- **Kodsuz yükleme bugün:** Canlı ders kaydı ve materyal yükleme/yayın akışı doğrulanmadı.
- **Tamamlanacak:** Ders odası, kayıt izni, kayıt dosyası, notlar ve kontrollü paylaşım.
- **İşi yapacak roller:** Eğitmen + Academy admini
- **Bağlantı / öncelik:** Oda/kayıt hizmeti + korunan dosya · P3
- **Kaynak:** [academy/classroom/live-classroom-boundary.js](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/academy/classroom/live-classroom-boundary.js), [academy-learning-lab.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/academy-learning-lab.html)

### P15 · Academy sertifika ve sonuç belgeleri

- **Main:** Mevcut Lab gerçek sertifika vermediğini bildiriyor.
- **Entegrasyon dalı / kanıt:** Gerçek başarı belgesi akışı açık.
- **Kodsuz yükleme bugün:** Belge şablonu ve doğrulanmış belge üretimi yok.
- **Tamamlanacak:** Onaylı sonuç, belge şablonu, doğrulanabilir kayıt; taslakla gerçek belgeyi ayır.
- **İşi yapacak roller:** Academy yetkilisi
- **Bağlantı / öncelik:** LMS sonucu + belge API · P3
- **Kaynak:** [academy-learning-lab.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/academy-learning-lab.html)

### P16 · Media / Global Media Network / haber ve basın

- **Main:** Tanıtım, haber ve basın alanları var.
- **Entegrasyon dalı / kanıt:** İlk açılış/dil düzeltmeleri dalda.
- **Kodsuz yükleme bugün:** Creator news/stories kanalı var; tüm Media okuyucularıyla yayın bağı kanıtlanmadı.
- **Tamamlanacak:** Haber, makale, röportaj, basın açıklaması, görsel/video; kaynak/hak ve insan onayı.
- **İşi yapacak roller:** Creator + Media editörü + yayıncı
- **Bağlantı / öncelik:** CMS + bölüm okuyucuları · P1
- **Kaynak:** [media.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/media.html), [sections/media/section-04.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/sections/media/section-04.html), [creator-portal.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/creator-portal.html)

### P17 · Echoes TV içerik yükleme

- **Main:** tv-control dosya seçimi ve özel API çağrıları mevcut; endpoint null.
- **Entegrasyon dalı / kanıt:** Bu güncel TV yapısı dalda bulunmuyor; Main işlevleri korunmalı.
- **Kodsuz yükleme bugün:** Video/ses seçimi var; özel yükleme yapılandırma nedeniyle pasif. Kapak/altyazı hazırlığı yerel.
- **Tamamlanacak:** Dosyayı özel depoya al, sunucu probe/normalize, kapak/altyazıyı kalıcı bağla; incele/onayla/yayımla.
- **İşi yapacak roller:** TV üreticisi + editör + yayıncı
- **Bağlantı / öncelik:** TV HTTPS API + depolama + işlemci · P1
- **Kaynak:** [tv-control/index.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/tv-control/index.html), [tv-server/api.py](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/tv-server/api.py), [tv-server/control.py](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/tv-server/control.py)

### P18 · TV yayın akışı, canlı geçiş, VOD ve tanıtımlar

- **Main:** Kontrol paneli/katalog/takvim/canlı/kampanya kaynakları gelişmiş; endpoint boş.
- **Entegrasyon dalı / kanıt:** Ayrı dal katkısı olarak sayılmaz.
- **Kodsuz yükleme bugün:** Panel ve sunucu modülleri var; portaldan canlı API kabulü yok.
- **Tamamlanacak:** Kod yazmadan zamanlama, şimdi/sonraki, canlı/fallback, VOD, kategori, sponsor/kurumsal tanıtım slotları.
- **İşi yapacak roller:** TV editörü + yayıncı/admin
- **Bağlantı / öncelik:** Playout/HLS + yayın bilgi API · P3
- **Kaynak:** [tv.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/tv.html), [tv-control/index.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/tv-control/index.html), [tv-control/catalog-panel.js](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/tv-control/catalog-panel.js), [tv-server/control.py](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/tv-server/control.py)

### P19 · Echoes Radio müzik, şiir, program dosyaları

- **Main:** Oynatıcı ve metadata/istatistik kodu mevcut; şarkı adı/anlık/zirve sayaçları var.
- **Entegrasyon dalı / kanıt:** Mevcut çalışan fonksiyonlar korunacak.
- **Kodsuz yükleme bugün:** Radio sayfasında yükleme formu yok. Creator radio tercihi yalnız alım/yönlendirme.
- **Tamamlanacak:** Ses dosyası, kapak, eser sahibi/hak bilgisi, tür, program; dinle/incele/onayla.
- **İşi yapacak roller:** Radio içerik üreticisi + müzik editörü
- **Bağlantı / öncelik:** Özel dosya + yayın motoruna kontrollü aktarım · P1
- **Kaynak:** [radio.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/radio.html), [assets/js/radio.js](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/assets/js/radio.js), [creator-portal.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/creator-portal.html)

### P20 · Radio program akışı / Poetry Hour / canlı

- **Main:** Program/oynatıcı kaynakları var; canlı sunucu incelenmedi.
- **Entegrasyon dalı / kanıt:** Arka plan, geri dönüş ve cihaz kabulü açık.
- **Kodsuz yükleme bugün:** Kod yazmadan playlist/takvim güncelleme bağlantısı kanıtlanmadı.
- **Tamamlanacak:** Sürükle-sırala playlist, yayın saati, Poetry Hour koruması, canlı/fallback, tanıtım slotu.
- **İşi yapacak roller:** Radio program yöneticisi
- **Bağlantı / öncelik:** Liquidsoap/Icecast kontrol köprüsü; sunucu işi ayrı · P3
- **Kaynak:** [radio.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/radio.html), [assets/js/radio.js](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/assets/js/radio.js)

### P21 · Sosyal Medya içerik alımı

- **Main:** Creator Portal'da social ve 7 platform tercihi bulunuyor.
- **Entegrasyon dalı / kanıt:** İzole Creator gerçek metin/dosya zinciri test edildi.
- **Kodsuz yükleme bugün:** Kod yazmadan gönderim örneği var; bağımsız sosyal sayfada form yok.
- **Tamamlanacak:** Tek yükleme, platforma göre başlık/açıklama/etiket, kapak/altyazı, hak ve editör kuyruğu.
- **İşi yapacak roller:** Creator + sosyal medya editörü
- **Bağlantı / öncelik:** Ortak alım/depolama + insan onayı · P1
- **Kaynak:** [creator-portal.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/creator-portal.html), [creator-editor.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/creator-editor.html), [social-media.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/social-media.html)

### P22 · Sosyal Medya platforma yayın / takvim

- **Main:** Sosyal sayfa operasyonları anlatıyor; gerçek platforma POST kabulü yok.
- **Entegrasyon dalı / kanıt:** Staging içerik onayı dış platform yayını değildir.
- **Kodsuz yükleme bugün:** Platform seçimi otomatik paylaşım anlamına gelmiyor.
- **Tamamlanacak:** Onaylı yayın paketi/indirme, planlama; desteklenen platform API yetkileri varsa gerçek gönderi kaydı.
- **İşi yapacak roller:** Sosyal yayıncı
- **Bağlantı / öncelik:** Her platformun resmî API/kurumsal yetkisi ayrı · P3
- **Kaynak:** [social-media.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/social-media.html), [sections/social-media/section-02.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/sections/social-media/section-02.html), [sections/social-media/section-03.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/sections/social-media/section-03.html)

### P23 · Stories / topluluk hikâyeleri

- **Main:** Okuyucu sayfası ve Creator stories kanalı var.
- **Entegrasyon dalı / kanıt:** İzole taslak/inceleme/yayın/geri çekme ve kamu okuması doğrulandı.
- **Kodsuz yükleme bugün:** Main'deki tüm okuyuculara bağlanmış ortak yayın kabulü açık.
- **Tamamlanacak:** Metin, fotoğraf, ses/video hikâye, yazar izni ve çok dil; insan onayıyla yayın.
- **İşi yapacak roller:** Creator + hikâye editörü
- **Bağlantı / öncelik:** Ortak CMS + okuyucu eşlemesi · P1
- **Kaynak:** [stories.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/stories.html), [creator-portal.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/creator-portal.html), [creator-editor.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/creator-editor.html)

### P24 · Echoes / kitap, şiir, edebiyat

- **Main:** Eser/kitap okuyucuları var; kaynaklarla yönetim kullanılıyor.
- **Entegrasyon dalı / kanıt:** Dijital ekonomi bağlantılarının sentetik kapsamı geliştirildi.
- **Kodsuz yükleme bugün:** Eser yüklemeden okuyucuya sürümlü yayın zinciri doğrulanmadı.
- **Tamamlanacak:** Kitap/PDF/EPUB, şiir, kapak, yazar, dil, hak/ücretli-ücretsiz tercihi; erişim politikası.
- **İşi yapacak roller:** Yazar/Creator + edebiyat editörü
- **Bağlantı / öncelik:** Eser kataloğu + okuyucu + dijital hak · P2
- **Kaynak:** [echoes.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/echoes.html), [living-blueprint-book.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/living-blueprint-book.html), [creator-portal.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/creator-portal.html)

### P25 · Ayın / Yılın Echo'su

- **Main:** Seçki sayfaları mevcut.
- **Entegrasyon dalı / kanıt:** Stories dışındaki adaylık/sonuç akışları açık.
- **Kodsuz yükleme bugün:** Aday içerik/kürasyon yönetimi doğrulanmadı.
- **Tamamlanacak:** Aday göster, görsel/eser ekle, değerlendirme, onaylı sonuç ve arşiv.
- **İşi yapacak roller:** Creator + seçki kurulu
- **Bağlantı / öncelik:** Adaylık ve editoryal kayıt · P2
- **Kaynak:** [echo-of-month.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/echo-of-month.html), [echo-of-year.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/echo-of-year.html)

### P26 · Echoes Market ürünler / dijital eserler

- **Main:** Gelişmiş sentetik vitrin ve üretici prototipleri var.
- **Entegrasyon dalı / kanıt:** Kalıcı izole sentetik karma alışveriş/EC/iade ve özel dosya kabulü ilerledi.
- **Kodsuz yükleme bugün:** Ürün/görsel yükleme örnekleri var; gerçek üretim satıcı açılımı tamamlanmadı.
- **Tamamlanacak:** Satıcı kendi hesabından ürün, fiyat, stok, varyant, 6 görsel, dijital ana dosya ve hak yönetimi.
- **İşi yapacak roller:** Satıcı/üretici + ürün editörü
- **Bağlantı / öncelik:** Gerçek katalog/satıcı yetkisi + özel dosya adaptörü · P1
- **Kaynak:** [marketplace.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/marketplace.html), [commerce-v4124/index.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/commerce-v4124/index.html), [producer-product-portal-v1.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/producer-product-portal-v1.html)

### P27 · Echoes Collection fiziksel ürün / tasarım

- **Main:** Fiziksel ürün ve varyantlı sentetik mağaza var.
- **Entegrasyon dalı / kanıt:** Stok/teslim/fiziksel iade sentetik kabulü geçti.
- **Kodsuz yükleme bugün:** Görsel/yayın örnekleri var; gerçek üretim/depo/kargo zinciri değil.
- **Tamamlanacak:** Tasarım/ürün görseli, ölçü/renk, stok, teslimat ve üretici açıklaması; onay.
- **İşi yapacak roller:** Üretici/satıcı + ürün editörü
- **Bağlantı / öncelik:** Katalog + stok/depo/kargo adaptörü · P1
- **Kaynak:** [merchandise.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/merchandise.html), [commerce-v4124/index.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/commerce-v4124/index.html), [producer-product-portal-v1.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/producer-product-portal-v1.html)

### P28 · Üretici vitrini / profil / hikâye

- **Main:** Üretici galeri/vitrin prototipleri var.
- **Entegrasyon dalı / kanıt:** Gerçek izole Creator dosya testi ve ürün politika kontrolleri var.
- **Kodsuz yükleme bugün:** Pazar alanındaki model yeniden kullanılabilir; genel üretim hesap yaşam döngüsü açık.
- **Tamamlanacak:** Logo/portre, üretici hikâyesi, görsel/video, ülke ve sahiplik; kendi kayıtlarını düzenleme.
- **İşi yapacak roller:** Üretici/satıcı + editör
- **Bağlantı / öncelik:** Kimlik/sahiplik + ortak medya · P1
- **Kaynak:** [producer-storefront-v1-synthetic-preview.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/producer-storefront-v1-synthetic-preview.html), [producer-unified-flow-v1-synthetic-test.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/producer-unified-flow-v1-synthetic-test.html), [storefront.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/storefront.html)

### P29 · EC bakiye / sipariş / iade belgeleri

- **Main:** Eski sentetik motor kaynakları var.
- **Entegrasyon dalı / kanıt:** Ayrı staging defteri ve mutabakat geçti; gerçek para kapalı.
- **Kodsuz yükleme bugün:** Genel dosya yükleme alanı değildir.
- **Tamamlanacak:** Gerekirse yalnız izinli sipariş destek eki; EC defteri manuel dosyayla/bakiye alanıyla değiştirilemez.
- **İşi yapacak roller:** Alıcı/satıcı + yetkili destek
- **Bağlantı / öncelik:** Sunucu defteri + özel destek kaydı · P2
- **Kaynak:** [ec-wallet-preview.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/ec-wallet-preview.html), [commerce-v4124/index.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/commerce-v4124/index.html)

### P30 · Dijital Kütüphanem

- **Main:** Sentetik kütüphane kaynakları var.
- **Entegrasyon dalı / kanıt:** Gerçek sentetik satın alma hakkı, indirme ve iade sonrası Edge reddi geçti.
- **Kodsuz yükleme bugün:** Müşteri buraya serbest dosya yüklemez; onaylı satın alma haklarından oluşur.
- **Tamamlanacak:** Yükleyen üretici/eğitmen/Media sahibi; müşteri yetkili içeriğe erişir, sürüm/iade hakkı korunur.
- **İşi yapacak roller:** İçerik sahibi + editör; müşteri okuyucu
- **Bağlantı / öncelik:** Korunan depolama + güncel hak kontrolü · P1
- **Kaynak:** [commerce-v4124/index.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/commerce-v4124/index.html)

### P31 · Partners / sponsorlar

- **Main:** Kurumsal tanıtım sayfası var.
- **Entegrasyon dalı / kanıt:** Başvuru/inceleme/yayın zinciri açık.
- **Kodsuz yükleme bugün:** Kurumların dosya gönderme paneli kanıtlanmadı.
- **Tamamlanacak:** Kurum profili, logo, belge, teklif ve tanıtım videosu; yetkili insan onayı.
- **İşi yapacak roller:** Kurum temsilcisi + ortaklık admini
- **Bağlantı / öncelik:** Özel başvuru + kamu profil okuyucusu · P2
- **Kaynak:** [partners.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/partners.html)

### P32 · Yönetim / kurul / salkım belgeleri

- **Main:** Governance ve belge/merkez pilotları mevcut.
- **Entegrasyon dalı / kanıt:** Gerçek bağlayıcı kayıt/yetki kabulü açık.
- **Kodsuz yükleme bugün:** Belge ekranı bulunması tek başına kalıcı yetkili yükleme değildir.
- **Tamamlanacak:** Gündem, tutanak, karar, rapor ve ek; kurul/salkım görünürlüğü ve sürüm kaydı.
- **İşi yapacak roller:** Kurul sekreteryası + salkım yöneticisi
- **Bağlantı / öncelik:** Özel belge deposu + rol/karar API · P2
- **Kaynak:** [governance.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/governance.html), [governance-documents.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/governance-documents.html), [governance-center.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/governance-center.html)

### P33 · Toplantı odası / tercüme / kayıt

- **Main:** Çok sayıda oda/çeviri pilotu mevcut.
- **Entegrasyon dalı / kanıt:** Başarılı pilotları üretim odasına birleştirme açık.
- **Kodsuz yükleme bugün:** Toplantı materyali ve izinli kayıt paylaşımı uçtan uca doğrulanmadı.
- **Tamamlanacak:** Sunum/belge ekle, kayıt/transkript/altyazı, erişim süresi ve katılımcı yetkisi.
- **İşi yapacak roller:** Toplantı yöneticisi + izinli katılımcı
- **Bağlantı / öncelik:** Oda/çeviri/kayıt hizmeti + özel dosya · P3
- **Kaynak:** [governance-center.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/governance-center.html), [governance-center-jaas-v12.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/governance-center-jaas-v12.html)

### P34 · İletişim

- **Main:** Main'de tanıtım; form bu kaynakta yok.
- **Entegrasyon dalı / kanıt:** Yerel taslak ve açık teslimat sınırı dalda.
- **Kodsuz yükleme bugün:** Gerçek alıcıya teslim ve özel ek yükleme kabulü yok.
- **Tamamlanacak:** Mesaj, isteğe bağlı sınırlı ek, teslim alındısı, konuya göre görevliye yönlendirme.
- **İşi yapacak roller:** Ziyaretçi + iletişim sorumlusu
- **Bağlantı / öncelik:** Teslim servisi + kötüye kullanım kontrolü · P2
- **Kaynak:** [contact.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/contact.html)

### P35 · Nexus / Echoes Hub

- **Main:** Tanıtım/bağlantı alanı mevcut.
- **Entegrasyon dalı / kanıt:** Operasyonel paylaşım zinciri açık.
- **Kodsuz yükleme bugün:** Kaynak/duyuru gönderme ve moderasyon paneli kanıtlanmadı.
- **Tamamlanacak:** İzinli bağlantı/kaynak, duyuru ve paylaşılan dosya; bölüm yetkisi ve onay.
- **İşi yapacak roller:** Vatandaş/Creator + Hub editörü
- **Bağlantı / öncelik:** Ortak CMS + üyelik/görünürlük · P2
- **Kaynak:** [nexus.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/nexus.html)

### P36 · Ortak Admin V3 medya kütüphanesi

- **Main:** Dosya seç/sürükle-bırak, metadata, boyut/tür kontrolü, resumable upload ve Storage çağrıları kaynakta var.
- **Entegrasyon dalı / kanıt:** Admin V3 değiştirilmedi; ayrı staging örnekleri geliştirildi.
- **Kodsuz yükleme bugün:** Somut kodsuz medya örneği var; canlı rol/depolama/yayın bütünlüğü bu incelemede test edilmedi.
- **Tamamlanacak:** Örneği yeni ortak akışa model al; yükleme ilerlemesi/tekrar, önizleme ve içerikten dosya seçici.
- **İşi yapacak roller:** Admin + yetkili medya editörü
- **Bağlantı / öncelik:** Mevcut echoes-media/media_assets; üretime müdahale ayrı kapsam · P0
- **Kaynak:** [admin-v3/index.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/admin-v3/index.html), [admin-v3/media/media.js](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/admin-v3/media/media.js)

### P37 · Admin içerik, kategori, dil ve sayfa yönetimi

- **Main:** content_items üzerinde metin formu, draft/review/published/archived ve kütüphane işlemleri var.
- **Entegrasyon dalı / kanıt:** Stories izole yayın örneği ayrı; Admin V3 bağlantısı açılmadı.
- **Kodsuz yükleme bugün:** Kapak URL ve file_path elle giriliyor; her portal okuyucusuna otomatik bağ kanıtlanmadı.
- **Tamamlanacak:** Medya seçiciyle bağlama; bölüm/kanal/dil hedefi, önizleme, yayın/geri çekme, arşiv ve sürüm.
- **İşi yapacak roller:** Bölüm editörü + yayıncı/admin
- **Bağlantı / öncelik:** Ortak içerik API + tüm bölüm okuyucuları · P0
- **Kaynak:** [admin-v3/content/content.js](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/admin-v3/content/content.js), [admin-v3/content/library.js](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/admin-v3/content/library.js), [admin-v3/categories/categories.js](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/admin-v3/categories/categories.js)

### P38 · Hesap / profil görselleri ve ortak dosya politikası

- **Main:** Creator/satıcı girişleri mevcut; tek portal hesap modeli tamamlanmış sayılmaz.
- **Entegrasyon dalı / kanıt:** Sentetik iki ayrı hesap/rol korunuyor.
- **Kodsuz yükleme bugün:** Genel avatar/profil/yetki başvuru akışı kanıtlanmadı.
- **Tamamlanacak:** Her kişi kendi hesabı; dosya sahibi/sınırları, rol talebi ve erişimi kaldırma; ortak hesap yok.
- **İşi yapacak roller:** Kullanıcı + kimlik admini
- **Bağlantı / öncelik:** Kimlik/RBAC + özel profil deposu · P2
- **Kaynak:** [creator-portal.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/creator-portal.html), [creator-editor.html](https://github.com/echoesofhumanity/Echoes-5/blob/945f20e5b8927a1650a70943fb5cce8e32f33fb0/creator-editor.html)

## Tüm yükleme alanlarında ortak ve değişmez kullanıcı deneyimi

1. Her admin, eğitmen, içerik üreticisi ve satıcı kendi hesabıyla girer. Tek ortak e-posta/şifre kullanılmaz. Yalnız kendi içeriğini ve atanmış bölümü görür; editör/yayıncı yetkisi sunucuda doğrulanır.
2. Telefonda **Dosya seç / Kamera / Galeri**, masaüstünde seç veya sürükle-bırak; ilerleme yüzdesi, bağlantı kesilince güvenli devam/tekrar ve açık hata mesajı. Kullanıcı HTML/JSON, dosya yolu, URL veya terminal komutu yazmaz.
3. Başlık, açıklama, kapak, dil, kategori, hak/izin bilgisi ve hedef bölüm seçilir. Ders/hafta, program saati, sosyal platform, ürün varyantı gibi alanlar yalnız ilgili bölümde görünür.
4. Ortak medya kütüphanesinden dosya seçilir; tek dosya uygun kanallara referansla bağlanır. Radio/TV uyarlaması gibi türev dosyalar ayrı sürüm olarak izlenir; her kanala tekrar tekrar ham dosya kopyalamak zorunlu olmaz.
5. **Taslak → incelemeye gönder → insan kararı → onaylı yayın → güncelle/geri çek/arşiv**. Onay ile yayın ayrı kayıttır. İnceleyen ile içerik sahibi ayrımı bölümün kuralına göre korunur. EIN/AI sınıflandırma ve hazırlıkta yardımcı olur; nihai karar insanındır.
6. Önizleme, mobil görünüm ve dil sürümü birlikte görülür. Dosyayı seçmek, sunucuya yüklemek, editörün onaylaması ve ziyaretçide görünmesi ayrı durumlarla gösterilir; biri diğerinin başarısı sayılmaz.
7. Yükleme türü/boyutu/içerik kontrolü sunucuda yapılır. Özel dosya ancak güncel hakla indirilir; iade/rol iptali erişimi kapatır. Vaka, öğrenci ve kurul ekleri ortak kamu medya alanına düşmez.
8. Sürüm/geçmiş ve kim-ne-zaman kaydı korunur. Düzenleme yanlış giderse önceki sürüme dönüş sağlanır; medya kullanıldığı yerlerden habersiz silinmez. Mevcut yedeklere dokunulmaz.
9. Dokuz dil ve Arapça RTL; boş, yükleniyor, yetkisiz, hata, tekrar ve başarı durumları da çevrilir. Bütün içeriklerin otomatik profesyonel çevirisi varmış gibi gösterilmez; insan redaksiyonu ayrı iştir.
10. Ücretsiz kota görünür ve limite yaklaşınca kontrollü uyarı verilir; arka planda ücretli plana geçilmez. Radio/TV işleme, kalıcı depolama ve dış platform yayını sunucu maliyeti/kapasitesiyle ayrıca sınanır.

## Yayın ve dosya yükleme birbirinden nasıl ayrılacak?

| İşlem | Ortak sistemin görevi | Bölüme özel son adım |
| --- | --- | --- |
| Academy | Eğitmenin dosya/metnini güvenle almak ve inceletmek | Doğru ders/hafta/sınıfta öğrenci yetkisiyle açmak |
| Radio | Ses, kapak ve eser bilgisini onaylamak | Yayın motorunun playlist/takvimine denetlenmiş aktarım; Poetry Hour korunur |
| TV | Video/ses/kapak/altyazıyı onaylamak | Probe/normalize, takvim, HLS/VOD ve canlı/fallback kabulü |
| Sosyal medya | Platform başlıkları/altyazı/kapak ve editör onayı | Resmî platform yetkisiyle gönderi veya hazır paketin yetkili tarafından paylaşılması; sonuç kaydı |
| Market/Collection | Ürün/görsel/dijital dosya ve satıcı sahipliği | Katalog, stok, sipariş, EC ve iade hakkının aynı sunucu kaydıyla çalışması |
| Stories/kurumsal sayfalar | Metin ve medyayı onaylamak | İlgili kamu okuyucusunda doğru dilde görünür kılmak |
| Vaka/kurul/ödev | Ekleri izinli kişiden almak | Yalnız görevlendirilmiş kişilere erişim; kamu yayını gerekiyorsa ayrı onaylı türev |

## Radio ve TV için özellikle düzeltilmiş durum

Radio'da şarkı adı ve anlık/zirve eşzamanlı dinleyici sayısı kaynakta **mevcut**; eksik diye yeniden yapılmayacak. Zirve eşzamanlı sayı, toplam tekil dinleyici değildir. Burada açık olan, operatörün dosyayı kodsuz yükleyip onaydan sonra programa ekleyebilmesi ve son cihaz/akış kabulüdür.

Güncel Main'de gelişmiş tv-control ve tv-server kaynakları da **mevcut**. TV'yi yalnız tanıtım kartı diye sınıflandırmak artık doğru değil. Ancak tv-api-config endpoint null olduğundan, kontrol ekranının portaldan özel API'ye yüklemesi şu kaynakta kapalı. Sunucunun gerçek durumu bu görevde incelenmedi. Kapak/altyazı/kampanya formu görünmesi, bunların kalıcı depoya ulaştığı kanıtı değildir. Güncel Main'deki TV ve Radio geliştirmeleri ileride dal entegrasyonunda korunmalı.

## Portalın diğer ortak tamamlanma kapıları

| Alan | Yapılacak |
| --- | --- |
| Kimlik / RBAC | Bölüm bazında sunucu rolü, kendi hesabı, inceleyen/yayıncı ayrımı, erişim kaldırma |
| Dokuz dil / erişilebilirlik | İçerik ve yönetim ekranlarının tüm durumları; klavye/odak, mobil, gerçek cihaz/Safari kabulü |
| Çerez / depolama politikası | Mevcut yazılı politika ve dalda tercih arayüzü var; tüm üçüncü taraflar için izin öncesi yükleme, ret ve geri çekme kabulü |
| Ortak menü / arama / bildirim | Yetkili içerik görünürlüğü, kırık bağlantı/yanlış karta dönüş, kullanıcıya teslim/alındı geri bildirimi |
| Özel alan adı / keşfedilebilirlik | .org kararı, seçilen alana uygun adres/canonical/sitemap/HTTPS ve indeks kabulü; alan adı satın alma bu görevde yok |
| Operasyon / veri korunumu | Ölçülmüş ücretsiz kapasite, saklama/geri alma, hata/işlem günlüğü ve veri kaybı olmadan yayın planı; mevcut yedeklere müdahale yok |
| Nihai yayın | Sentetik başarı üretim onayı değildir. Gerçek verili geçiş, gerçek para açılımı ve Main entegrasyonu ayrı açık onay gerektirir |

## Bölüm bölüm kapanış sırası

1. **Ortak içerik yükleme ve yayın sözleşmesi:** Admin V3 ve Creator örneklerini model alarak tek medya seçici/rol/yayın akışı ve bölüm hedefleri. Önce izole Stories/Creator örneğiyle aynı dosyanın okuyucuya güvenli yansımasını kapat; Admin V3 korunur.
2. **Mevcut commerce paketini kapat:** Yeni özellik eklemek yerine son editör/aktif kütüphane/tekrar/cihaz kabulü; 139 yerel kontrol ve tamamlanan gerçek sentetik iadeler korunur.
3. **Academy:** program → ders/metin/PDF → video/altyazı → Lab/ödev. Uzman ve çeviri incelemesi taslaklardan ayrı; gerçek kayıt/sertifika vaat edilmez.
4. **Media / Stories / Sosyal içerik:** ortak alım ve bölüm okuyucuları; dış platforma gönderim ayrı kabul. Sonra TV dosya/katalog ve Radio içerik paneli; sunucu bağlantıları ayrı net listede.
5. **Kurumsal sayfalar / projeler / ortaklar / seçkiler:** aynı ortak yapı ile kodsuz bölüm yönetimi; her bölümde tek örneğin baştan sona kabulü.
6. **Üyelik / salkım / vaka / uyarı / yönetim belgeleri:** özel veri ve rol sınırlarıyla ayrı iş akışları; gerçek hassas verilerle test yapılmaz.
7. **Canlı oda, yayın motorları ve haricî servisler:** gerekli sunucu kapasitesi ve kurulum onayı ayrı; Oracle/Radio/Admin V3 kısıtları korunur.
8. **Bütün portal son kabulü ve .org/Main kararı:** her bölümün kanıtı kapanınca. Mevcut Google güvenlik uyarıları sırasında giriş denemesi yapılmaz; son güvenli oturum kullanıcı hazırken birlikte yürütülür.

Her bölüm için kapanış ölçütü: yetkili kişi dosyayı/metni **kod yazmadan** ekler; kaydını görür; gerekirse düzeltir; editör inceleyip onaylar; yayımlama sonrasında doğru ziyaretçi alanında ve doğru dilde görünür; geri çekildiğinde görünmez; yetkisiz kişi/dosya ve kopan bağlantı doğru yönetilir; geçmiş kaybolmaz. Bu zincir doğrulanmadan bölüm “bitti” sayılmaz.
