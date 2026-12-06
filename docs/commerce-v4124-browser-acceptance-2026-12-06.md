# Echoes-5 — Final kabul raporu

**Tarih:** 6 Aralık 2026, İstanbul.
**İzin verilen dal:** `integration/commerce-v4124`.
**İncelenen ve yeniden test edilen kod:** `d0f7af99f581ae18da60584ab645208d6ef3a130`.
**Karar:** Sentetik yazılım kontrolleri başarılı; koşulsuz final kabul verilmedi. Gerçek cihaz/Safari ve düzeltilmiş görsel değiştirme akışının son tarayıcı doğrulaması açık. Main entegrasyonu yapılmadı.

## Bağlayıcı güvenlik sınırı

Kullanıcının son güvenlik talimatı önceki otomatik Main entegrasyonu yetkisinin yerine geçer. Bütün test koşulları ileride sağlansa bile Main'e yazma, silme, birleştirme veya yayınlama yapılmayacak; ayrıca açık onay beklenecek.

Çalışma yalnızca belirtilen entegrasyon dalı ve üretimden izole sentetik testlerle sınırlıdır. Test ortamı hazır değilse ana portal onun yerine kullanılmayacak. Oracle, Admin V3, canlı sunucular, mevcut yedekler, gerçek kullanıcı verileri ve güvenlik yapılandırmaları kapsam dışıdır. Güvenlik duvarları ve erişim kısıtlamaları değiştirilmeyecek. Gerçek para işlemleri etkinleştirilmeyecek.

Bu raporun hazırlandığı turda yalnızca entegrasyon dalı, PR/CI kayıtları ve yerel sentetik testler incelendi; yeni canlı portal veya Main testi yapılmadı. Test kanıtları aşağıda kapsamlarıyla belirtilmiştir.

## Yeniden çalıştırılan kontroller

| Kontrol | Sonuç | Kapsam |
| --- | --- | --- |
| Commerce ve eski sözleşme regresyonları | 53 geçti, 0 başarısız | Etkin giriş yönlendirmeleri, sentetik motorlar, korunan eski referanslar, kilit ve görsel değiştirme testleri |
| Academy sınıf sözleşmeleri | 29 geçti, 0 başarısız | Yerel sınıf, medya, yetki ve kesinti sınırları; canlı sınıf sertifikası değildir |
| Üretici politika öz denetimi | 13/13 geçti | Kendi kendini onaylamama, ayrı inceleyen rolleri, yayın ve revizyon kuralları |
| GitHub Marketplace Synthetic Tests | Başarılı | Çalışma `47586030997`, kod `d0f7af99f581ae18da60584ab645208d6ef3a130`; sonucu yeniden okundu |
| GitHub eski Merchandise Chromium testi | Başarılı | Çalışma `47585977593`, kod `6f530fd63b892b642a01a6da491732ac5f6c6e73`; mobil/dokunmatik emülasyonu ve masaüstü, korunan eski sayfa |

Yerel sayımlar farklı test gruplarına aittir. Tarihsel 88 kontrolle toplanarak yeni bir toplam başarı sayısı üretilmedi. Eski sayfanın CI tarayıcı testi, yeni commerce sayfasının tarayıcı testi yerine gösterilmedi.

Yeniden çalıştırma komutları:

```sh
node --test tests/*.test.js tests/*.test.mjs tests/commerce-entry-routes.test.cjs commerce-v4124/tests/*.test.cjs
node --test academy/classroom/*.test.js
node -e "require('./commerce-v4124/assets/js/producer-publication-policy-v1-synthetic.js'); console.log(globalThis.EchoesProducerPublicationPolicyV1.selfTest())"
```

## Önceki oturumlarda doğrudan gözlenen tarayıcı sonuçları

Bunlar bu turda tekrar yapılmış fiziksel cihaz testleri değildir. Üretimden izole yönetilen önizlemede Cloud Browser Chrome ile gözlenmiştir; gerçek para veya müşteri bilgisi kullanılmamıştır.

