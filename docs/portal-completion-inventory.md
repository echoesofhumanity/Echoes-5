> Güncel kapsamlı envanter (15 Aralık 2026): [tüm portal ve kodsuz içerik yönetimi](portal-no-code-content-inventory-2026-12-15.md). Main ve entegrasyon dalının güncel ayrımı, 38 işlevsel alan ve içerik yükleme/yayın eksikleri bu yeni belgede değerlendirilir. Bu dosyadaki eski durumlar tarihsel kayıttır.

# Echoes-5 — bölüm bazlı bitirme kaydı

İlk kayıt: 6 Aralık 2026. Son güncelleme: 14 Aralık 2026. Dal: integration/commerce-v4124. Main tabanı: 1f093431. Bu kayıt kabul sertifikası değildir. Gerçek para açılmaz; Oracle, Admin V3, canlı sunucu, mevcut yedek ve gerçek kullanıcı verisi değişmez.

## Önceki rapor düzeltmesi

Şarkı adı /radio-now, canlı ve en yüksek eşzamanlı dinleyici /radio-stats uçlarından okunuyor. Kullanıcının 6 Aralık ekranında şarkı ve 1 canlı / 3 tepe dinleyici var. Genel toplam dinleyici değildir. Uçlar geçici erişilemezse boş durum görülebilir.
Genel yapılandırmada metadataUrl:null olması radyo.js içindeki bağımsız canlı uçları geçersiz kılmaz. Önceki “metadata bağlantısı eksik” sonucu geri çekildi.

## Bölümler