| Akış | Gözlenen sonuç | Sınır |
| --- | --- | --- |
| Fiziksel + Academy + Media karma sepet | Tişört 1.990 + Academy 700 + Media 500 = 3.190 EC; ülke ve eksik adres kontrolü, sipariş numarası oluşturma | İlk tarayıcı kabulü, `1366e5b` tabanı |
| Karma siparişte bakiye ve bağımsız iadeler | 100.000 → 96.810 → 97.510 → 98.010 EC; iade edilen dijital satırın erişimi kaldırıldı, diğer satır korundu | Sentetik yerel cüzdan/kütüphane |
| Fiziksel teslimat ve iade | Paket → kargo → teslimat → iade talebi/onayı → geri kargo → teslim alma → inceleme; 1.990 EC iade, bakiye 100.000 EC, M/Fildişi stok 99 | Gerçek taşıyıcı veya depo testi değildir |
| Dokuz dilde tam dijital iade | EN/TR/RU/DE/ES/FR/PT/ZH/AR: sipariş, ödeme simülasyonu, 900 EC tam iade; her döngüde bakiye 100.000 EC'ye döndü | Yeni kilitleme sonrası Cloud Browser gözlemi |
| Dokuz dilde bağımsız satır iadeleri | Masaüstü ve 390 px genişlikte Academy 700 + Media 500; 100.000 → 98.800 → 99.500 → 100.000 EC | Aşağıda sipariş kanıtları var; fiziksel cihaz değildir |
| Marketplace/Merchandise düzeni | Dokuz dil × iki mağaza × 390/1440 px: 36 ölçümde yatay taşma kalmadı; Arapça RTL ve yenilemede dil kalıcılığı | 375/1425 px etkin içerik genişliği; iframe görünüm testi |
| Arapça iade penceresi | Dış genişlik 337 px, içerik ve kaydırma genişliği 320 px | Yatay iç taşma gözlenmedi |
| Üretici başvuru ve yayın | Altı PNG, ayrı üretici/ürün inceleme adımları, yayın, kapak değişince yeniden inceleme ve yayından kaldırma | Sentetik rol örnekleri; üretim RBAC değildir |
| Üretici kaydını yeniden açma | Altı görsel, ikinci görselin kapak seçimi ve V0–V6 geçmişi korundu; altı görselin her biri 100×100 piksel olarak yüklendi | Sonraki yeni görsel değiştirme doğrulamasından ayrıdır |
| Academy ve Media girişleri | Ortak katalogda yalnızca ilgili kanal ürünü gösterildi; ortak cüzdan/kütüphane bağlantıları görüldü | Ücretli gerçek ders/medya erişimi açılmadı |
| Estetik ve navigasyon | Lacivert/turkuaz atmosfer, aydınlatılmış sahne, ortak navigasyon, RTL; onaylı hikâye yoksa doğru bekleme metni | Her metnin editoryal dil incelemesi yapıldığı anlamına gelmez |

İlk karma sipariş: `DEMO-4B117E2F-1D5B-4297-A55B-EDCD54ED711E`. İlk ayrı 900 EC dijital tam iade: `DEMO-ED313B40-22F1-4A88-A1D2-333D1964665F`.

### İki sekmede son stok

98/99 adet M/Fildişi tişört `DEMO-8F691119-8F51-4611-9B5F-2FEA2825ABAD` ile tutuldu. İki sekme kalan tek ürünü önceden inceleyip yakın eşzamanlı onayladı. Yalnızca `DEMO-53A78308-47AE-498B-A221-3AE55E10995B` oluşturuldu; diğer sekme “Order could not be saved” gösterdi. İki rezervasyon iptal edilince stok 99'a döndü.

Bu kanıt aynı köken/profil içindeki iki sekme içindir. Farklı cihazların veya kullanıcıların üretim stoğunda atomiklik sağlandığını göstermez.

### Dokuz dilde bağımsız iade kanıtları

Aşağıdaki her sipariş kimliğinin başında `DEMO-` vardır. Her satırda ayrı 700 ve 500 EC iade gözlendi; son bakiye 100.000 EC oldu.

| Dil | Masaüstü sipariş eki | Mobil genişlik sipariş eki |
| --- | --- | --- |
| EN | EF11E930-1B8A-475A-AF18-413A940050C8 | DDA78D60-A807-45AA-9D19-4A15E29B073C |
| TR | 8ADF08F9-E9AE-4365-96E7-49DB47EBCBDD | B5467103-17DA-49DA-8C9C-2CD82DCF0BAD |
| RU | 2BF811B6-A439-4F9C-944F-09262A682BC8 | 3198C34D-04A5-4BBB-9054-597B66127C31 |
| DE | EAF6ADD9-41EE-4D67-8525-C9C16D00F34D | 61B31FCC-5BD3-41C1-937E-7B50AC7837F0 |
| ES | BD479576-A411-41C1-B115-E4013EAE9463 | CE88EEE0-6F23-4ED5-B1C8-F87D3BE5AA8B |
| FR | 40B2E433-5F63-419F-86D4-2A0EE095238C | 87113217-98E0-4ADD-A04B-1256818241BE |
| PT | FF87E058-1176-4653-BE83-664AA3C30C46 | 3B01F8F1-46C8-40FA-9063-5DDB0C05832B |
| ZH | 38D90BD2-89A2-4284-A007-5F35BDAEBBA8 | 3165E223-25E4-460D-B8E1-591CB89299A3 |
| AR | EF377A69-4009-4AE7-AC45-B5F6EE611848 | 8862A2E4-4003-4FC3-98A3-3F3C5E813BF5 |

## Giderilen hatalar

1. Kök Marketplace/Merchandise/EC girişlerinin sorgu parametrelerini ve `#library`, `#orders`, `#wallet` hedeflerini kaybetmesi giderildi. On iki yürütülebilir giriş testi eklendi.
2. Uzun çevirilerde navigasyonun mobil yatay taşması düzeltildi; kütüphane düğmesi okunabilir boyuta getirildi ve uzun sipariş kimlikleri sarıldı.
3. Eski testlerin eski referans sayfalarını denetlediği açıkça belirtildi; yeni girişler için ayrı kontroller eklendi. Etkin kodun testleri Main'e geçmeden PR üzerinde çalışır hale getirildi.
4. On üç sipariş/ödeme yazma işleyicisi ortak Web Locks kilidine alındı. Kilit yoksa yazma yapılmaz. Aynı düğmenin bekleyen işlemi ikinci kez başlatılmaz. Süresi dolan rezervasyonları okuma işlemi artık başka sekmenin kaydını ezebilecek kilitsiz yazma yapmaz. Dört yeni test geçti.
5. Yinelenen görsel değiştirme, kalıcı doğrulama başarısız olduğu halde ekrandaki ürünü değiştirebiliyordu. Yeni görsel listesi doğrulanıp kayıt başarılı olduktan sonra ekrana uygulanır; mevcut ürünün değişmediği kontrol edilir ve önceki görsel içeriği geçmişte saklanır. Üç kod/kayıt testi geçti. **Bu son düzeltmenin başarılı yeni dosya yüklemesiyle tarayıcı doğrulaması tamamlanmadı.**

## Açık doğrulamalar ve engeller

| Açık konu | Durum | Somut neden |
| --- | --- | --- |
| Gerçek Android/iPhone testi | Doğrulanmadı | Son cihaz envanterinde yalnızca bulut Chrome vardı; kullanılabilir fiziksel cihaz bağlantısı bulunamadı |
| Safari/iOS davranışı | Doğrulanmadı | Safari/WebKit veya iPhone bağlantısı sağlanmadı |
| Düzeltilmiş görsel değiştirme akışında yeni dosyayla son tarayıcı denemesi | Engellendi | Dosya yükleme izin kontrolü yüklemeyi reddetti; tekrar veya dolaylı yöntem denenmedi |
| Dokuz dilde bütün metinlerin editoryal kontrolü | Tamamlanmadı | İşlem/düzen doğrulaması kapsamlı dil redaksiyonunun yerine geçmez |
| Main entegrasyonu ve yayın sonrası kontrol | Yapılmadı; yetki yok | Kullanıcının ayrıca açık onayı gerekiyor; testlerin geçmesi otomatik yetki sağlamaz |