| ID | Bölüm | Mevcut kanıt / durum | Kalan iş | Sunucu/dış bağımlılık |
|---|---|---|---|---|
| V01 | Ana sayfa, Hakkımızda, Vizyon, Misyon, Manifesto | İçerik büyük ölçüde mevcut — Statik sayfalar ve ortak kabuk var; canlı ana sayfa yüklendi. Dil/düzen ve yayın metinleri için son kabul gerekiyor. | İçerik sahipliği, ortak menü, 9 dil ve mobil kabul | Hayır |
| V02 | Projeler | Tanıtım düzeyi — Proje yaklaşımı anlatılıyor; gerçek proje oluşturma, ekip atama, ilerleme ve rapor yönetimi bu incelemede doğrulanmadı. | Gerçek proje kayıtları, sorumlu kişi/rol, yayın ve güncelleme zinciri | Kalıcı ortak kayıt için evet |
| V03 | Gönüllüler ve salkım katılımı | Tanıtım / iş akışı eksik — Gönüllülük sayfasında form yok. Kayıt, doğrulama, onay ve görev atama için uçtan uca işleyiş kanıtı yok. | Başvuru → teslim → insan onayı → rol/salkım ataması → geri bildirim | Evet |
| V04 | Dijital vatandaşlık / Join | Tanıtım / kayıt eksik — Katılım ve vatandaşlık anlatımı var; Join sayfasında kayıt formu bulunmuyor. | Doğrulanmış hesap, kabul/ret, gizlilik, üyelik yaşam döngüsü | Evet |
| V05 | Humanitarian Action / Response | Gelecek hizmet / sentetik — Canlı sayfa Response Center için gelecek hizmet ifadesi kullanıyor. Gerçek vaka kabulü ve güvenli görevli yetkilendirmesi doğrulanmadı. | Korunan vaka alımı, yetki, yönlendirme, takip ve denetim; gerçek vaka ile test yapılmaz | Evet |
| V06 | Echoes Alert ve Echoes Missing | Plan / prototip — Koruma ve arama senaryoları var; operasyonel acil destek veya kayıp kişi hizmeti olarak sunulmamalı. Gerçek kişi bilgisiyle test yapılmadı. | Yetkili bildirim, doğrulama, görünürlük/silme ve güvenli yönlendirme | Evet |
| V07 | Academy program kataloğu | Katalog hazır, eğitim açık değil — 8 program, 24 modül; envanterde 1 taslak ders, 0 yayımlanmış ders ve 0 seminer. Bu katalogda gerçek ders medyasıyla yayımlanmış kayıt yok. | Onaylı özgün dersleri kataloğa ekle; kaynakla draft/published ayrımını doğrula | İçerik yayını hayır; öğrenci kaydı evet |
| V08 | Learning Lab / öğrenci ve eğitmen sınıfı | Sentetik demo — Arayüz örnek ders ve alıştırma içeriyor; gerçek kayıt, video ders, ilerleme ve sertifika etkin değil. Canlı odada sunucu kimliği ve medya yetkisi eksik. | Onaylı ders + öğrenci/eğitmen yetkisi + kalıcı ilerleme/değerlendirme; gerçek canlı ders kabulü | Kayıt ve canlı ders için evet |
| V09 | Media / Global Media Network / Echoes TV | Mimari ve tanıtım — Sayfalar ve kanal yapısı var. Gerçek TV/VOD yayınını, içerik → inceleme → dağıtım zincirini veya otomatik yayın bağlantılarını uçtan uca doğrulamadım. | Hakları onaylı gerçek içerik, editör onayı, yayınlama, oynatıcı ve TV now/next | Yayın/kalıcı iş akışı için evet |
| V10 | Echoes Radio | Çalışıyor; önceki rapor düzeltildi — Şarkı adı /radio-now, canlı ve en yüksek eşzamanlı dinleyici /radio-stats uçlarından okunuyor. Kullanıcının 6 Aralık ekranında şarkı ve 1 canlı / 3 tepe dinleyici var. Genel toplam dinleyici değildir. Uçlar geçici erişilemezse boş durum görülebilir. | Kesinti/geri dönüş, 9 dil dinamik durumlar, mobil arka plan ve program akışı kabulü; toplam tekil dinleyici ayrı kapsam | Yalnız mevcut sunucunun değişmesi gerekirse |
| V11 | Sosyal medya merkezi | Bağlantılar mevcut — Kaynakta 10 dış bağlantı var. Bunların varlığı ortak panelden otomatik sosyal yayın yapıldığı anlamına gelmiyor; harici hesaplarda işlem yapılmadı. | Bağlantı kabulü; ortak içerik yayınlama ayrı platform yetkileriyle doğrulanır | Otomasyon için evet |
| V12 | Marketplace / Merchandise | Gelişmiş sentetik mağaza — Main entegrasyonu ve önceki görsel kabul tamamlandı. Sepet, varyant, yerel stok, sipariş ve iadeler demo motoruyla çalışıyor; gerçek ödeme yetkisi yok. | Sentetik motoru yetkili kalıcı katalog/stok/sipariş adaptörüne bağla; iki cihaz son stok kabulü | Evet |
| V13 | EC Digital Economy | Sentetik cüzdan — Ödeme ve iade simülasyonları mevcut. Gerçek bakiye yükleme, ödeme sağlayıcısı, kalıcı muhasebe ve çok cihazlı cüzdan doğrulaması ayrı sunucu işidir. | Yetkili sunucu defteri, idempotency, mutabakat, iade; gerçek para kapalı kalır | Evet |
| V14 | Üretici paneli ve ürün inceleme | Sentetik rol akışı — Altı görsel, onay/yayın/revizyon ve geçmiş mevcut. Kimliği doğrulanmış gerçek üretici/inceleyen yetkileri ve ticari yayın kabulü doğrulanmış değil. | Gerçek üretici kimliği, sahiplik, ürün inceleme, 6 görsel geçmişi ve yayın yetkisi | Evet |
| V15 | Dijital Kütüphanem | Sentetik kütüphane — Ödeme/iade simülasyonuyla erişim listesi değişiyor. Gerçek özel dosya indirme ve sunucu hak doğrulaması henüz yok. | Hesaba bağlı satın alma hakkı, korunan dosya erişimi, iade sonrası yetki güncelleme | Evet |
| V16 | Creator Portal / Editör / EIN asistanı | Gerçek metin zinciri ve üretici dosya kabulü geçti; kalan rol/tarayıcı kapıları açık — 13 Aralık gerçek sentetik üretici/editör metin zinciri geçti. 14 Aralık gerçek üretici Storage yükleme/indirme, yükleme yanıt kaybı ve bağlama kesintisi sonrası toparlanma geçti. İki dosya kaydı silinmeden arşivlendi; anonim HTTP indirme reddedildi. Editör/üçüncü kişi SQL okuma politikaları ayrıca geçti. | Bağımsız editörün gerçek Storage HTTP/tarayıcı erişimi ve dış rol HTTP ret testi; dokuz dilli üretim editörü; EIN/insan kararı; Safari/fiziksel cihaz; Main ayrı onaylıdır. | Evet |
| V17 | Partners / sponsorlar | Tanıtım düzeyi — İş birliği modeli ve irtibat yolları var. İlgili iletişim zinciri, gönderimi kapalı iletişim sayfasına dayanıyor. | Onaylı kurum kayıtları, başvuru ve inceleme/yayın zinciri | Ortak başvuru/kayıt için evet |
| V18 | Governance / kurul / Yönetim Merkezi | Tanıtım ve sentetik pilotlar — 25 koltuk ve salkım yapısı tanımlı. Merkez, kimlik doğrulama, özel toplantı, bağlayıcı oylama, kalıcı görevler ve sunucu denetiminin etkin olmadığını açıkça bildiriyor. | Kimlik, temsil/yetki, toplantı/karar/görev kayıtları ve bağlayıcı işlem denetimi | Evet |
| V19 | Toplantı odası / çeviri pilotları | Pilot, gerçek oda kabulü açık — JaaS ve çeşitli altyazı/çeviri denemeleri var. Gerçek üye erişimi, 25 kamera kapasitesi, kayıt/karar kalıcılığı bu denetimde doğrulanmadı; mikrofon/kamera açılmadı. | Başarılı pilot parçalarını birleştir; üyelik kontrolü, mikrofon, 25 kişi kapasite ve çeviri kalitesi kabulü | Canlı oturum ve özel erişim için evet |
| V20 | Admin V3 / kod yazmadan yayın | İzole Stories kamu okuması doğrulandı; Admin V3 bağlantısı açılmadı — Yeni staging public_content_items projeksiyonu ve ayrı Creator/Editör yayın köprüsü SQL, HTTP ve gerçek tarayıcı metin akışıyla doğrulandı. Admin V3 ve ana yapılandırma korunuyor. | Dosya kabulü ve üretim yetkileri; Admin V3 entegrasyonu ayrı kapsam, Main yayını yapılmadı. | Sunucu kabulü gerekli |
| V21 | Echoes, Stories, ay/yıl seçkileri, Nexus | Stories sentetik yayın döngüsü geçti; diğer akışlar açık — Stories ziyaretçi okuyucusunda onay sonrası yayın, düzeltilmiş metni açma ve yayından çekilince kartın kalkması doğrulandı. Bu, Echoes aday gösterme, ay/yıl seçkisi veya Nexus kabulü değildir. | Diğer adaylık/arşiv/Nexus zincirleri; gerçek onaylı içerik, dil ve editoryal kabul. | Kalıcı iş akışı için evet |
| V22 | İletişim | Dokuz dilde yerel taslak/kopyalama hazır; URL’ye kişisel alan gönderilmez. Gerçek teslimat kapalı. | Onaylı alıcı, güvenli teslim hizmeti, hata/ret ve alındı | Sunucu/hizmet gerekli |
| V23 | Dokuz dil / mobil / erişilebilirlik | Stories Cloud Chrome kabulü kısmi; fiziksel cihaz/Safari açık — Stories boş durumunda 9 dil × 320/390/1280 CSS piksel ve Arapça RTL doğrulandı; masaüstü menü metinlerini gizleyen CSS düzeltildi. Bu sonuç portalın bütün bölümlerine veya fiziksel cihaz/Safari’ye genellenmez. | Diğer bölümlerde 9 dil kabulü, fiziksel cihaz/Safari, ekran okuyucu ve klavye/odak kabulü. | Hayır |
| V24 | Arama görünürlüğü / özel alan adı | Hazırlık eksik — Kaynakta CNAME, sitemap.xml ve robots.txt yok. 24 kabuğun 22’sinde açıklama, tamamında canonical ve JSON-LD yok. Google görünürlüğü bu denetimde ölçülmedi. | Seçilen alan adına göre canonical, açıklamalar, sitemap, indeks kapsamı ve HTTPS; müsaitlik doğrulanmadı | Alan adı/DNS dış bağımlılığı |
| V25 | Çerez / depolama tercihleri | Kısmen uygulandı; kabul bekliyor — 23 ziyaretçi girişinde dokuz dilde tercih kontrolü; gerekli kullanım korunur, dış dekoratif küre izne bağlandı. Asıl mevcut politika metni eşleştirmesi ve tüm dış servis kapsamı henüz doğrulanmadı. | Mevcut yazılı politika kaynağıyla eşleştir; tüm dış servisleri sınıflandır, izin öncesi ağ ve geri çekme kabulü | Ön yüz için hayır |

## Demo → gerçek kullanım kuralı

1. Dosya bulunması başarılı demo kabulü değildir. İlgili test komutu, sonuç, revizyon ve kullanıcı akışı kayda girer.
2. Aynı işin eski varyantları silinmez; çalışan parçalar seçilen tek ziyaretçi girişine bağlanır.
3. Sentetik veri adaptörü gerçek hizmet adaptöründen ayrıdır. Tarayıcı localStorage, rol seçici veya mock yanıt gerçek hesap/sipariş yetkisi oluşturmaz.
4. Kalıcı veri gereken akışta yetkili staging üzerinde test edilir; canlı sunucu, güvenlik ve gerçek kullanıcı verisi bu görev kapsamında değiştirilmez.
5. Gerçek işlem kanıtı gelmeden demo uyarısı kaldırılmaz. Test geçmesi, dosyanın üretimde çalıştığını tek başına kanıtlamaz.

## Uygulama sırası