Mobil görünüm ve dokunmatik emülasyonu fiziksel cihaz testi olarak sunulamaz. Önceki başarılı altı görsel, kapak ve geçmiş testleri son engellenen yükleme için başarı kanıtı sayılmaz.

## Sunucu gerektiren ve bu kabulün dışında kalan işler

- Sunucunun doğruladığı kimlik, RBAC ve ayrı inceleyen yetkileri.
- Cihazlar/kullanıcılar arasında atomik stok ve rezervasyon, süre sonu çözümü ve yinelenen işlem koruması.
- Kalıcı sipariş/cüzdan hareketleri, doğrulanmış ödeme bildirimleri ve ödeme sağlayıcısına iade.
- Özel dosya depolama, tarama, hak doğrulama ve sunucu kontrollü dijital indirme.
- Gerçek taşıyıcı, depo ve dış servis bağlantıları.

Yerel depolama, tarayıcı kilidi ve sentetik rol örnekleri bu üretim gereksinimlerini karşılıyor gibi gösterilmez. Bu rapor gerçek ticaret veya para işlemleri için hazır olunduğunu belgelemiyor.

## Sonraki yetkili adım

Yalnızca entegrasyon dalı ve izole sentetik ortamda kalan doğrulamalar sürdürülebilir. Yeni dosya yükleme izni reddedildiği için bu işlem açık yeni yetki olmadan tekrar denenmeyecek. Fiziksel cihaz erişimi sağlanmadıkça cihaz testi açık kalacak.

**Main için yeni açık onay alınmadan hiçbir yazma, silme, birleştirme, geri alma dalı oluşturma, dağıtım veya yayın adımı uygulanmayacak.** Önceki rapordaki koşullu otomatik entegrasyon/geri dönüş programı yürütme yetkisi değildir ve bu güvenlik talimatıyla geçersiz kılınmıştır. Mevcut yedeklere dokunulmayacak.


## Son kullanıcı onayı — Main entegrasyonu

Kullanıcı, izole görsel inceleme bağlantısını aldıktan sonra şu sonucu ve talimatı verdi: “Görsel test başarılı. Şimdi echoes 5 main e entegre edelim.” Bu mesaj, bu commerce entegrasyonu için ayrıca istenen açık Main onayıdır; önceki bekleme koşulu bu işlem kapsamında karşılanmıştır. Oracle, Admin V3, canlı sunucuların yönetimi, mevcut yedekler, gerçek kullanıcı verileri ve güvenlik yapılandırmaları kapsam dışında kalır. Gerçek para kapalıdır.

Kullanıcının görsel kabulü kaydedildi. Kullanılan cihaz modeli, işletim sistemi ve tarayıcı sürümü bildirilmediği için bağımsız Safari veya belirli bir fiziksel cihaz sertifikası üretilmedi. Yeni dosya yüklemesine ilişkin önceki izin reddi aşılmadı; daha önce raporlanan doğrulama sınırları gizlenmedi.

Birleştirme öncesi incelenen başlık 88d442281ab40de42b025971aa469f3b234531a3: GitHub cart-browser ve offline-synthetic-tests başarılı; yerelde 53 regresyon ve 29 Academy testi yeniden geçti. Main tabanı 7c086133690e9037e0b6e83e1cb845c19720836c ile dosya farkında Oracle, Admin V3 veya mevcut yedek yolu bulunmadı. Yeni geri dönüş dalı oluşturulacak; birleştirme ve yayın sonuçları doğrulandıktan sonra PR kaydına eklenecek. Eski bölümdeki “ayrıca onay beklenecek” ifadeleri bu son onay kaydından önceki durumu anlatır; başka Main işlemleri için genel yetki vermez.