A. Ortak ziyaretçi katmanı: gizlilik/depolama seçimi, dil tamlığı, navigasyon, erişilebilirlik, hata durumları.
B. İçerik → insan onayı → kamu yayını: bir örnekle kanıtla, sonra bölüm adaptörleri; Admin V3 korunur.
C. Academy içerikleri ve Learning Lab: hazır müfredatı mevcut ders yapısıyla eşleştir, yayımlanabilir dersleri belirle; sahte öğrenci kaydı açılmaz.
D. Commerce/EC/üretici/kütüphane: mevcut başarılı motoru koru, sunucu bağımlılıklarını ayrı staging kapısına bağla.
E. Katılım/Response/toplantı: başarılı pilot parçaları + yetki ve kayıt + operasyon sorumlusu kabulü.
F. 9 dil, mobil/masaüstü, gerçek Chrome/Safari, gerileme ve geri dönüş kabulünden sonra Main aktarımı.

## Bu değişiklikte uygulananlar

- Üç eksik radyo dil dosyası ve Media Arapça 13 anahtarı tamamlandı; otomatik anahtar testi var.
- Ziyaretçi tercih katmanı 23 girişe eklendi; gerekli sepet/cüzdan silinmez, dış dekoratif küre önceden izin ister. Bu, tüm çerez politikasının tamamlandığı iddiası değildir.
- Asıl yazılı çerez politikası repo ve dosya aramasında kesin olarak bulunamadı. Metin mevcut değil diye sonuç çıkarılmadı; asıl metne bağlama açık iş olarak tutulur.
- Gerçek para, canlı sunucu, yetki ayarı veya Main yayını değiştirilmedi.

## HTML kaynak envanteri

Tam, makine okunur envanter: portal-completion-inventory.json. Aşağıdaki adaylar yalnız kaynak varlığıdır; başarılı diye işaretlenmemiştir.

| Grup | Kaynak | Tür |
|---|---|---|
| Commerce | [commerce-v4124/legacy/ec-wallet-preview.html](../commerce-v4124/legacy/ec-wallet-preview.html) | Yeniden doğrulanacak |
| Commerce | [commerce-v4124/marketplace-literary-collection-preview.html](../commerce-v4124/marketplace-literary-collection-preview.html) | Yeniden doğrulanacak |
| Commerce | [commerce-v4124/marketplace-merchandise-unified-preview.html](../commerce-v4124/marketplace-merchandise-unified-preview.html) | Yeniden doğrulanacak |
| Commerce | [commerce-v4124/marketplace-v2-standalone-preview.html](../commerce-v4124/marketplace-v2-standalone-preview.html) | Yeniden doğrulanacak |
| Commerce | [commerce-v4124/producer-gallery-integration-test.html](../commerce-v4124/producer-gallery-integration-test.html) | Yeniden doğrulanacak |
| Commerce | [commerce-v4124/producer-storefront-integration-test.html](../commerce-v4124/producer-storefront-integration-test.html) | Yeniden doğrulanacak |
| Commerce | [commerce-v4124/tests/viewport-acceptance.html](../commerce-v4124/tests/viewport-acceptance.html) | Yeniden doğrulanacak |
| Commerce | [ec-checkout-test.html](../ec-checkout-test.html) | Yeniden doğrulanacak |
| Commerce | [ec-wallet-preview.html](../ec-wallet-preview.html) | Yeniden doğrulanacak |
| Response | [echoes-response-demo/alert.html](../echoes-response-demo/alert.html) | Yeniden doğrulanacak |
| Response | [echoes-response-demo/coordinator.html](../echoes-response-demo/coordinator.html) | Yeniden doğrulanacak |
| Response | [echoes-response-demo/missing.html](../echoes-response-demo/missing.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-browser-stt-pilot.html](../governance-browser-stt-pilot.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-browser-translation-pilot.html](../governance-browser-translation-pilot.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-center-caption-overlay-v4.html](../governance-center-caption-overlay-v4.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-center-demo.html](../governance-center-demo.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-center-immersive-v5.html](../governance-center-immersive-v5.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-center-jaas-v10.html](../governance-center-jaas-v10.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-center-jaas-v11b.html](../governance-center-jaas-v11b.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-center-jaas-v12-ct2-pilot.html](../governance-center-jaas-v12-ct2-pilot.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-center-jaas-v12.html](../governance-center-jaas-v12.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-center-jaas-v7.html](../governance-center-jaas-v7.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-center-jaas-v8.html](../governance-center-jaas-v8.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-center-multilingual-v3.html](../governance-center-multilingual-v3.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-center-video-v2.html](../governance-center-video-v2.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-translation-ct2/pilot.html](../governance-translation-ct2/pilot.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-translation-pilot.html](../governance-translation-pilot.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-tts-five-language-pilot.html](../governance-tts-five-language-pilot.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-v13b.html](../governance-v13b.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-v14b.html](../governance-v14b.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-v14c.html](../governance-v14c.html) | Yeniden doğrulanacak |
| Governance/meeting | [governance-v15.html](../governance-v15.html) | Yeniden doğrulanacak |
| Commerce | [marketplace-v2-standalone-preview.html](../marketplace-v2-standalone-preview.html) | Yeniden doğrulanacak |
| Commerce | [producer-end-to-end-v1-synthetic.html](../producer-end-to-end-v1-synthetic.html) | Yeniden doğrulanacak |
| Commerce | [producer-image-policy-integration-v1-synthetic-test.html](../producer-image-policy-integration-v1-synthetic-test.html) | Yeniden doğrulanacak |
| Commerce | [producer-image-upload-v1-isolated-preview.html](../producer-image-upload-v1-isolated-preview.html) | Yeniden doğrulanacak |
| Commerce | [producer-product-image-link-v1-synthetic-test.html](../producer-product-image-link-v1-synthetic-test.html) | Yeniden doğrulanacak |
| Commerce | [producer-product-portal-v1.html](../producer-product-portal-v1.html) | Yeniden doğrulanacak |
| Commerce | [producer-role-policy-v1-synthetic-test.html](../producer-role-policy-v1-synthetic-test.html) | Yeniden doğrulanacak |
| Commerce | [producer-storefront-handoff-v1-synthetic.html](../producer-storefront-handoff-v1-synthetic.html) | Yeniden doğrulanacak |
| Commerce | [producer-storefront-v1-synthetic-preview.html](../producer-storefront-v1-synthetic-preview.html) | Yeniden doğrulanacak |
| Commerce | [producer-unified-flow-v1-synthetic-test.html](../producer-unified-flow-v1-synthetic-test.html) | Yeniden doğrulanacak |
| Media/creator | [radio-earth-test.html](../radio-earth-test.html) | Yeniden doğrulanacak |

## Bu tur yeniden çalıştırılan kanıtlar

| Komut/kapsam | Sonuç | Sınır |
|---|---|---|
| node --test tests/*.test.js tests/*.test.mjs tests/*.test.cjs commerce-v4124/tests/*.test.cjs | 59 geçti, 0 başarısız | 6 yeni tercih/dil kontrolü dahil; gerçek para / kalıcı sunucu kabulü değil |
| node --test academy/classroom/*.test.js academy-tests/live-boundary-contract.test.js | 30 geçti, 0 başarısız | Sentetik sınıf ve canlı sınır sözleşmeleri |
| node --test docs/tests/*.test.mjs | 7 geçti, 0 başarısız | Çevrimdışı Response sözleşmeleri |
| Ortak kabuk / seçili dil anahtar taraması | 24 kabukta eksik dil–anahtar eşleşmesi 0 | Dinamik JS metinleri, bütün pilotlar ve çeviri kalite incelemesi dahil değil |
| Cloud Browser Main/radio.html | Sayfa açıldı; metadata/stats Failed to fetch; WebGL kapalı | Başarısız canlı veri okuması genel sistem arızası sayılmadı; kullanıcı telefon ekranındaki başarı ayrı kanıt |

Gizlilik tercih kodu tarayıcıda henüz kabul edilmedi; yerel DOM benzetimi gerçek Chrome/Safari testi değildir. Yalnız bu tur geçilen testler yazıldı; 43 adayın tümüne başarılı etiketi verilmedi.

## 6 Aralık — izole tarayıcı kabulü ve ikinci uygulama kaydı

- Gizlilik tercihi artık **37 girişte** var: ortak kabuklar, özel Academy/yönetim/creator/alert/missing girişleri ve altı commerce HTML girişi. Asıl Marketplace yönlendirmesinin commerce-v4124/index.html olduğu tarayıcıda görülerek kapsam boşluğu kapatıldı. Kaynak testleri bu yönlendirme hedefini de denetliyor.
- Cloud Chrome’da ilk seçim/ret, yenilemede koruma, ayarlardan izin verme ve geri çekme, dokuz dilde pencere başlıkları/düğmeleri ve AR RTL doğrulandı.
- Ortak footer’daki çerez ayarları düğmesi Arapça etiketle ayar penceresini açtı. Özel Academy kampüs/program/Lab ve yönetim merkezi girişlerinde tercih düğmesi görüldü.
- Aynı tarayıcıda 390 ve 320 piksel iframe genişliklerinde Arapça pencere sınırları ekran içinde kaldı. Bu, fiziksel telefon veya Safari testi değildir.
- Gizlilik etkileşiminin ilk dokunuşta ana sayfa müziğini başlatma yan etkisi düzeltildi; sıradan etkileşim ve müzik düğmesi davranışı korundu. İzole Audio benzetimi bunu sınar.
- Academy PDF sentetik sepete eklendi. Dış görsel tercihini açma/kapatma ve yenilemeden sonra **1 × 700 EC** sepet satırı korundu. Gerçek ödeme/EC bakiye işlemi yapılmadı.
- Hak/yayın koşullarını henüz sağlamayan dijital eserlerde sepet düğmesi kapalı ve dokuz dilde ürün henüz satın alınamaz açıklaması var. Önceden yanlış gösterilen MAX 99 / 50 mesajı bu durumda kullanılmıyor. Yayın kapısı gevşetilmedi; bağımsız Academy ürününün düğmesi çalışıyor.
- Yeniden regresyon: **62 geçti / 0 başarısız**. Bu sayı önceki 59’un yerine güncel kapsamdır; tarihsel testlere eklenmez.
- Temmuz 27 geçmiş kaydı, önceden Cookie Policy hazırlandığını ve ilk ziyaret kabul/ret/özelleştirme ile footer Cookie Settings istendiğini doğruluyor. Tam metin hâlâ alınamadı; bellek özeti asıl politika yerine yayımlanmadı.
- Ana portal, Oracle, Admin V3, canlı sunucu, güvenlik ve gerçek veriler değiştirilmedi. PR #7 taslak olarak kalır; tam politika ve bütün gerçek hizmet kabulü tamamlanmış sayılmaz.

### Dar ekran gezinme düzeltmesi

Asıl commerce girişinde tercih düğmesi alt alışveriş çubuğunun üstüne alındı. Cloud Chrome iframe kontrolü: 320 CSS piksel çerçevede içerik genişliği 305, düğme altı 716, dock üstü 738; 390 çerçevede içerik genişliği 375, düğme altı 716, dock üstü 753. Her iki durumda örtüşme yok. Sayılar bu kabul ortamına aittir; fiziksel cihaz sonucu değildir. Tercih düğmesi metni 14 px yapıldı.

## 6 Aralık — kamu yayın adaptörü ve iletişim hazırlama

- portal-feed.js artık yıldızlı tablo sorgusu/HTML birleştirmesi yapmaz. Ayrı public_content_items kamu projeksiyonundan yalnız id/title/summary/body/type/status/language/published_at alanlarını ister; published/dil/tür süzgeçleri ve 50 kayıt sınırı vardır. Sunucu bağlantısı kurulmadı ve Admin V3 oturumu kullanılmaz.
- Stories sayfasındaki okuma alanı, doğrulanmış EchoesPublicContentClient sağlayıcısı bulunana kadar gizlidir. Kaynak yokken boş yayın başarısı gösterilmez; mevcut statik içerik korunur.
- Yerel sentetik kabulde: yayımlanmış metin görüldü, draft satırı görünmedi, HTML/script metin olarak kaldı, yayından çekme/boş sonuç ve hata durumu ayrıldı, Arapça içerik RTL gösterildi. Bu, gerçek Admin V3 → veri tabanı → kamu yayını kabulü değildir.
- İletişim formunda GET kaldırıldı; işleyici bağlanmadan alanlar kapalıdır. Taslak sadece sayfa belleğinde hazırlanır; kişi/e-posta/konu/görüşme türü/mesaj dahil edilir. Kopyala ve düzenlemeye dönüş çalışır; “gönderilmedi” açıklaması korunur.
- Cloud Chrome’da dokuz dilde taslak başlığı ve beş alanın korunması doğrulandı; Arapça RTL. İngilizce kopyalama başarı durumu gözlendi. Adres contact.html olarak kaldı, form alanları query string’e dönüşmedi. Gerçek kişi verisi kullanılmadı.
- Regresyonun güncel kapsamı **69 geçti / 0 başarısız**; önceki 62 bu kapsama dahildir. Yedi yeni kontrol; yayın süzgeci, alan sınırı, veri şekli, sorgu, HTML metni, eski dil yanıtı ve GET/JS sınırını kapsar.
- Gerçek mesaj teslimi ve anonim kamu projeksiyonu sunucu bağımlılığı olarak açık kalır. Detaylar: public-content-and-contact-contract.md.

## 6 Aralık — mevcut içerik altyapısı kontrolü

Supabase proje listesi ana ve staging projelerini INACTIVE bildirdi. Projeler başlatılmadı; SQL, içerik verisi veya güvenlik ayarı okunmadı/değiştirilmedi. Ana API kökü ile Admin V3 content_items yazarı kaynakta eşleştirildi; public_content_items canlı varlığı ve gerçek anonim sağlayıcı doğrulanamadı. Ayrı VM ilk zorunluluk görünmüyor; mevcut yönetilen API etkin ve yetkili hale gelmeden canlı bağlantı kabulü yapılamaz. Detay ve ayrı sunucu işleri: [content-connection-assessment-2026-12-06.md](content-connection-assessment-2026-12-06.md). Hazırlanan metadata SQL çalıştırılmadı.

## 6 Aralık — metadata, dil ve veri koruma paketi

24 ortak sayfanın statik açıklaması/OG açıklaması hazır; dokuz dilde başlık ve açıklama değişimi ana sayfada Cloud Chrome ile denetlendi. Depolama engelliyken oturum içi dil korunur. 45 pilot/sentetik sayfa noindex taşır; arama sonucu veya erişim güvenliği garantisi verilmez. Güncel regresyon 74 geçti / 0 başarısız. Kaynak uygulama kodu karşılaştırması ve geri dönüş noktaları [publication-preflight-and-data-preservation.md](publication-preflight-and-data-preservation.md) dosyasında. Ana/staging projeleri yeniden INACTIVE bildirildi; başlatma veya veri sorgusu yapılmadı. Veri tabanı/yedek geri yükleme kabulü yapılmadığından sıfır veri kaybı sertifikası verilmez.

## 6 Aralık — açık izinle yalnız staging Resume

Kullanıcının yalnız izole ortam için verdiği ek yetkiyle staging ücretsiz planda yeniden etkinleştirildi ve ACTIVE_HEALTHY doğrulandı. Ana proje INACTIVE kaldı. Yalnız staging sistem kataloğuna uygulanan SELECT, public.content_items/public.public_content_items nesnelerinin bulunmadığını gösterdi. İçerik satırı veya auth kullanıcıları okunmadı. Şema, izin ve uygulama verisi değiştirilmedi. İki yeni içerik nesnesi ve ayrı kamu sağlayıcısı için somut paket/onay sonraki kapıdır. Ayrıntı: [staging-resume-and-content-metadata-2026-12-06.md](staging-resume-and-content-metadata-2026-12-06.md). Önceki INACTIVE kayıtları ilk inceleme anını temsil eder.

## 6 Aralık — izole içerik kurulum paketi

İki yeni nesne ve yalnız bunların kamu okuma izinleri için SQL tasarım/negatif kabul proposal dosyaları hazırlandı; uygulanmadı. Bağımsız HTTP okuyucusu yalnız staging GET endpoint'ine ve publishable anahtara izin verir; factory yüklenmesi bağlantıyı açmaz. Sekiz yeni yerel HTTP/kapsam kontrolüyle güncel toplam 82 geçti / 0 başarısız. Yerel PostgreSQL/CLI bulunmadığından SQL çalıştırma kabulü yapılmadı. Resume izni yeni tablo/RLS/grant izni sayılmadı; ana proje korunuyor. Tam kapsam: [staging-content-installation-package.md](staging-content-installation-package.md).

## 14 Aralık — şifre adımlarından bağımsız devam

Staging aktif, özel test Sites bağlantısı aktif ve yalnız sahibine açık. Cloud Browser giriş kapısı hâlâ tamamlanmamış; bu turda yeniden şifre talebi veya erişim genişletme yapılmadı. Gerçek Storage kabulü açık kalır. Önceki 13 Aralık metin kabulü ile dosya taşıma yerel testleri ayrı kanıttır.

İki ek taşıma testi, kaybolan rezervasyon yanıtında mevcut dosya kaydının kullanılmasını ve sunucuda tamamlanıp yanıtı kaybolan bağlantı işleminde ikinci yazma yapılmamasını doğrular. Bunlar kontrollü yerel testlerdir, gerçek dosya aktarımı değildir. Güncel test sonucu aşağıdaki ayrı devir kaydında tutulur.

## 14 Aralık — gerçek üretici dosya kabulü

Gerçek sentetik üretici oturumuyla özel TXT yükleme/indirme ve iki kontrollü yanıt/kayıt kesintisi toparlanması geçti. İki test başvurusu silinmeden arşivlendi, her biri tek 71 bayt nesneye bağlı. İndirilen iki dosya beklenen içerikle birebir eşleşti. Anonim private/public URL istekleri HTTP 400 ile içeriği vermedi. Editör ve dış kimlik SQL SELECT sınırları geçti; bu, editörün gerçek Storage HTTP/tarayıcı kabulü değildir. Ayrıntı: [gerçek dosya kabulü](creator-real-file-acceptance-2026-12-14.md). Önceki giriş engeli tarihli kaydı korunur; bu kabul aktif yerel önizlemede yapıldı.

## 14 Aralık — ortak menü klavye ve odak düzeltmesi

Ortak ana menü artık Escape ile kapanır ve odağı menü düğmesine döndürür; menü dışına tıklama veya klavyeyle odak taşıma da menüyü kapatır. Dil menüsü açıldığında seçili dile odaklanır; yukarı/aşağı, Home/End ile dokuz dil arasında gezinilir. Seçim veya Escape odağı dil düğmesine döndürür; Tab ile dışarı çıkma odağı geri çekmez. Ana menü düğmesinin aria-controls bağlantısı eklendi. Mevcut bağlantı hedefleri ve sinematik geçişler korundu.

Dört yerel DOM/olay testi geçti; tam yerel regresyon 100 geçti, 0 başarısız (önceki 96 bu toplama dahildir). Bu klavye senaryoları gerçek Chrome/Safari veya ekran okuyucuda yeniden kabul edilmiş değildir. V23 bütünü tamamlandı sayılmaz. Yalnız entegrasyon dalı kaynakları değişti; Main, Admin V3, sunucular ve veriler korunur.

## 14 Aralık — bağımsız bölüm yüklemesi ve görünür hata durumu

Ortak components/sections HTML kaynaklarının göreli href/src hedef taramasında eksik yerel dosya bulunmadı. Bu tarama dış servisleri veya bağlantıların tüm kullanıcı akışlarını doğrulamaz.

layout.js içindeki ardışık yükleme, tek bölüm hatasında sonraki bölümleri ve footer’ı durduruyordu. Parçalar artık bağımsız yüklenir; her GET için 12 saniye sınır ve tek tekrar vardır. Kalıcı hata yalnız ilgili alanda dokuz dilde durum metni gösterir; dil değiştiğinde bu metin de değişir. Diğer bölümler korunur; layout-ready yalnız bir kez yayınlanır. Eski yazımı yanlış languagechange dinleyicisi kaldırıldı; mevcut i18n modülünün language-change işleyicisi korunur.

Dört kontrollü yerel test: kalıcı bölüm hatasında shell/footer devamı; geçici GET hatasından toparlanma; dokuz hata dili; takılan isteğin zaman aşımı. Tam yerel regresyon 104 geçti, 0 başarısız (önceki 100 dahil). Gerçek tarayıcı, Safari ve fiziksel cihaz kabulü yapılmış sayılmaz. i18n ana script yüklenememesi ayrı açık hata yoludur; bu paket bölüm HTML yüklemesini kapsar. Main, Admin V3, sunucu ve gerçek veri değişmedi.

## 14 Aralık — Academy mevcut sınıfa 32 taslak okuma bağlantısı

Önceki teslim ZIP’i ve 89 kaynak özeti doğrulandı. Bilinçli Ebeveynlik/Çocuk Koruma programının mevcut program sayfasından Learning Lab okuma paneline 32 Türkçe ders ve ilk dersin sekiz ek dilde metni bağlandı. Dokuz dil başlığı vardır; kalan 31 dersin eksik metin çevirisi Türkçe geri dönüş olmadan açık gösterilir. Ana katalog, eski lesson-01 ve diğer programlar korunur; yayın/kayıt/video/not/sertifika etkinleşmez. Sınav cevap anahtarları ve öğretmen dosyaları öğrenci kaynağına alınmadı. Beş yeni yerel testle tam regresyon 109 geçti, ayrı sınıf paketi 30 geçti. Gerçek tarayıcı kabulü, güvenli değerlendirme, çeviriler ve uzman/video incelemesi açık. Ayrıntılar: academy-reading-integration-2026-12-14.md.

## 14 Aralık — Academy vaka ve soru metni bağlantısı

24 vaka, 32 haftalık ve 16 final soru metni/seçeneği mevcut Learning Lab alıştırma alanında ders haftasına göre taslak gösterime bağlandı. Her hafta 3/4/2 dağılımı doğrulandı; cevap anahtarı, doğru seçenek ve değerlendirme geri bildirimi öğrenci kaynağına alınmadı. Yanıt gönderimi ve notlandırma etkin değil. Sorular Türkçe; diğer dillerde eksik durum açık. Yeni sunucu/izin değişikliği yok. Tam yerel regresyon 112 geçti, ayrı sınıf paketi 30 geçti. Gerçek değerlendirme ve tarayıcı kabulü açık. Ayrıntılar academy-reading-integration-2026-12-14.md dosyasında.

## 14 Aralık — Media/Academy ilk açılış ve dil tercihi

Media bölüm kaynaklarında TV şu an #echoes-tv tanıtım kartlarıdır; bu dalın media.html/sections/media kaynaklarında çalışır TV oynatıcısı veya yayın adresi bulunmadı. Bu kaynak incelemesi haricî TV sisteminin çalışmadığı sonucu değildir. Oracle/sunucu tarafı incelenmedi ve değiştirilmedi. Gerçek TV/VOD, izleyici sayısı, yayın akışı ve admin yükleme bağlantısı açık kalır.

İlk açılışta üst bölümler henüz yüklenmemişken dijital koleksiyon kartının tek başına görünmesi kaynakta tespit edildi. Media ve Academy ortak kartı layout-ready sonrasına alındı; mevcut mağaza/kütüphane/cüzdan hedefleri korundu. Kartın önceki başlangıç kodu i18n yüklenmeden document.lang=en alıp localStorage echoes.language değerini İngilizce yazabiliyordu. Yeni ortak shared-commerce-navigation.js bu tercihe, sepete veya cüzdana yazmaz; kaydedilmiş dili ve sonra güncel i18n seçimini okur. Arapça RTL ve dokuz etiket grubu korunur.

Dört kontrollü yerel test: i18n öncesi Türkçe seçimin korunması; dokuz dil/RTL değişimi; depolama engelinde davranış; iki girişin başlangıç görünürlüğü ve hedefleri. Tam yerel regresyon 116 geçti, 0 başarısız. Gerçek açılışın Chrome/Safari/fiziksel cihaz kabulü açık; görsel hatanın gerçek tarayıcıda giderildiği henüz ilan edilmez. Değişiklikler yalnız entegrasyon dalı kaynaklarıdır.

## 14 Aralık — Echoes Market & Echoes Collection marka uygulaması

Kullanıcının onayıyla ziyaretçi markaları Echoes Market ve Echoes Collection; ortak imza by Echoes of Humanity olarak uygulandı. Ana commerce vitrininin başlık/hero/üst marka, görünüm sekmeleri, kategori/ürün hedef etiketleri ve erişilen üretici/önizleme ekranlarının İngilizce marka etiketleri güncellendi. Dokuz dilde ortak header/footer ve ilgili sayfaların ana marka/CTA başlıkları yeni adları korur; marka adları çevrilmez. Genel pazaryeri/ticaret açıklamaları işlevsel betimleme olarak kalabilir.

marketplace.html, merchandise.html, view=marketplace/view=merchandise, dosya adları, enum değerleri ve veri/işlem anahtarları korundu. Ad değişikliği bir alan adı kaydı, marka tescili veya arama motoru görünürlüğü doğrulaması değildir. Tarihsel raporlar/legacy arşivler yeniden adlandırılmadı.

Kontrol: değişen HTML dosyalarının tüm href/src hedefleri, DOM id/filter/value değerleri ve literal storage anahtarları önceki commit ile aynı; değişen HTML içindeki 8 inline script sözdizimi kontrolünden geçti. Metadata ön kontrolü 24 açıklama/45 noindex ile temiz. Tam mevcut regresyon yeniden 116 geçti / 0 başarısız; branding için bu toplama yeni test eklenmedi. Bu kapsam sentetik commerce/EC/stok/iade birim kontrollerini içerir, gerçek tarayıcı veya kalıcı sunucu kabulü değildir. Sepet/cüzdan/sipariş/veri motoru değiştirilmedi. Main/Oracle/Admin V3/gerçek veriler korunur.

Kaldığımız iş: karma sepet → EC → stok/sipariş → tam ve bağımsız kısmi iade → kütüphane gerçek kabulü. Tarayıcı erişim engeli, kalıcı commerce adaptörü ve iki oturumla son stok testi açık kalır.

## 14 Aralık — karma commerce yaşam döngüsü kabulü

Vitrinin gerçek .js modülleriyle çevrimdışı tek siparişte fiziksel + Academy + Media ürünleri sınandı. EC 100000 → 97000 → 97701 → 98010 → 100000; bağımsız iadede yalnız ilgili dijital giriş kalktı; fiziksel iade sonrası stok 1’e döndü. İade tekrarı ikinci kredi üretmedi; üç tahsis kalemi sonunda sıfıra kapandı. Ayrı tam iade, yetkisiz dijital iade reddi ve süresi geçmiş rezervasyon da geçti. Yeni 4 senaryoyla tam yerel regresyon 120 geçti / 0 başarısız. Uygulama motoru değiştirilmedi. Gerçek tarayıcı/sunucu/iki cihaz/korunan indirme açık kalır; ayrıntı commerce-mixed-acceptance-2026-12-14.md dosyasında.

## 14 Aralık — kalıcı commerce altyapısının salt okunur kontrolü

Staging aktif. ec_wallet tek ürün checkout/iptal ve echoes_v2_synthetic çok satırlı checkout/cancel altyapıları sistem kataloglarında bulundu. İkinci şemanın tarayıcı anon/authenticated erişimleri kapalı; dijital hak ve satır iade modeli yok. Eski nesneler, izinler ve uygulama satırları değiştirilmedi; ürün/cüzdan/sipariş verileri okunmadı. Mevcut vitrini eksik altyapıya bağlama yapılmadı. Yeni, ayrı commerce şeması + 11 tablo + 5 RPC + mevcut sentetik iki hesabın yeni üyelikleri + bir private test bucket için tek paket kapsamı hazırlandı; sunucu kurulumu henüz yetkili/uygulanmış değil. Ayrıntı: commerce-staging-installation-boundary-2026-12-14.md. Önceki 120 test bu tur yeniden çalıştırılmış sayılmaz.

## 14 Aralık — açık onay sonrası ayrı kalıcı commerce kurulumu

Yalnız staging’de yeni private şema/11 RLS tablo/5 invoker RPC, iki mevcut sentetik hesabın yeni commerce üyelikleri ve özel TXT bucket kuruldu. Eski commerce/EC korunur. Gerçek iki dosya upload ve yönetici indirmesi bayt/hash eşleşmesiyle geçti. Karma ödeme/iade/stok/hak SQL kabulü ve gerçek Storage nesneleriyle SQL rol erişimi geçti; gerçek müşteri JWT/tarayıcı kabulünün yerine sayılmaz. İki stok isteğinin sunucu zamanları örtüşmedi, paralel yarış kabulü açık kaldı. Tek kalıcı test rezervasyonu silinmeden iptal edildi; stok/bakiyeler korundu. Yeni ayrı staging-commerce arayüzü giriş sayfası Cloud Chrome’da açıldı; test hesabıyla giriş ve devamı henüz yok. Beş yeni istemci kontrolüyle yerel regresyon 125 geçti. Main/Oracle/Admin V3/gerçek veri/ücretli kaynak değişmedi. Ayrıntı: commerce-staging-installation-2026-12-14.md. Önceki “yeni paket onayı bekleniyor” kaydı bu açık onayla geride kalmıştır.

## 14 Aralık — gerçek müşteri hesabıyla karma ödeme ve özel indirme

Cloud Chrome ayrı staging-commerce sayfasında mevcut sentetik müşteri hesabı ile giriş, 3000 EC fiziksel+Academy+Media rezervasyonu/ödemesi geçti; bakiye 100000 → 97000. İki dosya gerçek müşteri hakkıyla indirildi, bayt/SHA-256 eşleşti. Academy bağımsız iade isteği submitted değil requested olarak paid v3 siparişe kaydedildi; bağımsız inceleme ve kredi/hak iptali henüz yapılmadı. Sunucu çapraz kontrolünde tek borç ve doğru üç olay bulundu. Sipariş b26179f0-a7c2-48d4-b5ef-8c9c6f1e1990 test kaydı korunur. Editör onayı, iade sonrası eski indirme reddi, kalan iadeler/tam iade ve diğer final kapıları açık. Ayrıntı: commerce-real-browser-acceptance-2026-12-14.md.


## 14 Aralık — bağımsız iadeler ve kritik özel indirme bulgusu

Gerçek iki Cloud Chrome oturumuyla Academy onay/kredi (v4/v5), Media istek/onay/kredi (v6/v7/v8), fiziksel packed/shipped/delivered (v9/v10/v11), fiziksel iade istek/onay/teslim alım/kredi (v12–v15) tamamlandı. İlk karma sipariş refunded v15, üç ayrı refund ledger kaydı (+701/+309/+1990), müşteri 100000 EC, fiziksel stok tekrar 1. İade kayıtları silinmedi.

KRİTİK BAŞARISIZ KONTROL: Academy iadesi v5 sonrasında yenilenmemiş müşteri sayfasındaki eski indirme düğmesi dosyayı hâlâ indirdi. Veritabanında hak iptal edilmişti. SQL rol testinin geçmesi gerçek Storage HTTP/CDN kabulünün yerine geçmez. Supabase belgeleri authenticated Storage yanıtlarının JWT süresince önbelleklenebildiğini bildiriyor; bu isteğin cache HIT başlığı ayrıca yakalanmadı. Dashboard’da yalnız sentetik dosya için CDN purge denendi; Pro gerektirdiği görüldü, iptal edildi. Ücretli işlem yapılmadı.

Düzeltme: yeni staging-only eoh-stage-commerce-download Edge Function v1 kuruldu; platform verify_jwt=true korunur. Auth /user doğrulaması ve kullanıcı JWT’siyle library RPC, dosya alınmadan önce ve sonra güncel hakkı kontrol eder. Yalnız iki sabit sentetik TXT yoluna izin verir, sunucu ortamındaki mevcut service role yalnız dosya alımı için kullanılır; istemciye sır veya Storage URL verilmez. Bayt/hash doğrulaması ve no-store POST yanıtı vardır. Yeni commerce SELECT politikamız false olarak sıkılaştırıldı; başka bucket/policy/Auth ayarına dokunulmadı. Eski önbelleğe alınmış URL’nin anında temizlendiği iddia edilmez; eski JWT süresi dolmadan kapanmış sayılmaz.

İstemci yeni Edge POST indirmesine geçirildi. Dört yeni sunucu kontrolüyle tam yerel regresyon 129 başarılı / 0 hata; anonim gerçek Edge HTTP 401. Bunlar gerçek müşteri JWT Edge indirmesi ve iade sonrası eski Edge düğmesinin reddi değildir; bu iki tarayıcı kontrolü açık.

İkinci karma sipariş 6f822205-43eb-4389-a80b-dca49cf092b3 paid v2 / 3000 test EC; müşteri 97000 EC. Yeni indirme ve ardından ayrı toplu tam iade kabulü için hazır tutuldu; silinmedi. Main entegrasyonu yapılmadı.


## 14 Aralık — gerçek Edge indirmesi, tam iade ve iki hesap son stok kontrolü

Mevcut sentetik müşteri yeniden giriş yaptı. Yeni sürümün korumalı dosya düğmesi gerçek oturumla başarılı indirme/boyut/SHA-256 mesajı verdi; uygulama artık Edge POST kullanıyor, doğrudan Storage GET kullanmıyor. Bu tur indirilen dosyanın executor kopyası ayrıca alınmadı; önceki bayt/hash bağımsız kanıtıyla karıştırılmaz.

İkinci karma sipariş 6f822205-43eb-4389-a80b-dca49cf092b3: müşteri tam iade isteği v3; ayrı sentetik editör fiziksel/Academy/Media satırlarını v4/v5/v6 onayladı; toplu settle_full düğmesi refunded v7 sonucunu verdi. Gerçek kullanıcı JWT/UI adımlarıdır. Sunucu çapraz kontrolü tek -3000 debit, +1990/+701/+309 refund, üç bağımsız reviewer, iki inactive entitlement buldu. Müşteri 100000 EC, Collection stok 1, Academy/Media stok 99; aktif kütüphane sıfır.

Müşteri sekmesi v3 ve eski aktif kütüphane düğmeleriyle özellikle yenilenmeden tutuldu. Tam iade v7 ardından Academy eski indirme düğmesi 403 gösterdi; ardından Media eski düğmesi de 403 durumuyla sonuçlandı. Yenileme ancak bu denemelerden sonra yapıldı. Bu, yeni Edge yönteminin iade sonrası eski düğme kabulüdür. Emekli doğrudan Storage uç noktasının önceden önbelleğe alınmış URL/JWT isteğinin artık reddedildiği ayrıca ölçülmedi; o tarihsel risk kapanmış gösterilmez.

İki farklı canlı hesap, stok 1 görüntüsüyle fiziksel miktarı 1 seçti; rezervasyon tıklamaları aynı Promise.all çağrısında başlatıldı. Editörün 77fc5ea1-370e-474f-b18f-ab7400f3eb31 siparişi reserved v1 aldı; müşteri 400 ile reddedildi. Kazanan rezervasyon kendi editör düğmesiyle cancelled v2 yapıldı. İki bakiye 100000 kaldı; fiziksel stok tekrar 1, negatif stok yok. Bu gerçek iki sekmede tek kazanan sonucudur; HTTP istek zaman aralıklarının sunucuda örtüştüğü ayrıca ölçülmediğinden doğrulanmış yük/gerçek cihaz eşzamanlılığı testi olarak sunulmaz.

Proxy-only gerçek Storage SQL rol regresyonu tekrar geçti: satın alma öncesi/sonrası, başka alıcı, iade sonrası ve anon için doğrudan görünür nesne 0. Tam işlem rollback ile bırakıldı. Yerel kaynak kodu değişmedi; önceki 129 otomatik test bu tur yeniden çalıştırılmış sayılmaz.

Kalan final kapıları: dokuz dil mobil/masaüstü, Arapça RTL, gerçek Safari/Chrome cihaz kapsamı, ağ kesintisinde idempotent tekrar, eski doğrudan önbellek erişiminin sona erme kontrolü ve Main öncesi toplu kabul. Main, Oracle, Admin V3, gerçek veriler ve ücretli kaynaklar değiştirilmedi.


## 14 Aralık — vitrin dokuz dil / iki genişlik tarayıcı kabulü

Cloud Chrome’da güncel integration/commerce-v4124 kaynağının Echoes Market (5 kart) ve Echoes Collection (4 kart) görünümleri EN/TR/RU/DE/ES/FR/PT/ZH/AR dillerinde sınandı. 2 görünüm × 2 CSS iframe genişliği × 9 dil = 36 düzen kontrolü. 390 px çerçevede 375 px, 1440 px çerçevede 1425 px içerik genişliği (15 px dikey kaydırma çubuğu); her ölçümde scrollWidth içerik genişliğine eşitti, yatay sayfa taşması yoktu. Dil ve RTL/LTR DOM öznitelikleri doğru; ürün sayısı korunuyordu. Arapça mobil ürün ayrıntısı 320 px genişlikte yatay taşmadan dikey kaydırıldı ve kapatıldı. Arapça mobil görünüm ayrıca ekran görüntüsünde incelendi. Lacivert/turkuaz atmosfer ve yeni marka adları korundu.

Bulunan/düzeltilen hata: satışa kapalı Living Blueprint kartının sepet düğmesi pasifken ayrıntı düğmesi aktif görünüyordu. addCartLine işlemi zaten currentPublication kontrolüyle reddediyordu; yetki aşımı veya tamamlanan satın alma değildi. cartControls yenilemesi aynı kontrolü düğme disabled durumu ve dokuz dilli mevcut unavailable mesajıyla eşitledi. Gerçek Arapça mobil tarayıcıda kapalı ürün pasif/mesajlı, izinli DEMO Digital PDF düğmesi aktif doğrulandı. 129 yerel regresyon yeniden geçti / 0 hata.

Bu 36 kontrol, eski sentetik vitrin katmanının düzen/dil kabulüdür; yeni sunucuya bağlı staging-commerce formunun kabulüyle karıştırılmaz. Yeni staging paneli halen Türkçe; 9 dilde sunucu işlem ekranı açık iştir. Kullanılabilir tarayıcı Cloud Chrome; fiziksel Android/iPhone ve Safari/WebKit doğrulanmadı. CSS genişlik testi gerçek cihaz testi değildir. Bütün çevirilerin editoryal redaksiyonu da bu sayıya dahil değildir. Ölçümler: commerce-viewport-acceptance-2026-12-14.json. Main/Oracle/Admin V3/ücretli kaynak değişmedi.


## 14 Aralık — sunucu commerce arayüzünün dokuz dile hazırlanması

staging-commerce giriş, sepet, bakiye, sipariş, kütüphane, bağımsız inceleme, teslim/iadeler, günlük ve durum/hata metinleri EN/TR/RU/DE/ES/FR/PT/ZH/AR sözlüklerine bağlandı. Marka ve sunucudan gelen ürün/üretici içeriği çevrilmedi; test iade gerekçeleri özgün sentetik veri olarak korunur. Dil tercihi echoes.language ile saklanır; geçersiz tercih İngilizce başlangıç verir, eksik anahtar sessiz Türkçe fallback üretmez. Arapça RTL; e-posta/şifre giriş yönü LTR korunur.

Dil değişimi mevcut doğrulanmış snapshot/kütüphane görünümünü yeniden çizer; yeni Auth/RPC veya mutasyon çağırmaz. Miktarlar ve ülke korunur. Bekleyen işlemin nesnesi/istek kimliği/verisi dil değişiminde değiştirilmez. Kimlik, cüzdan, fiyat, stok, iade yetkisi, korumalı Edge indirmesi ve API adaptörü değişmedi. Genel kullanıcı hata metni çevrilir; varsa HTTP durum kodu görünür.

Beş yeni otomatik kontrol: dokuz sözlüğün tüm kullanılan anahtar/durum ve parametreleri; locale-only saklama/geçersiz tercih; tarayıcı saklama engeli; UI fixture üzerinde miktar/ülke ve sıfır ek RPC; belirsiz işlem kimliği/verisinin dil değişimi sonrası tekrarında aynılığı. Fixture kontrolleri gerçek Auth/veritabanı kabulü değildir. Tam yerel regresyon 134 geçti / 0 hata.

Cloud Chrome gerçek giriş sayfasında 9 dil × 2 CSS genişlik = 18 kontrol: 390/1440 px içerik ve scrollWidth eşit, tüm dillerde yerelleşmiş e-posta/şifre/düğme, giriş düğmesi etkin, Arapçada rtl; yatay taşma yok. Henüz giriş yapılmadı ve gerçek hesaba bağlı sipariş/inceleme ekranları yeni dil sürümüyle tarayıcıda doğrulanmadı. Bu 18 giriş düzen kontrolü giriş sonrası 18 işlem kabulü olarak sunulmaz. Yeni sürüm için tek sentetik hesap girişi sonrası mevcut sipariş/geçmiş görünümüyle devam edilebilir; yeni para işlemi gerekmez.

Fiziksel Safari/Chrome cihazı ve kapsamlı dil redaksiyonu açık. Main/Oracle/Admin V3/gerçek veri/güvenlik ayarı/ücretli kaynak değişmedi.


## Gerçek müşteri oturumuyla dil kabulü

14 Aralık: mevcut sentetik müşteri girişi gerçek sunucuda doğrulandı. Giriş sonrası sepet/bakiye, iki iade edilmiş sipariş, dokuz EC günlük satırı ve boş dijital kütüphane dokuz dilde 390/1440 px CSS çerçevede sınandı: 18 kontrol geçti. İçerik genişlikleri 375/1425 px; scrollWidth aynı, yatay taşma yok. Arapça rtl, diğer diller ltr. Academy miktarı 2 ve ülke GB bütün dil/genişlik geçişlerinde korundu. Bakiye her durumda 100000 EC, sipariş sayısı 2 ve günlük sayısı 9 kaldı. Üretici hesabında bağımsız inceleme paneli her dilde gizli kaldı. Yeni sipariş/ödeme/iade oluşturulmadı. Sonunda miktar 0, ülke TR, dil TR geri seçildi; oturum açık tutuldu.

Bu kabul müşteri görünümünün gerçek verili çeviri/düzen kontrolüdür. Bağımsız editörün yeni dil sürümündeki paneli, dolu aktif kütüphane/indirme ekranı ve yeni işlem durumlarının her dilde gerçek tarayıcı kabulü ayrıca açık. Fiziksel Safari/iPhone doğrulanmadı. Önceki 134 otomatik test değişmeyen kaynakla bu tur tekrar çalıştırılmış sayılmaz. Main değişmedi.
